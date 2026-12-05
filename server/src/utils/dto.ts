import type { Prisma, ProposalStatus, Role } from '@prisma/client';

const skillSelect = { id: true, name: true, slug: true } as const;

export const projectCardInclude = {
  client: {
    select: {
      id: true,
      name: true,
      avatarUrl: true,
      clientProfile: { select: { companyName: true } },
    },
  },
  skills: {
    select: {
      skill: { select: skillSelect },
    },
  },
  assignedFreelancer: {
    select: { id: true, name: true, avatarUrl: true },
  },
  _count: { select: { proposals: true } },
} satisfies Prisma.ProjectInclude;

type ProjectCardRecord = Prisma.ProjectGetPayload<{ include: typeof projectCardInclude }>;

export interface MyProposalDto {
  id: string;
  status: ProposalStatus;
  bidAmountCents: number;
  estimatedDays: number;
  createdAt: Date;
}

export function serializeProjectCard(project: ProjectCardRecord) {
  return {
    id: project.id,
    title: project.title,
    description: project.description,
    category: project.category,
    budgetMinCents: project.budgetMinCents,
    budgetMaxCents: project.budgetMaxCents,
    currency: project.currency,
    deadline: project.deadline,
    status: project.status,
    createdAt: project.createdAt,
    updatedAt: project.updatedAt,
    completedAt: project.completedAt,
    proposalCount: project._count.proposals,
    client: {
      id: project.client.id,
      name: project.client.name,
      avatarUrl: project.client.avatarUrl,
      companyName: project.client.clientProfile?.companyName ?? null,
    },
    skills: project.skills.map((entry) => entry.skill),
    assignedFreelancer: project.assignedFreelancer,
  };
}

export function serializeProjectDetail(project: ProjectCardRecord, myProposal?: MyProposalDto | null) {
  return {
    ...serializeProjectCard(project),
    myProposal: myProposal ?? null,
  };
}

export const proposalInclude = {
  freelancer: {
    select: {
      id: true,
      name: true,
      headline: true,
      avatarUrl: true,
      freelancerProfile: {
        select: {
          title: true,
          hourlyRateCents: true,
          experienceYears: true,
          skills: {
            select: { skill: { select: skillSelect } },
            orderBy: { skill: { name: 'asc' } },
          },
        },
      },
    },
  },
  project: {
    select: {
      id: true,
      title: true,
      status: true,
      budgetMinCents: true,
      budgetMaxCents: true,
      currency: true,
      clientId: true,
      createdAt: true,
    },
  },
} satisfies Prisma.ProposalInclude;

type ProposalRecord = Prisma.ProposalGetPayload<{ include: typeof proposalInclude }>;

export function serializeProposal(proposal: ProposalRecord) {
  return {
    id: proposal.id,
    projectId: proposal.projectId,
    status: proposal.status,
    coverLetter: proposal.coverLetter,
    bidAmountCents: proposal.bidAmountCents,
    estimatedDays: proposal.estimatedDays,
    createdAt: proposal.createdAt,
    updatedAt: proposal.updatedAt,
    freelancer: {
      id: proposal.freelancer.id,
      name: proposal.freelancer.name,
      headline: proposal.freelancer.headline,
      avatarUrl: proposal.freelancer.avatarUrl,
      title: proposal.freelancer.freelancerProfile?.title ?? null,
      hourlyRateCents: proposal.freelancer.freelancerProfile?.hourlyRateCents ?? null,
      experienceYears: proposal.freelancer.freelancerProfile?.experienceYears ?? null,
      skills:
        proposal.freelancer.freelancerProfile?.skills.map((entry) => entry.skill) ?? [],
    },
    project: {
      id: proposal.project.id,
      title: proposal.project.title,
      status: proposal.project.status,
      budgetMinCents: proposal.project.budgetMinCents,
      budgetMaxCents: proposal.project.budgetMaxCents,
      currency: proposal.project.currency,
      createdAt: proposal.project.createdAt,
    },
  };
}

export const selfProfileInclude = {
  clientProfile: true,
  freelancerProfile: {
    include: {
      skills: {
        include: { skill: { select: skillSelect } },
        orderBy: { skill: { name: 'asc' } },
      },
    },
  },
} satisfies Prisma.UserInclude;

type SelfProfileRecord = Prisma.UserGetPayload<{ include: typeof selfProfileInclude }>;

export function serializeSelfProfile(user: SelfProfileRecord) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    avatarUrl: user.avatarUrl,
    headline: user.headline,
    bio: user.bio,
    location: user.location,
    createdAt: user.createdAt,
    clientProfile: user.clientProfile
      ? {
          companyName: user.clientProfile.companyName,
          industry: user.clientProfile.industry,
          website: user.clientProfile.website,
        }
      : null,
    freelancerProfile: user.freelancerProfile
      ? {
          title: user.freelancerProfile.title,
          hourlyRateCents: user.freelancerProfile.hourlyRateCents,
          availability: user.freelancerProfile.availability,
          experienceYears: user.freelancerProfile.experienceYears,
          portfolioUrl: user.freelancerProfile.portfolioUrl,
          skills: user.freelancerProfile.skills.map((entry) => entry.skill),
        }
      : null,
  };
}

export function serializeSelfUser(user: {
  id: string;
  name: string;
  email: string;
  role: Role;
  avatarUrl: string | null;
  headline: string | null;
  bio?: string | null;
  location?: string | null;
  createdAt: Date;
}) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    avatarUrl: user.avatarUrl,
    headline: user.headline,
    bio: user.bio ?? null,
    location: user.location ?? null,
    createdAt: user.createdAt,
  };
}

export const publicFreelancerInclude = {
  freelancerProfile: {
    include: {
      skills: {
        include: { skill: { select: skillSelect } },
        orderBy: { skill: { name: 'asc' } },
      },
    },
  },
} satisfies Prisma.UserInclude;

export function serializePublicFreelancer(
  user: Prisma.UserGetPayload<{ include: typeof publicFreelancerInclude }>,
  stats: { completedProjects: number; activeProjects: number; memberSince: Date },
) {
  return {
    id: user.id,
    name: user.name,
    role: user.role,
    avatarUrl: user.avatarUrl,
    headline: user.headline,
    bio: user.bio,
    location: user.location,
    createdAt: user.createdAt,
    title: user.freelancerProfile?.title ?? null,
    hourlyRateCents: user.freelancerProfile?.hourlyRateCents ?? null,
    availability: user.freelancerProfile?.availability ?? null,
    experienceYears: user.freelancerProfile?.experienceYears ?? null,
    portfolioUrl: user.freelancerProfile?.portfolioUrl ?? null,
    skills: user.freelancerProfile?.skills.map((entry) => entry.skill) ?? [],
    stats,
  };
}

export const publicClientInclude = {
  clientProfile: true,
} satisfies Prisma.UserInclude;

export function serializePublicClient(
  user: Prisma.UserGetPayload<{ include: typeof publicClientInclude }>,
  stats: { openProjects: number; completedProjects: number },
) {
  return {
    id: user.id,
    name: user.name,
    role: user.role,
    avatarUrl: user.avatarUrl,
    headline: user.headline,
    bio: user.bio,
    location: user.location,
    createdAt: user.createdAt,
    companyName: user.clientProfile?.companyName ?? null,
    industry: user.clientProfile?.industry ?? null,
    website: user.clientProfile?.website ?? null,
    stats,
  };
}
