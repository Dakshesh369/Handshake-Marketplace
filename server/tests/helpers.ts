import bcrypt from 'bcryptjs';
import type { ProjectStatus, Role } from '@prisma/client';
import { prisma } from '../src/config/prisma.js';
import { env } from '../src/config/env.js';

export const TEST_PASSWORD = 'TestPass123!';
const passwordHashPromise = bcrypt.hash(TEST_PASSWORD, 4);

export function assertTestDatabase(): void {
  if (env.NODE_ENV !== 'test' || !env.DATABASE_URL.includes('folio_test')) {
    throw new Error('Dangerous test database configuration: expected NODE_ENV=test and folio_test.');
  }
}

/** Truncates all domain tables in the dedicated test database only. */
export async function resetDatabase(): Promise<void> {
  assertTestDatabase();
  await prisma.$executeRawUnsafe('TRUNCATE TABLE "User", "Skill" CASCADE');
}

export async function createSkill(name: string, slug = name.toLowerCase().replace(/\s+/g, '-')) {
  return prisma.skill.create({ data: { name, slug } });
}

interface CreateUserOptions {
  role: Role;
  email: string;
  name: string;
  headline?: string;
  bio?: string;
  location?: string;
  companyName?: string;
  title?: string;
  hourlyRateCents?: number;
  experienceYears?: number;
  skillIds?: string[];
}

export async function createUser(options: CreateUserOptions) {
  const passwordHash = await passwordHashPromise;
  return prisma.user.create({
    data: {
      email: options.email,
      name: options.name,
      role: options.role,
      passwordHash,
      headline: options.headline ?? null,
      bio: options.bio ?? null,
      location: options.location ?? null,
      ...(options.role === 'CLIENT'
        ? {
            clientProfile: {
              create: {
                companyName: options.companyName ?? null,
              },
            },
          }
        : options.role === 'FREELANCER'
          ? {
              freelancerProfile: {
                create: {
                  title: options.title ?? null,
                  hourlyRateCents: options.hourlyRateCents ?? null,
                  experienceYears: options.experienceYears ?? null,
                  skills: {
                    create: (options.skillIds ?? []).map((skillId) => ({ skillId })),
                  },
                },
              },
            }
          : {}),
    },
  });
}

interface CreateProjectOptions {
  clientId: string;
  title: string;
  description?: string;
  category?: string;
  budgetMinCents?: number;
  budgetMaxCents?: number;
  skillIds?: string[];
  status?: ProjectStatus;
  assignedFreelancerId?: string | null;
  deadline?: Date | null;
}

export async function createProject(options: CreateProjectOptions) {
  return prisma.project.create({
    data: {
      clientId: options.clientId,
      title: options.title,
      description:
        options.description ??
        'This is a detailed test project description that comfortably exceeds the minimum length while describing the work, the expected deliverables, and the collaboration style.',
      category: options.category ?? 'Web Development',
      budgetMinCents: options.budgetMinCents ?? 100_000,
      budgetMaxCents: options.budgetMaxCents ?? 200_000,
      status: options.status ?? 'OPEN',
      assignedFreelancerId: options.assignedFreelancerId ?? null,
      deadline:
        options.deadline === undefined
          ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
          : options.deadline,
      skills: {
        create: (options.skillIds ?? []).map((skillId) => ({ skillId })),
      },
    },
  });
}

export async function createProposal(input: {
  projectId: string;
  freelancerId: string;
  bidAmountCents?: number;
  estimatedDays?: number;
}) {
  return prisma.proposal.create({
    data: {
      projectId: input.projectId,
      freelancerId: input.freelancerId,
      bidAmountCents: input.bidAmountCents ?? 150_000,
      estimatedDays: input.estimatedDays ?? 21,
      coverLetter:
        'I am genuinely interested in this project and have the relevant experience to deliver it well. I would begin by clarifying the highest-risk requirements, then work in small reviewable steps with clear communication throughout.',
    },
  });
}

export { prisma };
