import { z } from 'zod';
import type { Role } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/errors.js';
import { uuidSchema, PROJECT_CATEGORIES } from '../validators/common.schemas.js';
import { getSelfProfile } from '../services/user.service.js';
import {
  generateProfileDraft,
  generateProjectBriefDraft,
  generateProposalDraft,
} from './drafts.js';

export interface ToolUser {
  id: string;
  name: string;
  role: Role;
}

const searchProjectsArgs = z.object({
  query: z.string().trim().max(100).optional(),
  category: z.enum(PROJECT_CATEGORIES).optional(),
  skills: z.array(z.string().trim().min(1).max(60)).max(10).optional(),
  budgetMaxCents: z.coerce.number().int().min(100).max(100_000_000).optional(),
  limit: z.coerce.number().int().min(1).max(10).optional(),
});

const getProjectArgs = z.object({ projectId: uuidSchema });

const profileDraftArgs = z.object({
  highlights: z.string().trim().max(500).optional(),
});

const projectBriefArgs = z.object({
  notes: z.string().trim().min(10).max(3000),
  title: z.string().trim().max(140).optional(),
  category: z.enum(PROJECT_CATEGORIES).optional(),
  skills: z.array(z.string().trim().min(1).max(60)).max(10).optional(),
});

const proposalDraftArgs = z.object({
  projectId: uuidSchema,
  highlights: z.string().trim().max(800).optional(),
});

const noArgs = z.object({}).strict();

function clientName(client: {
  name: string;
  clientProfile: { companyName: string | null } | null;
}): string {
  return client.clientProfile?.companyName?.trim() || client.name;
}

async function searchProjects(args: z.infer<typeof searchProjectsArgs>, user: ToolUser) {
  const limit = args.limit ?? 5;
  const conditions: Record<string, unknown>[] = [{ status: 'OPEN' }];

  if (args.query) {
    conditions.push({
      OR: [
        { title: { contains: args.query, mode: 'insensitive' } },
        { description: { contains: args.query, mode: 'insensitive' } },
        { skills: { some: { skill: { name: { contains: args.query, mode: 'insensitive' } } } } },
      ],
    });
  }
  if (args.category) conditions.push({ category: args.category });
  if (args.skills && args.skills.length > 0) {
    conditions.push({
      AND: args.skills.map((skill) => ({
        skills: { some: { skill: { name: { equals: skill, mode: 'insensitive' } } } },
      })),
    });
  }
  if (args.budgetMaxCents !== undefined) {
    conditions.push({ budgetMaxCents: { lte: args.budgetMaxCents } });
  }

  const where = {
    AND: conditions,
    ...(user.role === 'CLIENT' ? { clientId: { not: user.id } } : {}),
  };

  const [total, projects] = await Promise.all([
    prisma.project.count({ where }),
    prisma.project.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: limit,
      select: {
        id: true,
        title: true,
        description: true,
        category: true,
        budgetMinCents: true,
        budgetMaxCents: true,
        currency: true,
        deadline: true,
        createdAt: true,
        client: {
          select: {
            name: true,
            clientProfile: { select: { companyName: true } },
          },
        },
        skills: { select: { skill: { select: { name: true } } } },
        _count: { select: { proposals: true } },
      },
    }),
  ]);

  return {
    total,
    returned: projects.length,
    projects: projects.map((project) => ({
      id: project.id,
      title: project.title,
      summary: project.description.replace(/\s+/g, ' ').slice(0, 260),
      category: project.category,
      budgetMinCents: project.budgetMinCents,
      budgetMaxCents: project.budgetMaxCents,
      currency: project.currency,
      deadline: project.deadline?.toISOString() ?? null,
      skills: project.skills.map((entry) => entry.skill.name),
      client: clientName(project.client),
      proposalCount: project._count.proposals,
      path: `/projects/${project.id}`,
    })),
  };
}

async function getProjectDetails(args: z.infer<typeof getProjectArgs>) {
  const project = await prisma.project.findUnique({
    where: { id: args.projectId },
    select: {
      id: true,
      title: true,
      description: true,
      category: true,
      budgetMinCents: true,
      budgetMaxCents: true,
      currency: true,
      deadline: true,
      status: true,
      createdAt: true,
      completedAt: true,
      client: {
        select: {
          name: true,
          location: true,
          headline: true,
          clientProfile: { select: { companyName: true, industry: true, website: true } },
        },
      },
      assignedFreelancer: { select: { name: true, headline: true } },
      skills: { select: { skill: { select: { name: true } } } },
      _count: { select: { proposals: true } },
    },
  });
  if (!project) return { error: 'Project not found. Do not describe a project you could not retrieve.' };

  return {
    id: project.id,
    title: project.title,
    description: project.description,
    category: project.category,
    budgetMinCents: project.budgetMinCents,
    budgetMaxCents: project.budgetMaxCents,
    currency: project.currency,
    deadline: project.deadline?.toISOString() ?? null,
    status: project.status,
    skills: project.skills.map((entry) => entry.skill.name),
    proposalCount: project._count.proposals,
    client: {
      name: clientName(project.client),
      location: project.client.location,
      headline: project.client.headline,
      companyName: project.client.clientProfile?.companyName ?? null,
      industry: project.client.clientProfile?.industry ?? null,
      website: project.client.clientProfile?.website ?? null,
    },
    assignedFreelancer: project.assignedFreelancer,
    path: `/projects/${project.id}`,
  };
}

async function getUserProfile(user: ToolUser) {
  const profile = await getSelfProfile(user.id);
  return {
    id: profile.id,
    name: profile.name,
    role: profile.role,
    headline: profile.headline,
    bio: profile.bio,
    location: profile.location,
    avatarUrl: profile.avatarUrl,
    clientProfile: profile.clientProfile,
    freelancerProfile: profile.freelancerProfile,
  };
}

type ToolResult = Record<string, unknown>;

async function runTool(
  name: string,
  rawArgs: unknown,
  user: ToolUser,
): Promise<ToolResult> {
  switch (name) {
    case 'search_projects':
      return searchProjects(searchProjectsArgs.parse(rawArgs), user);
    case 'get_project_details':
      return getProjectDetails(getProjectArgs.parse(rawArgs));
    case 'get_user_profile':
      noArgs.parse(rawArgs ?? {});
      return { profile: await getUserProfile(user) };
    case 'generate_profile_description': {
      const args = profileDraftArgs.parse(rawArgs ?? {});
      const result = await generateProfileDraft(user.id, args, { useProvider: false });
      return {
        draftType: 'profile',
        draft: result.draft,
        note: 'This is a draft. Nothing was saved. The user must review and save it in Settings.',
      };
    }
    case 'generate_project_brief': {
      const args = projectBriefArgs.parse(rawArgs ?? {});
      const result = await generateProjectBriefDraft(user.id, user.role, args, {
        useProvider: false,
      });
      return {
        draftType: 'project_brief',
        draft: result.draft,
        note: 'This is a draft. No project was created or published. The user must review it in the project form.',
      };
    }
    case 'generate_proposal_draft': {
      const args = proposalDraftArgs.parse(rawArgs ?? {});
      const result = await generateProposalDraft(user.id, user.role, args, {
        useProvider: false,
      });
      return {
        draftType: 'proposal',
        draft: result.draft,
        note: 'This is a draft. No proposal was submitted. The user must review and submit it from the project page.',
      };
    }
    default:
      return { error: 'Unknown tool.' };
  }
}

/**
 * Executes a provider-requested tool with strict argument validation.
 * Errors are returned as data so the model can recover without crashing the request.
 */
export async function executeTool(
  name: string,
  rawArguments: string | undefined,
  user: ToolUser,
): Promise<{ content: string; isError: boolean }> {
  let args: unknown = {};
  if (rawArguments && rawArguments.trim() !== '') {
    try {
      args = JSON.parse(rawArguments);
    } catch {
      return {
        content: JSON.stringify({ error: 'Tool arguments were not valid JSON.' }),
        isError: true,
      };
    }
  }

  try {
    const result = await runTool(name, args, user);
    const serialized = JSON.stringify(result);
    return {
      content:
        serialized.length > 16_000
          ? JSON.stringify({ error: 'Result too large.', truncated: serialized.slice(0, 16_000) })
          : serialized,
      isError: false,
    };
  } catch (error) {
    const message =
      error instanceof AppError
        ? error.message
        : error instanceof z.ZodError
          ? 'Tool arguments were invalid.'
          : 'The tool could not complete this request.';
    return { content: JSON.stringify({ error: message }), isError: true };
  }
}
