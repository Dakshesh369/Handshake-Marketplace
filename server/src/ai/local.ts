import { prisma } from '../config/prisma.js';
import { PROJECT_CATEGORIES } from '../validators/common.schemas.js';
import { executeTool, type ToolUser } from './tools.js';
import {
  generateProfileDraft,
  generateProjectBriefDraft,
  generateProposalDraft,
} from './drafts.js';

export interface AssistantReply {
  content: string;
  mode: 'LOCAL' | 'PROVIDER';
}

function money(cents: number): string {
  const dollars = cents / 100;
  return dollars % 1 === 0
    ? `$${dollars.toLocaleString('en-US')}`
    : `$${dollars.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function dateLabel(value: string | null): string {
  if (!value) return 'no deadline';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'no deadline';
  return `due ${date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
}

async function toolJson(name: string, args: unknown, user: ToolUser) {
  const result = await executeTool(name, JSON.stringify(args), user);
  if (result.isError) return null;
  try {
    return JSON.parse(result.content) as Record<string, unknown>;
  } catch {
    return null;
  }
}

interface SearchProject {
  id: string;
  title: string;
  summary: string;
  category: string;
  budgetMinCents: number;
  budgetMaxCents: number;
  deadline: string | null;
  skills: string[];
  path: string;
}

function formatProjectList(projects: SearchProject[]): string {
  return projects
    .map((project, index) => {
      const skills = project.skills.length > 0 ? project.skills.join(', ') : 'Skills not listed';
      return `${index + 1}. **${project.title}** — ${money(project.budgetMinCents)}–${money(
        project.budgetMaxCents,
      )} · ${project.category} · ${dateLabel(project.deadline)}\n   ${skills}\n   ${project.path}`;
    })
    .join('\n\n');
}

function extractBudgetCents(message: string): number | undefined {
  const under = message.match(
    /(?:under|below|less than|max(?:imum)?(?: of)?|up to)\s*\$?\s*([\d,]+(?:\.\d{1,2})?)/i,
  );
  if (!under?.[1]) return undefined;
  const value = Number(under[1].replace(/,/g, ''));
  if (!Number.isFinite(value) || value <= 0 || value > 1_000_000) return undefined;
  return Math.round(value * 100);
}

function extractCategory(message: string): (typeof PROJECT_CATEGORIES)[number] | undefined {
  const lower = message.toLowerCase();
  if (/\b(mobile|ios|android)\b/.test(lower)) return 'Mobile Development';
  if (/\b(ui\/ux|ux|product design|figma|designer|design)\b/.test(lower)) return 'UI/UX Design';
  if (/\b(writing|writer|content|copy|blog|article)\b/.test(lower)) return 'Content & Writing';
  if (/\b(marketing|seo|campaign|growth)\b/.test(lower)) return 'Marketing';
  if (/\b(data|analytics|dashboard|sql|pipeline)\b/.test(lower)) return 'Data & Analytics';
  if (/\b(web|website|site|frontend|front-end|backend|back-end|full-stack|fullstack)\b/.test(lower)) {
    return 'Web Development';
  }
  return undefined;
}

async function extractSkills(message: string, category?: string): Promise<string[]> {
  const skills = await prisma.skill.findMany({
    select: { name: true, slug: true },
    orderBy: { name: 'asc' },
  });
  const lower = message.toLowerCase();
  const matched = skills
    .filter((skill) => {
      const name = skill.name.toLowerCase();
      const slug = skill.slug.replace(/-/g, ' ');
      return lower.includes(name) || lower.includes(slug);
    })
    .map((skill) => skill.name);

  // Keep the catalog-driven matches only. Category inference is handled separately.
  void category;
  return [...new Set(matched)].slice(0, 5);
}

function extractSearchQuery(message: string): string {
  return message
    .replace(
      /\b(please|hey|hi|hello|can you|could you|i am|i'm|looking for|find me|find|search for|search|show me|show|any|some|open|projects?|work|gigs?|under|below|less than|up to|budget|with|in|for|me|the|a|an)\b/gi,
      ' ',
    )
    .replace(/\$?\d[\d,.]*/g, ' ')
    .replace(/[^\w\s+#./-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function searchReply(message: string, user: ToolUser): Promise<AssistantReply> {
  const budgetMaxCents = extractBudgetCents(message);
  const category = extractCategory(message);
  const skills = await extractSkills(message, category);
  const query = extractSearchQuery(message);

  const baseArgs: Record<string, unknown> = { limit: 5 };
  if (category) baseArgs.category = category;
  if (skills.length > 0) {
    baseArgs.skills = skills;
  } else if (query.length >= 3) {
    // A keyword query is only needed when the catalog did not identify a skill;
    // combining both can over-constrain the result set.
    baseArgs.query = query;
  }

  const args = { ...baseArgs };
  if (budgetMaxCents !== undefined) args.budgetMaxCents = budgetMaxCents;

  let data = await toolJson('search_projects', args, user);
  let usedFallback = false;
  if (data && Number(data.total) === 0 && budgetMaxCents !== undefined) {
    const withoutBudget = { ...baseArgs };
    data = await toolJson('search_projects', withoutBudget, user);
    usedFallback = true;
  }

  const projects = (data?.projects as SearchProject[] | undefined) ?? [];
  const total = Number(data?.total ?? 0);

  if (projects.length === 0) {
    return {
      content: `I couldn't find any open projects matching that. Try a broader skill or category, or browse the full Projects page. I only report projects that are actually open right now.`,
      mode: 'LOCAL',
    };
  }

  const filterSummary = [
    skills.length > 0 ? `skills: ${skills.join(', ')}` : null,
    category ? `category: ${category}` : null,
    budgetMaxCents !== undefined ? `budget ceiling: ${money(budgetMaxCents)}` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const intro = usedFallback
    ? `No open projects match all of those filters. The closest ${projects.length === 1 ? 'match is' : 'matches are'} below — note that the budget ceiling filter was relaxed.`
    : `I found ${total} open ${total === 1 ? 'project' : 'projects'}${
        filterSummary ? ` for ${filterSummary}` : ''
      }. Showing ${projects.length}.`;

  return {
    content: `${intro}\n\n${formatProjectList(projects)}\n\nOpen a project page to review the full brief. I can't submit proposals or save anything for you.`,
    mode: 'LOCAL',
  };
}

async function findProjectForDraft(message: string): Promise<SearchProject | null> {
  const query = message
    .replace(/\b(write|draft|generate|help|me|a|an|the|proposal|cover letter|for|apply|to|on)\b/gi, ' ')
    .replace(/[^\w\s+#./-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (query.length < 2) return null;
  const data = await toolJson('search_projects', { query, limit: 3 }, {
    id: '',
    name: '',
    role: 'FREELANCER',
  });
  const projects = (data?.projects as SearchProject[] | undefined) ?? [];
  return projects[0] ?? null;
}

async function proposalReply(message: string, user: ToolUser): Promise<AssistantReply> {
  if (user.role !== 'FREELANCER') {
    return {
      content:
        'Proposal drafts are available to freelancer accounts. Clients can use me to draft a project brief or search the marketplace.',
      mode: 'LOCAL',
    };
  }

  const project = await findProjectForDraft(message);
  if (!project) {
    return {
      content:
        'I could not match that request to a real open project. Open the project you want from the Projects page, or tell me its exact title, and I can draft a proposal from your profile.',
      mode: 'LOCAL',
    };
  }

  try {
    const result = await generateProposalDraft(
      user.id,
      user.role,
      { projectId: project.id },
      { useProvider: false },
    );
    return {
      content: `Here is a draft for **${project.title}** (${project.path}).\n\n> ${result.draft.coverLetter.replace(
        /\n/g,
        '\n> ',
      )}\n\nSuggested bid: **${money(result.draft.suggestedBidCents)}** · Suggested timeline: **${
        result.draft.suggestedDays
      } days**\n\nThis is a draft. Nothing was submitted. Review and edit it on the project page before applying.`,
      mode: 'LOCAL',
    };
  } catch {
    return {
      content: `I found **${project.title}** (${project.path}) but could not draft a proposal. It may no longer be accepting proposals. Open the project page to check its status.`,
      mode: 'LOCAL',
    };
  }
}

async function profileReply(user: ToolUser): Promise<AssistantReply> {
  if (user.role !== 'FREELANCER') {
    return {
      content: 'Profile copy drafts are available to freelancer accounts.',
      mode: 'LOCAL',
    };
  }
  const result = await generateProfileDraft(user.id, {}, { useProvider: false });
  return {
    content: `Here is a profile draft built from the facts already on your profile.\n\n**Headline:** ${result.draft.headline}\n\n${result.draft.bio}\n\nThis is a draft and was not saved. Paste it into Settings, edit it to sound like you, and save it yourself.`,
    mode: 'LOCAL',
  };
}

async function briefReply(message: string, user: ToolUser): Promise<AssistantReply> {
  if (user.role !== 'CLIENT') {
    return {
      content: 'Project brief drafts are available to client accounts.',
      mode: 'LOCAL',
    };
  }
  if (message.trim().length < 60) {
    return {
      content:
        'I can turn your notes into a project brief draft. Tell me the goal, the main deliverables, required skills, and any timeline or budget constraints. I will only use what you provide and will leave anything uncertain as a placeholder.',
      mode: 'LOCAL',
    };
  }
  const result = await generateProjectBriefDraft(
    user.id,
    user.role,
    { notes: message.trim() },
    { useProvider: false },
  );
  return {
    content: `Here is a project brief draft.\n\n**Title:** ${result.draft.title}\n\n${result.draft.description}\n\nThis is a draft. No project was created or published. Review every section in the new project form before posting.`,
    mode: 'LOCAL',
  };
}

function helpReply(user: ToolUser): AssistantReply {
  const roleLine =
    user.role === 'FREELANCER'
      ? 'I can search open projects, show project details, draft a proposal from your real profile, or draft profile copy.'
      : user.role === 'CLIENT'
        ? 'I can search the marketplace, show project details, or turn your notes into a project brief draft.'
        : 'I can search the marketplace and show project details. Admin moderation actions are not available through chat.';

  return {
    content: `Hi ${user.name.split(/\s+/)[0]}. ${roleLine}\n\nI'm running in local mode${
      ' on this server'
    }, so I answer from real marketplace data and templates rather than free-form generation. I cannot publish, apply, accept, save, or change anything.\n\nTry:\n• “Find React projects under $3,000”\n• “Show me the details for this project: <project link>”${
      user.role === 'FREELANCER' ? '\n• “Draft a proposal for the marketing site project”\n• “Help me improve my profile bio”' : ''
    }${
      user.role === 'CLIENT'
        ? '\n• “Help me write a project brief. We need a six-week React dashboard for our ops team…”'
        : ''
    }`,
    mode: 'LOCAL',
  };
}

async function projectDetailReply(projectId: string, user: ToolUser): Promise<AssistantReply> {
  const data = await toolJson('get_project_details', { projectId }, user);
  if (!data || data.error) {
    return {
      content:
        'I could not find that project. It may have been removed, or the ID may be incorrect. I will not guess at its details.',
      mode: 'LOCAL',
    };
  }
  const skills = (data.skills as string[] | undefined) ?? [];
  return {
    content: `**${data.title}**\n\n${
      data.description
    }\n\nBudget: **${money(Number(data.budgetMinCents))}–${money(
      Number(data.budgetMaxCents),
    )}** · Category: ${data.category} · ${dateLabel(
      typeof data.deadline === 'string' ? data.deadline : null,
    )}\nSkills: ${skills.length > 0 ? skills.join(', ') : 'not listed'}\nStatus: ${String(
      data.status,
    )} · Proposals: ${String(data.proposalCount)}\n\n${String(data.path)}`,
    mode: 'LOCAL',
  };
}

/**
 * Deterministic assistant used when no AI provider is configured or the
 * provider fails. It operates only through the same read/draft tools.
 */
export async function localAssistantReply(
  user: ToolUser,
  message: string,
): Promise<AssistantReply> {
  const lower = message.toLowerCase();

  const uuid = message.match(
    /\b[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\b/i,
  );
  if (uuid?.[0]) {
    return projectDetailReply(uuid[0], user);
  }

  const mentionsProject =
    /\b(project|projects|work|gig|brief|role|looking for|find|search|browse)\b/.test(lower);
  const mentionsProposal = /\b(proposal|cover letter|apply|bid)\b/.test(lower);
  const mentionsProfile = /\b(profile|headline|bio|about me)\b/.test(lower);
  const mentionsBrief = /\b(project brief|brief|post a project|project post)\b/.test(lower);

  if (mentionsProposal) return proposalReply(message, user);
  if (mentionsProfile && /\b(draft|write|improve|update|generate|rewrite)\b/.test(lower)) {
    return profileReply(user);
  }
  if (mentionsBrief && /\b(draft|write|help|create|generate)\b/.test(lower)) {
    return briefReply(message, user);
  }
  if (mentionsProject) return searchReply(message, user);

  return helpReply(user);
}
