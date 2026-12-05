import type { Prisma, User } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import type { UpdateProfileInput } from '../validators/user.schemas.js';
import { badRequest, forbidden, notFound } from '../utils/errors.js';
import {
  projectCardInclude,
  proposalInclude,
  publicClientInclude,
  publicFreelancerInclude,
  selfProfileInclude,
  serializeProposal,
  serializeProjectCard,
  serializePublicClient,
  serializePublicFreelancer,
  serializeSelfProfile,
  type MyProposalDto,
} from '../utils/dto.js';

async function fetchSelfProfile(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: selfProfileInclude,
  });
  if (!user) throw notFound('Profile not found.');
  return user;
}

export async function getSelfProfile(userId: string) {
  const user = await fetchSelfProfile(userId);
  return serializeSelfProfile(user);
}

type CompletenessUser = {
  headline: string | null;
  bio: string | null;
  location: string | null;
  freelancerProfile: {
    title: string | null;
    hourlyRateCents: number | null;
    experienceYears: number | null;
    portfolioUrl: string | null;
    skills: unknown[];
  } | null;
};

export function calculateProfileCompleteness(user: CompletenessUser): {
  percent: number;
  missing: string[];
} {
  const checks: Array<{ label: string; complete: boolean; weight: number }> = [
    { label: 'Headline', complete: Boolean(user.headline?.trim()), weight: 15 },
    { label: 'Bio', complete: Boolean(user.bio?.trim()), weight: 20 },
    { label: 'Location', complete: Boolean(user.location?.trim()), weight: 5 },
    { label: 'Professional title', complete: Boolean(user.freelancerProfile?.title?.trim()), weight: 10 },
    { label: 'Hourly rate', complete: user.freelancerProfile?.hourlyRateCents != null, weight: 10 },
    { label: 'Experience', complete: user.freelancerProfile?.experienceYears != null, weight: 10 },
    { label: 'Portfolio link', complete: Boolean(user.freelancerProfile?.portfolioUrl?.trim()), weight: 10 },
    { label: 'Skills', complete: Boolean(user.freelancerProfile?.skills.length), weight: 20 },
  ];

  const percent = checks.reduce((total, check) => total + (check.complete ? check.weight : 0), 0);
  return {
    percent,
    missing: checks.filter((check) => !check.complete).map((check) => check.label),
  };
}

export async function updateProfile(userId: string, input: UpdateProfileInput) {
  const current = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, role: true },
  });
  if (!current) throw notFound('Profile not found.');

  const hasFreelancerFields =
    input.title !== undefined ||
    input.hourlyRateCents !== undefined ||
    input.availability !== undefined ||
    input.experienceYears !== undefined ||
    input.portfolioUrl !== undefined ||
    input.skillIds !== undefined;

  const hasClientFields =
    input.companyName !== undefined || input.industry !== undefined || input.website !== undefined;

  if (hasFreelancerFields && current.role !== 'FREELANCER') {
    throw badRequest('Freelancer profile fields are not available for this account.', {
      title: ['Not available for your role.'],
    });
  }
  if (hasClientFields && current.role !== 'CLIENT') {
    throw badRequest('Client profile fields are not available for this account.', {
      companyName: ['Not available for your role.'],
    });
  }

  const commonData: Prisma.UserUpdateInput = {};
  if (input.name !== undefined) commonData.name = input.name;
  if (input.headline !== undefined) commonData.headline = input.headline;
  if (input.bio !== undefined) commonData.bio = input.bio;
  if (input.location !== undefined) commonData.location = input.location;
  if (input.avatarUrl !== undefined) commonData.avatarUrl = input.avatarUrl;

  const freelancerData: Prisma.FreelancerProfileUpdateInput = {};
  if (input.title !== undefined) freelancerData.title = input.title;
  if (input.hourlyRateCents !== undefined) freelancerData.hourlyRateCents = input.hourlyRateCents;
  if (input.availability !== undefined) freelancerData.availability = input.availability;
  if (input.experienceYears !== undefined) freelancerData.experienceYears = input.experienceYears;
  if (input.portfolioUrl !== undefined) freelancerData.portfolioUrl = input.portfolioUrl;

  const clientData: Prisma.ClientProfileUpdateInput = {};
  if (input.companyName !== undefined) clientData.companyName = input.companyName;
  if (input.industry !== undefined) clientData.industry = input.industry;
  if (input.website !== undefined) clientData.website = input.website;

  await prisma.$transaction(async (tx) => {
    if (Object.keys(commonData).length > 0) {
      await tx.user.update({ where: { id: userId }, data: commonData });
    }

    if (current.role === 'FREELANCER') {
      const profile = await tx.freelancerProfile.upsert({
        where: { userId },
        update: freelancerData,
        create: {
          userId,
          ...(input.title !== undefined ? { title: input.title } : {}),
          ...(input.hourlyRateCents !== undefined
            ? { hourlyRateCents: input.hourlyRateCents }
            : {}),
          ...(input.availability !== undefined ? { availability: input.availability } : {}),
          ...(input.experienceYears !== undefined
            ? { experienceYears: input.experienceYears }
            : {}),
          ...(input.portfolioUrl !== undefined ? { portfolioUrl: input.portfolioUrl } : {}),
        },
      });

      if (input.skillIds !== undefined) {
        const uniqueSkillIds = [...new Set(input.skillIds)];
        const existing = await tx.skill.count({ where: { id: { in: uniqueSkillIds } } });
        if (existing !== uniqueSkillIds.length) {
          throw badRequest('One or more selected skills do not exist.', {
            skillIds: ['Choose skills from the catalog.'],
          });
        }
        await tx.freelancerSkill.deleteMany({ where: { freelancerProfileId: profile.id } });
        if (uniqueSkillIds.length > 0) {
          await tx.freelancerSkill.createMany({
            data: uniqueSkillIds.map((skillId) => ({
              freelancerProfileId: profile.id,
              skillId,
            })),
          });
        }
      }
    }

    if (current.role === 'CLIENT') {
      await tx.clientProfile.upsert({
        where: { userId },
        update: clientData,
        create: {
          userId,
          ...(input.companyName !== undefined ? { companyName: input.companyName } : {}),
          ...(input.industry !== undefined ? { industry: input.industry } : {}),
          ...(input.website !== undefined ? { website: input.website } : {}),
        },
      });
    }
  });

  return getSelfProfile(userId);
}

export async function getFreelancerProfile(userId: string) {
  const user = await prisma.user.findFirst({
    where: { id: userId, role: 'FREELANCER', isSuspended: false },
    include: publicFreelancerInclude,
  });
  if (!user) throw notFound('Freelancer profile not found.');

  const [completedProjects, activeProjects] = await Promise.all([
    prisma.project.count({ where: { assignedFreelancerId: userId, status: 'COMPLETED' } }),
    prisma.project.count({ where: { assignedFreelancerId: userId, status: 'IN_PROGRESS' } }),
  ]);

  return serializePublicFreelancer(user, {
    completedProjects,
    activeProjects,
    memberSince: user.createdAt,
  });
}

export async function getClientProfile(userId: string) {
  const user = await prisma.user.findFirst({
    where: { id: userId, role: 'CLIENT', isSuspended: false },
    include: publicClientInclude,
  });
  if (!user) throw notFound('Client profile not found.');

  const [openProjects, completedProjects, openProjectList] = await Promise.all([
    prisma.project.count({ where: { clientId: userId, status: 'OPEN' } }),
    prisma.project.count({ where: { clientId: userId, status: 'COMPLETED' } }),
    prisma.project.findMany({
      where: { clientId: userId, status: 'OPEN' },
      include: projectCardInclude,
      orderBy: { createdAt: 'desc' },
      take: 6,
    }),
  ]);

  return {
    profile: serializePublicClient(user, { openProjects, completedProjects }),
    openProjects: openProjectList.map(serializeProjectCard),
  };
}

export async function getMyProjects(user: Pick<User, 'id' | 'role'>) {
  const projects = await prisma.project.findMany({
    where: user.role === 'ADMIN' ? {} : { clientId: user.id },
    include: projectCardInclude,
    orderBy: { updatedAt: 'desc' },
    take: 50,
  });
  return projects.map(serializeProjectCard);
}

export async function getMyProposals(user: Pick<User, 'id' | 'role'>) {
  const proposals = await prisma.proposal.findMany({
    where: user.role === 'ADMIN' ? {} : { freelancerId: user.id },
    include: proposalInclude,
    orderBy: { updatedAt: 'desc' },
    take: 50,
  });
  return proposals.map(serializeProposal);
}

export async function getOverview(user: Pick<User, 'id' | 'role' | 'name'>) {
  if (user.role === 'CLIENT') {
    const [openProjects, inProgressProjects, completedProjects, proposalsReceived, recentProjects] =
      await Promise.all([
        prisma.project.count({ where: { clientId: user.id, status: 'OPEN' } }),
        prisma.project.count({ where: { clientId: user.id, status: 'IN_PROGRESS' } }),
        prisma.project.count({ where: { clientId: user.id, status: 'COMPLETED' } }),
        prisma.proposal.count({ where: { project: { clientId: user.id }, status: 'PENDING' } }),
        prisma.project.findMany({
          where: { clientId: user.id },
          include: projectCardInclude,
          orderBy: { updatedAt: 'desc' },
          take: 5,
        }),
      ]);

    return {
      role: user.role,
      counts: {
        openProjects,
        inProgressProjects,
        completedProjects,
        proposalsReceived,
      },
      recentProjects: recentProjects.map(serializeProjectCard),
    };
  }

  if (user.role === 'FREELANCER') {
    const selfProfile = await fetchSelfProfile(user.id);
    const completeness = calculateProfileCompleteness(selfProfile);
    const skillIds =
      selfProfile.freelancerProfile?.skills.map((entry) => entry.skill.id) ?? [];

    const [pendingProposals, acceptedProposals, activeProjects, openProjects, recommendedBySkill, recentProposals] =
      await Promise.all([
        prisma.proposal.count({ where: { freelancerId: user.id, status: 'PENDING' } }),
        prisma.proposal.count({ where: { freelancerId: user.id, status: 'ACCEPTED' } }),
        prisma.project.count({ where: { assignedFreelancerId: user.id, status: 'IN_PROGRESS' } }),
        prisma.project.count({ where: { status: 'OPEN' } }),
        prisma.project.findMany({
          where: {
            status: 'OPEN',
            ...(skillIds.length > 0 ? { skills: { some: { skillId: { in: skillIds } } } } : {}),
          },
          include: projectCardInclude,
          orderBy: { createdAt: 'desc' },
          take: 4,
        }),
        prisma.proposal.findMany({
          where: { freelancerId: user.id },
          include: proposalInclude,
          orderBy: { updatedAt: 'desc' },
          take: 5,
        }),
      ]);

    let recommended = recommendedBySkill;
    if (recommended.length === 0) {
      recommended = await prisma.project.findMany({
        where: { status: 'OPEN' },
        include: projectCardInclude,
        orderBy: { createdAt: 'desc' },
        take: 4,
      });
    }

    return {
      role: user.role,
      counts: {
        pendingProposals,
        acceptedProposals,
        activeProjects,
        openProjects,
      },
      profileCompleteness: completeness.percent,
      missingProfileFields: completeness.missing,
      recommendedProjects: recommended.map(serializeProjectCard),
      recentProposals: recentProposals.map(serializeProposal),
    };
  }

  const [users, freelancers, clients, openProjects] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { role: 'FREELANCER' } }),
    prisma.user.count({ where: { role: 'CLIENT' } }),
    prisma.project.count({ where: { status: 'OPEN' } }),
  ]);

  return {
    role: user.role,
    counts: { users, freelancers, clients, openProjects },
  };
}

export function assertRoleFieldAccess(role: string): void {
  if (role === 'ADMIN') {
    // Admin accounts use the shared fields only.
    return;
  }
}

export type { MyProposalDto };
