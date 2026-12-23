import type { Prisma, ProjectStatus, User } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import type { CreateProjectInput, ProjectListQuery, UpdateProjectInput } from '../validators/project.schemas.js';
import { badRequest, conflict, forbidden, notFound } from '../utils/errors.js';
import { buildPagination, paginationSkip } from '../utils/pagination.js';
import {
  projectCardInclude,
  serializeProjectCard,
  serializeProjectDetail,
} from '../utils/dto.js';
import { notify } from './notification.service.js';

async function ensureSkillsExist(skillIds: string[]): Promise<void> {
  const uniqueSkillIds = [...new Set(skillIds)];
  const count = await prisma.skill.count({ where: { id: { in: uniqueSkillIds } } });
  if (count !== uniqueSkillIds.length) {
    throw badRequest('One or more selected skills do not exist.', {
      skillIds: ['Choose skills from the catalog.'],
    });
  }
}

async function fetchProjectRecord(projectId: string) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: projectCardInclude,
  });
  if (!project) throw notFound('Project not found.');
  return project;
}

export async function listProjects(query: ProjectListQuery) {
  const conditions: Prisma.ProjectWhereInput[] = [{ status: 'OPEN' }];

  if (query.q) {
    conditions.push({
      OR: [
        { title: { contains: query.q, mode: 'insensitive' } },
        { description: { contains: query.q, mode: 'insensitive' } },
        { skills: { some: { skill: { name: { contains: query.q, mode: 'insensitive' } } } } },
      ],
    });
  }
  if (query.category) {
    conditions.push({ category: query.category });
  }
  if (query.skills.length > 0) {
    conditions.push({ skills: { some: { skillId: { in: query.skills } } } });
  }
  if (query.budgetMinCents !== undefined) {
    conditions.push({ budgetMaxCents: { gte: query.budgetMinCents } });
  }
  if (query.budgetMaxCents !== undefined) {
    conditions.push({ budgetMinCents: { lte: query.budgetMaxCents } });
  }

  const where: Prisma.ProjectWhereInput = { AND: conditions };
  const orderBy: Prisma.ProjectOrderByWithRelationInput[] =
    query.sort === 'budget_asc'
      ? [{ budgetMinCents: 'asc' }, { createdAt: 'desc' }]
      : query.sort === 'budget_desc'
        ? [{ budgetMaxCents: 'desc' }, { createdAt: 'desc' }]
        : query.sort === 'deadline'
          ? [{ deadline: { sort: 'asc', nulls: 'last' } }, { createdAt: 'desc' }]
          : [{ createdAt: 'desc' }];

  const [total, projects] = await prisma.$transaction([
    prisma.project.count({ where }),
    prisma.project.findMany({
      where,
      include: projectCardInclude,
      orderBy,
      skip: paginationSkip(query.page, query.pageSize),
      take: query.pageSize,
    }),
  ]);

  return {
    projects: projects.map(serializeProjectCard),
    pagination: buildPagination(query.page, query.pageSize, total),
  };
}

export async function getProjectDetail(
  projectId: string,
  viewer?: Pick<User, 'id' | 'role'>,
) {
  const project = await fetchProjectRecord(projectId);

  let myProposal = null;
  if (viewer?.role === 'FREELANCER') {
    myProposal = await prisma.proposal.findUnique({
      where: { projectId_freelancerId: { projectId, freelancerId: viewer.id } },
      select: {
        id: true,
        status: true,
        bidAmountCents: true,
        estimatedDays: true,
        createdAt: true,
      },
    });
  }

  return serializeProjectDetail(project, myProposal);
}

export async function createProject(user: Pick<User, 'id' | 'role'>, input: CreateProjectInput) {
  await ensureSkillsExist(input.skillIds);

  const project = await prisma.$transaction(async (tx) => {
    return tx.project.create({
      data: {
        clientId: user.id,
        title: input.title,
        description: input.description,
        category: input.category,
        budgetMinCents: input.budgetMinCents,
        budgetMaxCents: input.budgetMaxCents,
        currency: input.currency,
        deadline: input.deadline ?? null,
        status: 'OPEN',
        skills: {
          create: [...new Set(input.skillIds)].map((skillId) => ({ skillId })),
        },
      },
    });
  });

  return getProjectDetail(project.id, { id: user.id, role: user.role });
}

export async function updateProject(
  user: Pick<User, 'id' | 'role'>,
  projectId: string,
  input: UpdateProjectInput,
) {
  const existing = await prisma.project.findUnique({
    where: { id: projectId },
    select: {
      id: true,
      clientId: true,
      status: true,
      budgetMinCents: true,
      budgetMaxCents: true,
    },
  });
  if (!existing) throw notFound('Project not found.');
  if (existing.clientId !== user.id) {
    throw forbidden('Only the project owner can edit this project.');
  }
  if (existing.status !== 'OPEN') {
    throw conflict('Only open projects can be edited.');
  }

  const budgetMin = input.budgetMinCents ?? existing.budgetMinCents;
  const budgetMax = input.budgetMaxCents ?? existing.budgetMaxCents;
  if (budgetMax < budgetMin) {
    throw badRequest('Maximum budget must be at least the minimum budget.', {
      budgetMaxCents: ['Maximum budget must be at least the minimum budget.'],
    });
  }
  if (input.skillIds !== undefined) {
    await ensureSkillsExist(input.skillIds);
  }

  const data: Prisma.ProjectUpdateInput = {};
  if (input.title !== undefined) data.title = input.title;
  if (input.description !== undefined) data.description = input.description;
  if (input.category !== undefined) data.category = input.category;
  if (input.budgetMinCents !== undefined) data.budgetMinCents = input.budgetMinCents;
  if (input.budgetMaxCents !== undefined) data.budgetMaxCents = input.budgetMaxCents;
  if (input.currency !== undefined) data.currency = input.currency;
  if (input.deadline !== undefined) data.deadline = input.deadline;

  await prisma.$transaction(async (tx) => {
    await tx.project.update({ where: { id: projectId }, data });
    if (input.skillIds !== undefined) {
      await tx.projectSkill.deleteMany({ where: { projectId } });
      const uniqueSkillIds = [...new Set(input.skillIds)];
      if (uniqueSkillIds.length > 0) {
        await tx.projectSkill.createMany({
          data: uniqueSkillIds.map((skillId) => ({ projectId, skillId })),
        });
      }
    }
  });

  return getProjectDetail(projectId, { id: user.id, role: user.role });
}

export async function cancelProject(user: Pick<User, 'id' | 'role'>, projectId: string) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: {
      id: true,
      title: true,
      clientId: true,
      assignedFreelancerId: true,
      status: true,
    },
  });
  if (!project) throw notFound('Project not found.');

  if (user.role === 'ADMIN') {
    if (project.status === 'COMPLETED') throw conflict('Completed projects cannot be cancelled.');
    if (project.status === 'CANCELLED') throw conflict('This project is already cancelled.');
  } else {
    if (project.clientId !== user.id) {
      throw forbidden('Only the project owner can cancel this project.');
    }
    if (project.status !== 'OPEN') {
      throw conflict('Only open projects can be cancelled.');
    }
  }

  await prisma.project.update({
    where: { id: projectId },
    data: { status: 'CANCELLED' },
  });

  if (project.assignedFreelancerId) {
    await notify({
      userId: project.assignedFreelancerId,
      type: 'PROJECT_CANCELLED',
      title: 'A project was cancelled',
      body: `“${project.title}” is no longer active.`,
      link: `/projects/${project.id}`,
      projectId: project.id,
    });
  }
  if (user.role === 'ADMIN' && project.clientId !== user.id) {
    await notify({
      userId: project.clientId,
      type: 'PROJECT_CANCELLED',
      title: 'Your project was cancelled by an administrator',
      body: `“${project.title}” was removed from the marketplace.`,
      link: `/projects/${project.id}`,
      projectId: project.id,
    });
  }

  return getProjectDetail(projectId, { id: user.id, role: user.role });
}

export async function completeProject(user: Pick<User, 'id' | 'role'>, projectId: string) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: {
      id: true,
      title: true,
      clientId: true,
      assignedFreelancerId: true,
      status: true,
    },
  });
  if (!project) throw notFound('Project not found.');
  if (project.clientId !== user.id) {
    throw forbidden('Only the project owner can complete this project.');
  }
  if (project.status !== 'IN_PROGRESS') {
    throw conflict('Only projects in progress can be marked complete.');
  }

  await prisma.project.update({
    where: { id: projectId },
    data: { status: 'COMPLETED', completedAt: new Date() },
  });

  if (project.assignedFreelancerId) {
    await notify({
      userId: project.assignedFreelancerId,
      type: 'PROJECT_COMPLETED',
      title: 'Project marked complete',
      body: `The client marked “${project.title}” complete.`,
      link: `/projects/${project.id}`,
      projectId: project.id,
    });
  }

  return getProjectDetail(projectId, { id: user.id, role: user.role });
}

export async function getProjectProposalCountsByStatus(projectIds: string[]) {
  return prisma.proposal.groupBy({
    by: ['projectId', 'status'],
    where: { projectId: { in: projectIds } },
    _count: { _all: true },
  });
}

export type { ProjectStatus };
