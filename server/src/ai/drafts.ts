import { z } from 'zod';
import type { Role } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { callChatCompletion, parseProviderJson, type ProviderMessage } from './provider.js';
import { badRequest, notFound } from '../utils/errors.js';
import { getSelfProfile } from '../services/user.service.js';
import type {
  ProfileDraftInput,
  ProjectBriefDraftInput,
  ProposalDraftInput,
} from '../validators/ai.schemas.js';
import type { ProjectBriefDraftInput as BriefInput } from '../validators/ai.schemas.js';

export type DraftMode = 'provider' | 'local';

export interface ProfileDraft {
  headline: string;
  bio: string;
}

export interface ProjectBriefDraft {
  title: string;
  description: string;
  suggestedSkills: string[];
}

export interface ProposalDraft {
  coverLetter: string;
  suggestedBidCents: number;
  suggestedDays: number;
}

const profileDraftSchema = z.object({
  headline: z.string().trim().min(1).max(160),
  bio: z.string().trim().min(1).max(3000),
});

const projectBriefSchema = z.object({
  title: z.string().trim().min(10).max(140),
  description: z.string().trim().min(80).max(8000),
  suggestedSkills: z.array(z.string().trim().min(1).max(60)).max(10).default([]),
});

const proposalDraftSchema = z.object({
  coverLetter: z.string().trim().min(80).max(5000),
  suggestedBidCents: z.coerce.number().int().min(100).max(100_000_000),
  suggestedDays: z.coerce.number().int().min(1).max(365),
});

function titleCase(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function cleanSentence(value: string, max: number): string {
  const singleLine = value.replace(/\s+/g, ' ').trim();
  if (singleLine.length <= max) return singleLine;
  return `${singleLine.slice(0, max - 1).trimEnd()}…`;
}

function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name;
}

function formatAvailability(value: string | null | undefined): string | null {
  if (!value) return null;
  if (value === 'AVAILABLE') return 'available for new work';
  if (value === 'OPEN_TO_OFFERS') return 'open to the right offers';
  if (value === 'NOT_AVAILABLE') return 'not currently taking new work';
  return null;
}

const MONTHS =
  'January|February|March|April|May|June|July|August|September|October|November|December';

function amountFromToken(value: string, suffix?: string): number | null {
  const amount = Number(value.replace(/,/g, ''));
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return Math.round(amount * (suffix?.toLowerCase() === 'k' ? 1000 : 1));
}

function formatDollars(amount: number): string {
  return `$${amount.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
}

/** Pull a stated budget out of notes without inventing one. */
function extractBudget(notes: string): string | null {
  const range = notes.match(
    /\$?\s*(\d[\d,]*(?:\.\d+)?)\s*(k)?\s*(?:-|–|—|to)\s*\$?\s*(\d[\d,]*(?:\.\d+)?)\s*(k)?/i,
  );
  if (range) {
    const min = amountFromToken(range[1], range[2]);
    const max = amountFromToken(range[3], range[4]);
    if (min && max) {
      return `${formatDollars(Math.min(min, max))} – ${formatDollars(Math.max(min, max))}`;
    }
  }

  const single = notes.match(
    /(?:budget(?:\s+(?:is|of|around|about|approximately))?|around|about|up to)\s*\$?\s*(\d[\d,]*(?:\.\d+)?)\s*(k)?/i,
  );
  if (single) {
    const amount = amountFromToken(single[1], single[2]);
    if (amount) return formatDollars(amount);
  }
  return null;
}

/** Pull a stated deadline out of notes without inventing one. */
function extractDeadline(notes: string): string | null {
  const monthYear = notes.match(
    new RegExp(`\\b(${MONTHS})\\s+(?:(\\d{1,2})(?:st|nd|rd|th)?,?\\s+)?(\\d{4})\\b`, 'i'),
  );
  if (monthYear) {
    const month = titleCase(monthYear[1].toLowerCase());
    return monthYear[2]
      ? `${month} ${Number(monthYear[2])}, ${monthYear[3]}`
      : `${month} ${monthYear[3]}`;
  }

  const dayMonthYear = notes.match(
    new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MONTHS})\\s+(\\d{4})\\b`, 'i'),
  );
  if (dayMonthYear) {
    return `${titleCase(dayMonthYear[2].toLowerCase())} ${Number(dayMonthYear[1])}, ${
      dayMonthYear[3]
    }`;
  }

  const iso = notes.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  if (iso) {
    const date = new Date(Date.UTC(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3])));
    if (!Number.isNaN(date.getTime())) {
      return date.toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
        timeZone: 'UTC',
      });
    }
  }
  return null;
}

/** Find skill names already present in the notes. */
async function matchSkills(notes: string, provided: string[]): Promise<string[]> {
  const catalog = await prisma.skill.findMany({ select: { name: true }, orderBy: { name: 'asc' } });
  const haystack = notes.toLowerCase();
  const mentioned = catalog
    .map((skill) => skill.name)
    .filter((name) => haystack.includes(name.toLowerCase()));
  return [...new Set([...provided, ...mentioned])].slice(0, 10);
}

function inferCategory(notes: string): string | null {
  const text = notes.toLowerCase();
  if (/\b(ui|ux|figma|wireframe|prototype|onboarding|usability|user research)\b/.test(text)) {
    return 'UI/UX Design';
  }
  if (/\b(mobile|ios|android|react native|flutter)\b/.test(text)) {
    return 'Mobile Development';
  }
  if (/\b(dashboard|analytics|data|sql|postgres|pipeline|metrics|reporting)\b/.test(text)) {
    return 'Data & Analytics';
  }
  if (/\b(content|copywriting|article|blog|documentation|seo)\b/.test(text)) {
    return 'Content & Writing';
  }
  if (/\b(marketing|campaign|growth|brand|social)\b/.test(text)) {
    return 'Marketing';
  }
  if (/\b(website|web|react|next\.js|node|api|frontend|front-end|backend|back-end)\b/.test(text)) {
    return 'Web Development';
  }
  return null;
}

/** Turn an imperative prompt or first note into a sensible project title. */
function deriveProjectTitle(notes: string): string {
  const sentences = notes.split(/(?<=[.!?])\s+|\n+/);
  for (const rawSentence of sentences) {
    let candidate = rawSentence
      .replace(
        /^(?:please\s+|can you\s+|could you\s+)?(?:help\s+me\s+)?(?:draft|write|create|prepare|make|turn)\s+(?:this\s+)?(?:into\s+)?(?:a|an|the)?\s*(?:project\s+)?brief\s+(?:for|about|on)?\s*(?:a|an|the)?\s*/i,
        '',
      )
      .replace(/^(?:we|i)\s+(?:need|are looking for|want)\s+(?:a|an|the)?\s*/i, '')
      .replace(/\s*[—–-]\s*budget\b.*$/i, '')
      .replace(/\b(?:budget|deadline|timeline|skills?)\b\s*[:=].*$/i, '')
      .replace(/\s+/g, ' ')
      .replace(/^[\s"“”'.:;-]+|[\s"“”'.,;:]+$/g, '')
      .trim();

    if (candidate.length >= 10) {
      candidate = titleCase(candidate);
      return cleanSentence(candidate, 140);
    }
  }
  return 'New project brief';
}

async function providerDraft<T>(
  schema: z.ZodType<T>,
  system: string,
  userPrompt: string,
): Promise<T> {
  if (!env.aiProviderConfigured) throw new Error('Provider not configured.');
  const messages: ProviderMessage[] = [
    { role: 'system', content: system },
    { role: 'user', content: userPrompt },
  ];
  const response = await callChatCompletion(messages);
  return schema.parse(parseProviderJson<T>(response.content));
}

/* ------------------------------------------------------------------ */
/* Profile                                                             */
/* ------------------------------------------------------------------ */

export async function generateProfileDraft(
  userId: string,
  input: ProfileDraftInput,
  options: { useProvider?: boolean } = {},
): Promise<{ draft: ProfileDraft; mode: DraftMode }> {
  const profile = await getSelfProfile(userId);
  if (profile.role !== 'FREELANCER') {
    throw badRequest('Profile drafts are available to freelancer accounts.');
  }

  const skills = profile.freelancerProfile?.skills.map((skill) => skill.name) ?? [];
  const facts = {
    name: profile.name,
    currentHeadline: profile.headline,
    currentBio: profile.bio,
    title: profile.freelancerProfile?.title,
    skills,
    experienceYears: profile.freelancerProfile?.experienceYears,
    availability: profile.freelancerProfile?.availability,
    location: profile.location,
    highlights: input.highlights ?? null,
  };

  if (options.useProvider !== false && env.aiProviderConfigured) {
    try {
      const draft = await providerDraft(
        profileDraftSchema,
        'You write concise freelance profile copy. Use ONLY facts supplied by the user. Never invent employers, metrics, client names, years of experience, or skills. Return JSON with keys "headline" (max 160 chars) and "bio" (60-180 words, first person, warm and specific). No markdown, no code fences, JSON only.',
        JSON.stringify(facts),
      );
      return { draft, mode: 'provider' };
    } catch (error) {
      logger.warn({ err: error }, 'Profile draft provider generation failed; using local draft');
    }
  }

  const title = profile.freelancerProfile?.title?.trim() || profile.headline?.trim() || 'Freelancer';
  const leadSkills = skills.slice(0, 3).join(', ');
  const headline = cleanSentence(
    profile.headline?.trim() || (leadSkills ? `${title} · ${leadSkills}` : title),
    160,
  );

  const parts: string[] = [];
  if (profile.bio?.trim()) {
    parts.push(profile.bio.trim());
  } else {
    parts.push(`I'm ${profile.name}, a ${title.toLowerCase()} on Handshake.`);
  }
  if (skills.length > 0) {
    parts.push(`My core skills include ${skills.join(', ')}.`);
  }
  const years = profile.freelancerProfile?.experienceYears;
  if (years != null && years > 0) {
    parts.push(`I have ${years} ${years === 1 ? 'year' : 'years'} of hands-on experience.`);
  }
  if (input.highlights?.trim()) {
    parts.push(input.highlights.trim());
  }
  const availability = formatAvailability(profile.freelancerProfile?.availability);
  if (availability) {
    parts.push(`I am currently ${availability}.`);
  }
  parts.push('I care about clear scope, honest communication, and leaving teams with work they can maintain.');

  return {
    draft: {
      headline,
      bio: parts.join(' ').slice(0, 3000),
    },
    mode: 'local',
  };
}

/* ------------------------------------------------------------------ */
/* Project brief                                                       */
/* ------------------------------------------------------------------ */

export async function generateProjectBriefDraft(
  userId: string,
  role: Role,
  input: ProjectBriefDraftInput,
  options: { useProvider?: boolean } = {},
): Promise<{ draft: ProjectBriefDraft; mode: DraftMode }> {
  if (role !== 'CLIENT') {
    throw badRequest('Project brief drafts are available to client accounts.');
  }
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { name: true, clientProfile: { select: { companyName: true, industry: true } } },
  });
  if (!user) throw notFound('Profile not found.');

  const facts = {
    clientName: user.name,
    companyName: user.clientProfile?.companyName ?? null,
    industry: user.clientProfile?.industry ?? null,
    notes: input.notes,
    providedTitle: input.title ?? null,
    providedCategory: input.category ?? null,
    providedSkills: input.skills ?? [],
  };

  if (options.useProvider !== false && env.aiProviderConfigured) {
    try {
      const draft = await providerDraft(
        projectBriefSchema,
        'You turn a client’s rough notes into a clear project brief. Use ONLY the supplied notes and fields. Never invent budget numbers, deadlines, company claims, metrics, or requirements that are not implied by the notes. Return JSON with "title" (10-140 chars), "description" (120-500 words, markdown with short sections such as Overview, Scope, Deliverables, Requirements, Timeline), and "suggestedSkills" (array of skill names from the supplied skills or clearly implied by the notes; max 10). No code fences, JSON only.',
        JSON.stringify(facts),
      );
      return { draft, mode: 'provider' };
    } catch (error) {
      logger.warn({ err: error }, 'Project brief provider generation failed; using local draft');
    }
  }

  const title = input.title?.trim() ? cleanSentence(input.title.trim(), 140) : deriveProjectTitle(input.notes);
  const skills = await matchSkills(input.notes, input.skills ?? []);
  const category = input.category ?? inferCategory(input.notes);
  const budget = extractBudget(input.notes);
  const deadline = extractDeadline(input.notes);
  const skillLines =
    skills.length > 0
      ? skills.map((skill) => `- ${skill}`).join('\n')
      : '- [Add the skills this project requires]';

  const description = [
    '### Project overview',
    input.notes.trim(),
    '',
    '### Scope of work',
    '- [Confirm the first concrete deliverable from the notes above]',
    '- [Note anything that is explicitly out of scope]',
    '- [Split the work into reviewable milestones]',
    '',
    '### Requirements',
    category ? `Category: ${category}` : '- [Choose the closest category]',
    skillLines,
    '',
    '### Timeline',
    deadline
      ? `Target: ${deadline} (taken from your notes). Add any review milestones.`
      : '- [Add the target deadline and any review milestones]',
    '',
    '### Budget',
    budget
      ? `Indicated range: ${budget} (taken from your notes). Confirm the final range in the form.`
      : '- [Confirm a realistic budget range in the form]',
    '',
    '_Local draft: built only from the notes and profile facts you supplied. Replace the bracketed placeholders, then review and publish it yourself._',
  ].join('\n');

  return {
    draft: {
      title,
      description: description.slice(0, 8000),
      suggestedSkills: skills,
    },
    mode: 'local',
  };
}

/* ------------------------------------------------------------------ */
/* Proposal                                                            */
/* ------------------------------------------------------------------ */

function deadlineDays(deadline: Date | null): number | null {
  if (!deadline) return null;
  const days = Math.ceil((deadline.getTime() - Date.now()) / 86_400_000);
  return days > 0 ? days : null;
}

export async function generateProposalDraft(
  userId: string,
  role: Role,
  input: ProposalDraftInput,
  options: { useProvider?: boolean } = {},
): Promise<{ draft: ProposalDraft; mode: DraftMode }> {
  if (role !== 'FREELANCER') {
    throw badRequest('Proposal drafts are available to freelancer accounts.');
  }

  const project = await prisma.project.findUnique({
    where: { id: input.projectId },
    select: {
      id: true,
      title: true,
      description: true,
      category: true,
      budgetMinCents: true,
      budgetMaxCents: true,
      deadline: true,
      status: true,
      client: { select: { name: true } },
      skills: { select: { skill: { select: { name: true } } } },
    },
  });
  if (!project) throw notFound('Project not found.');
  if (project.status !== 'OPEN') {
    throw badRequest('This project is no longer open for proposals.');
  }

  const profile = await getSelfProfile(userId);
  if (profile.role !== 'FREELANCER') {
    throw badRequest('Proposal drafts are available to freelancer accounts.');
  }

  const projectSkills = project.skills.map((entry) => entry.skill.name);
  const freelancerSkills = profile.freelancerProfile?.skills.map((skill) => skill.name) ?? [];
  const matchingSkills = projectSkills.filter((skill) => freelancerSkills.includes(skill));
  const suggestedBidCents = Math.round(
    (project.budgetMinCents + project.budgetMaxCents) / 2 / 1000,
  ) * 1000;
  const suggestedDays = Math.min(
    90,
    Math.max(3, Math.floor((deadlineDays(project.deadline) ?? 30) * 0.8)),
  );

  if (options.useProvider !== false && env.aiProviderConfigured) {
    try {
      const draft = await providerDraft(
        proposalDraftSchema,
        'You draft one freelance proposal. Use ONLY the supplied project and freelancer facts. Never invent clients, metrics, past employers, budgets, or experience. Mention only skills the freelancer actually has. The cover letter must be 120-320 words, first person, specific, and free of hype. Return JSON with "coverLetter", "suggestedBidCents" (integer cents within the project budget), and "suggestedDays" (integer 1-365). No code fences, JSON only.',
        JSON.stringify({
          project: {
            title: project.title,
            description: project.description,
            category: project.category,
            budgetMinCents: project.budgetMinCents,
            budgetMaxCents: project.budgetMaxCents,
            skills: projectSkills,
            deadline: project.deadline?.toISOString() ?? null,
            clientFirstName: firstName(project.client.name),
          },
          freelancer: {
            name: profile.name,
            headline: profile.headline,
            bio: profile.bio,
            title: profile.freelancerProfile?.title,
            skills: freelancerSkills,
            experienceYears: profile.freelancerProfile?.experienceYears,
            availability: profile.freelancerProfile?.availability,
          },
          highlights: input.highlights ?? null,
        }),
      );

      const clamped: ProposalDraft = {
        coverLetter: draft.coverLetter,
        suggestedBidCents: Math.min(
          project.budgetMaxCents,
          Math.max(project.budgetMinCents, draft.suggestedBidCents),
        ),
        suggestedDays: draft.suggestedDays,
      };
      return { draft: clamped, mode: 'provider' };
    } catch (error) {
      logger.warn({ err: error }, 'Proposal draft provider generation failed; using local draft');
    }
  }

  const relevant = matchingSkills.length > 0 ? matchingSkills : freelancerSkills;
  const relevanceLine =
    relevant.length > 0
      ? `My experience with ${relevant.join(', ')} lines up with what you are asking for.`
      : 'I would be glad to walk through how my background fits the work.';
  const experienceLine =
    profile.freelancerProfile?.experienceYears != null
      ? `I have ${profile.freelancerProfile.experienceYears} ${
          profile.freelancerProfile.experienceYears === 1 ? 'year' : 'years'
        } of hands-on experience.`
      : '';
  const approach =
    'I would start by reading the brief closely, confirming the highest-risk requirements with you, and sharing a short delivery plan before building. I like to work in small, reviewable steps and flag gaps early rather than quietly working around them.';

  const coverLetter = [
    `Hi ${firstName(project.client.name)},`,
    '',
    `I'm interested in “${project.title}”. ${relevanceLine}${experienceLine ? ` ${experienceLine}` : ''}`,
    '',
    approach,
    input.highlights?.trim() ? `\n${input.highlights.trim()}` : '',
    '',
    `I would be glad to discuss the scope and adjust the plan to your priorities. I have suggested a bid of $${(
      suggestedBidCents / 100
    ).toLocaleString('en-US')} and an estimated ${suggestedDays} days, both of which are editable before you submit.`,
    '',
    `Best,\n${profile.name}`,
  ]
    .filter((line) => line !== '')
    .join('\n')
    .slice(0, 5000);

  return {
    draft: {
      coverLetter,
      suggestedBidCents,
      suggestedDays,
    },
    mode: 'local',
  };
}

export type { BriefInput };
