import type { User } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import type { CreateProposalInput } from '../validators/proposal.schemas.js';
import { conflict, forbidden, notFound } from '../utils/errors.js';
import { proposalInclude, serializeProposal } from '../utils/dto.js';
import { dispatchNotification } from './notification.events.js';

async function fetchProposal(proposalId: string) {
  const proposal = await prisma.proposal.findUnique({
    where: { id: proposalId },
    include: proposalInclude,
  });
  if (!proposal) throw notFound('Proposal not found.');
  return proposal;
}

export async function submitProposal(
  user: Pick<User, 'id' | 'name' | 'role'>,
  projectId: string,
  input: CreateProposalInput,
) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { id: true, title: true, clientId: true, status: true },
  });
  if (!project) throw notFound('Project not found.');
  if (project.status !== 'OPEN') {
    throw conflict('This project is no longer accepting proposals.');
  }
  if (project.clientId === user.id) {
    throw forbidden('You cannot submit a proposal to your own project.');
  }

  const existing = await prisma.proposal.findUnique({
    where: {
      projectId_freelancerId: { projectId, freelancerId: user.id },
    },
    select: { id: true },
  });
  if (existing) {
    throw conflict('You have already submitted a proposal to this project.');
  }

  const created = await prisma.proposal.create({
    data: {
      projectId,
      freelancerId: user.id,
      coverLetter: input.coverLetter,
      bidAmountCents: input.bidAmountCents,
      estimatedDays: input.estimatedDays,
      status: 'PENDING',
    },
    select: { id: true },
  });

  await prisma.notification.create({
    data: {
      userId: project.clientId,
      type: 'PROPOSAL_RECEIVED',
      title: 'New proposal on your project',
      body: `${user.name} submitted a proposal for “${project.title}”.`,
      link: `/projects/${project.id}`,
      projectId: project.id,
    },
  });
  dispatchNotification(project.clientId, {
    title: 'New proposal on your project',
    body: `${user.name} submitted a proposal for “${project.title}”.`,
    link: `/projects/${project.id}`,
  });

  return serializeProposal(await fetchProposal(created.id));
}

export async function listProjectProposals(
  user: Pick<User, 'id' | 'role'>,
  projectId: string,
) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { id: true, clientId: true },
  });
  if (!project) throw notFound('Project not found.');
  if (user.role !== 'ADMIN' && project.clientId !== user.id) {
    throw forbidden('Only the project owner can review its proposals.');
  }

  const proposals = await prisma.proposal.findMany({
    where: { projectId },
    include: proposalInclude,
    orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
  });

  return proposals.map(serializeProposal);
}

export async function withdrawProposal(userId: string, proposalId: string) {
  const proposal = await prisma.proposal.findUnique({
    where: { id: proposalId },
    select: { id: true, freelancerId: true, status: true },
  });
  if (!proposal || proposal.freelancerId !== userId) {
    throw notFound('Proposal not found.');
  }
  if (proposal.status !== 'PENDING') {
    throw conflict('Only pending proposals can be withdrawn.');
  }

  await prisma.proposal.update({
    where: { id: proposalId },
    data: { status: 'WITHDRAWN' },
  });
  return serializeProposal(await fetchProposal(proposalId));
}

export async function acceptProposal(user: Pick<User, 'id' | 'role'>, proposalId: string) {
  const proposal = await prisma.proposal.findUnique({
    where: { id: proposalId },
    include: {
      project: { select: { id: true, title: true, clientId: true, status: true } },
    },
  });
  if (!proposal) throw notFound('Proposal not found.');
  if (proposal.project.clientId !== user.id) {
    throw forbidden('Only the project owner can accept proposals.');
  }
  if (proposal.project.status !== 'OPEN') {
    throw conflict('This project is no longer open for a new freelancer.');
  }
  if (proposal.status !== 'PENDING') {
    throw conflict('Only a pending proposal can be accepted.');
  }

  const notificationRecipients = await prisma.$transaction(async (tx) => {
    const accepted = await tx.proposal.updateMany({
      where: { id: proposalId, status: 'PENDING' },
      data: { status: 'ACCEPTED' },
    });
    if (accepted.count !== 1) {
      throw conflict('This proposal has already been handled.');
    }

    const projectUpdated = await tx.project.updateMany({
      where: { id: proposal.project.id, status: 'OPEN' },
      data: { status: 'IN_PROGRESS', assignedFreelancerId: proposal.freelancerId },
    });
    if (projectUpdated.count !== 1) {
      throw conflict('This project is no longer open for a new freelancer.');
    }

    const otherPending = await tx.proposal.findMany({
      where: {
        projectId: proposal.project.id,
        id: { not: proposalId },
        status: 'PENDING',
      },
      select: { id: true, freelancerId: true },
    });

    if (otherPending.length > 0) {
      await tx.proposal.updateMany({
        where: { id: { in: otherPending.map((item) => item.id) } },
        data: { status: 'REJECTED' },
      });
    }

    const notifications = [
      {
        userId: proposal.freelancerId,
        type: 'PROPOSAL_ACCEPTED' as const,
        title: 'Your proposal was accepted',
        body: `Your proposal for “${proposal.project.title}” was accepted. The project is now in progress.`,
        link: `/projects/${proposal.project.id}`,
        projectId: proposal.project.id,
      },
      ...otherPending.map((other) => ({
        userId: other.freelancerId,
        type: 'PROPOSAL_REJECTED' as const,
        title: 'Proposal update',
        body: `Another proposal was selected for “${proposal.project.title}”.`,
        link: `/projects/${proposal.project.id}`,
        projectId: proposal.project.id,
      })),
    ];

    await tx.notification.createMany({
      data: notifications,
    });
    return notifications;
  });

  for (const notification of notificationRecipients) {
    dispatchNotification(notification.userId, notification);
  }

  return serializeProposal(await fetchProposal(proposalId));
}

export async function rejectProposal(user: Pick<User, 'id' | 'role'>, proposalId: string) {
  const proposal = await prisma.proposal.findUnique({
    where: { id: proposalId },
    include: {
      project: { select: { id: true, title: true, clientId: true } },
    },
  });
  if (!proposal) throw notFound('Proposal not found.');
  if (proposal.project.clientId !== user.id) {
    throw forbidden('Only the project owner can reject proposals.');
  }
  if (proposal.status !== 'PENDING') {
    throw conflict('Only a pending proposal can be rejected.');
  }

  await prisma.proposal.update({
    where: { id: proposalId },
    data: { status: 'REJECTED' },
  });

  await prisma.notification.create({
    data: {
      userId: proposal.freelancerId,
      type: 'PROPOSAL_REJECTED',
      title: 'Proposal update',
      body: `Your proposal for “${proposal.project.title}” was not selected.`,
      link: `/projects/${proposal.project.id}`,
      projectId: proposal.project.id,
    },
  });
  dispatchNotification(proposal.freelancerId, {
    title: 'Proposal update',
    body: `Your proposal for “${proposal.project.title}” was not selected.`,
    link: `/projects/${proposal.project.id}`,
  });

  return serializeProposal(await fetchProposal(proposalId));
}
