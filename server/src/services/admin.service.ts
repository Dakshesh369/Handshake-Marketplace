import type { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import type { AdminProjectsQuery, AdminUsersQuery } from '../validators/user.schemas.js';
import { forbidden, notFound } from '../utils/errors.js';
import { buildPagination, paginationSkip } from '../utils/pagination.js';
import { projectCardInclude, serializeProjectCard } from '../utils/dto.js';

const adminUserSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  isSuspended: true,
  headline: true,
  location: true,
  createdAt: true,
  _count: { select: { clientProjects: true, proposals: true } },
} satisfies Prisma.UserSelect;

function serializeAdminUser(user: Prisma.UserGetPayload<{ select: typeof adminUserSelect }>) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    isSuspended: user.isSuspended,
    headline: user.headline,
    location: user.location,
    createdAt: user.createdAt,
    projectCount: user._count.clientProjects,
    proposalCount: user._count.proposals,
  };
}

export async function getAdminOverview() {
  const [
    users,
    freelancers,
    clients,
    suspendedUsers,
    openProjects,
    inProgressProjects,
    completedProjects,
    proposals,
    recentUsers,
    recentProjects,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { role: 'FREELANCER' } }),
    prisma.user.count({ where: { role: 'CLIENT' } }),
    prisma.user.count({ where: { isSuspended: true } }),
    prisma.project.count({ where: { status: 'OPEN' } }),
    prisma.project.count({ where: { status: 'IN_PROGRESS' } }),
    prisma.project.count({ where: { status: 'COMPLETED' } }),
    prisma.proposal.count(),
    prisma.user.findMany({
      select: adminUserSelect,
      orderBy: { createdAt: 'desc' },
      take: 5,
    }),
    prisma.project.findMany({
      include: projectCardInclude,
      orderBy: { createdAt: 'desc' },
      take: 5,
    }),
  ]);

  return {
    counts: {
      users,
      freelancers,
      clients,
      suspendedUsers,
      openProjects,
      inProgressProjects,
      completedProjects,
      proposals,
    },
    recentUsers: recentUsers.map(serializeAdminUser),
    recentProjects: recentProjects.map(serializeProjectCard),
  };
}

export async function listAdminUsers(query: AdminUsersQuery) {
  const conditions: Prisma.UserWhereInput[] = [];
  if (query.q) {
    conditions.push({
      OR: [
        { name: { contains: query.q, mode: 'insensitive' } },
        { email: { contains: query.q, mode: 'insensitive' } },
      ],
    });
  }
  if (query.role) conditions.push({ role: query.role });
  if (query.suspended !== undefined) conditions.push({ isSuspended: query.suspended });

  const where: Prisma.UserWhereInput = conditions.length > 0 ? { AND: conditions } : {};

  const [total, users] = await prisma.$transaction([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      select: adminUserSelect,
      orderBy: { createdAt: 'desc' },
      skip: paginationSkip(query.page, query.pageSize),
      take: query.pageSize,
    }),
  ]);

  return {
    users: users.map(serializeAdminUser),
    pagination: buildPagination(query.page, query.pageSize, total),
  };
}

export async function setUserSuspension(
  adminId: string,
  userId: string,
  suspended: boolean,
) {
  if (adminId === userId) {
    throw forbidden('You cannot suspend your own account.');
  }

  const target = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, role: true },
  });
  if (!target) throw notFound('User not found.');

  const updated = await prisma.user.update({
    where: { id: userId },
    data: { isSuspended: suspended },
    select: adminUserSelect,
  });

  if (suspended) {
    await prisma.session.deleteMany({ where: { userId } });
  }

  return serializeAdminUser(updated);
}

export async function listAdminProjects(query: AdminProjectsQuery) {
  const conditions: Prisma.ProjectWhereInput[] = [];
  if (query.status) conditions.push({ status: query.status });
  if (query.q) {
    conditions.push({
      OR: [
        { title: { contains: query.q, mode: 'insensitive' } },
        { description: { contains: query.q, mode: 'insensitive' } },
      ],
    });
  }
  const where: Prisma.ProjectWhereInput = conditions.length > 0 ? { AND: conditions } : {};

  const [total, projects] = await prisma.$transaction([
    prisma.project.count({ where }),
    prisma.project.findMany({
      where,
      include: projectCardInclude,
      orderBy: { createdAt: 'desc' },
      skip: paginationSkip(query.page, query.pageSize),
      take: query.pageSize,
    }),
  ]);

  return {
    projects: projects.map(serializeProjectCard),
    pagination: buildPagination(query.page, query.pageSize, total),
  };
}
