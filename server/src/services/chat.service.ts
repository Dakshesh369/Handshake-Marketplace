import { Prisma, ProposalStatus } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { conflict, forbidden, notFound } from '../utils/errors.js';
import { publishChatEvent } from './notification.events.js';
import { notify } from './notification.service.js';

const conversationInclude = {
  proposal: {
    select: {
      id: true,
      status: true,
      bidAmountCents: true,
      estimatedDays: true,
      freelancerId: true,
      freelancer: {
        select: {
          id: true,
          name: true,
          role: true,
          avatarUrl: true,
          headline: true,
        },
      },
      project: {
        select: {
          id: true,
          title: true,
          status: true,
          currency: true,
          clientId: true,
          client: {
            select: {
              id: true,
              name: true,
              role: true,
              avatarUrl: true,
              headline: true,
            },
          },
        },
      },
    },
  },
} satisfies Prisma.ProjectConversationInclude;

type ConversationWithContext = Prisma.ProjectConversationGetPayload<{
  include: typeof conversationInclude;
}>;

const messageSelect = {
  id: true,
  conversationId: true,
  senderId: true,
  text: true,
  sentAt: true,
  readAt: true,
} satisfies Prisma.ChatMessageSelect;

function canSendInProposal(status: ProposalStatus): boolean {
  return status === ProposalStatus.PENDING || status === ProposalStatus.ACCEPTED;
}

function assertParticipant(userId: string, clientId: string, freelancerId: string): void {
  if (userId !== clientId && userId !== freelancerId) {
    throw forbidden('You do not have access to this conversation.');
  }
}

function serializeConversationSummary(
  conversation: ConversationWithContext,
  userId: string,
  unreadCount: number,
  lastMessage: {
    id: string;
    text: string;
    senderId: string;
    sentAt: Date;
    readAt: Date | null;
  } | null,
) {
  const { proposal } = conversation;
  const { project } = proposal;
  const isClient = userId === project.clientId;
  const otherParty = isClient ? proposal.freelancer : project.client;

  return {
    id: conversation.id,
    proposalId: conversation.proposalId,
    createdAt: conversation.createdAt,
    updatedAt: conversation.updatedAt,
    canSend: canSendInProposal(proposal.status),
    proposal: {
      id: proposal.id,
      status: proposal.status,
      bidAmountCents: proposal.bidAmountCents,
      estimatedDays: proposal.estimatedDays,
    },
    project: {
      id: project.id,
      title: project.title,
      status: project.status,
      currency: project.currency,
    },
    otherParty,
    unreadCount,
    lastMessage,
  };
}

async function findAuthorizedConversation(userId: string, conversationId: string) {
  const conversation = await prisma.projectConversation.findUnique({
    where: { id: conversationId },
    include: conversationInclude,
  });
  if (!conversation) throw notFound('Conversation not found.');
  assertParticipant(
    userId,
    conversation.proposal.project.clientId,
    conversation.proposal.freelancerId,
  );
  return conversation;
}

export async function listChatConversations(userId: string) {
  const conversations = await prisma.projectConversation.findMany({
    where: {
      proposal: {
        OR: [{ freelancerId: userId }, { project: { clientId: userId } }],
      },
    },
    orderBy: { updatedAt: 'desc' },
    include: {
      ...conversationInclude,
      messages: {
        orderBy: { sentAt: 'desc' },
        take: 1,
        select: messageSelect,
      },
    },
  });

  const conversationIds = conversations.map((c) => c.id);
  const unreadRows =
    conversationIds.length > 0
      ? await prisma.chatMessage.groupBy({
          by: ['conversationId'],
          where: {
            conversationId: { in: conversationIds },
            senderId: { not: userId },
            readAt: null,
          },
          _count: { _all: true },
        })
      : [];

  const unreadMap = new Map(unreadRows.map((row) => [row.conversationId, row._count._all]));
  let totalUnreadCount = 0;

  const serialized = conversations.map((conversation) => {
    const unreadCount = unreadMap.get(conversation.id) ?? 0;
    totalUnreadCount += unreadCount;
    const latest = conversation.messages[0] ?? null;
    return serializeConversationSummary(
      conversation,
      userId,
      unreadCount,
      latest
        ? {
            id: latest.id,
            text: latest.text,
            senderId: latest.senderId,
            sentAt: latest.sentAt,
            readAt: latest.readAt,
          }
        : null,
    );
  });

  return { conversations: serialized, totalUnreadCount };
}

export async function getOrCreateProposalConversation(userId: string, proposalId: string) {
  const proposal = await prisma.proposal.findUnique({
    where: { id: proposalId },
    select: {
      id: true,
      status: true,
      freelancerId: true,
      project: { select: { clientId: true } },
    },
  });
  if (!proposal) throw notFound('Proposal not found.');
  assertParticipant(userId, proposal.project.clientId, proposal.freelancerId);

  let conversation = await prisma.projectConversation.findUnique({
    where: { proposalId },
    include: conversationInclude,
  });

  if (!conversation) {
    if (!canSendInProposal(proposal.status)) {
      throw conflict('Messaging is closed because this proposal was rejected or withdrawn.');
    }
    try {
      conversation = await prisma.projectConversation.create({
        data: { proposalId },
        include: conversationInclude,
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        conversation = await prisma.projectConversation.findUnique({
          where: { proposalId },
          include: conversationInclude,
        });
      } else {
        throw error;
      }
    }
  }

  if (!conversation) throw notFound('Conversation not found.');

  const unreadCount = await prisma.chatMessage.count({
    where: {
      conversationId: conversation.id,
      senderId: { not: userId },
      readAt: null,
    },
  });

  return serializeConversationSummary(conversation, userId, unreadCount, null);
}

export async function getConversationMessages(userId: string, conversationId: string) {
  const conversation = await findAuthorizedConversation(userId, conversationId);
  const messages = await prisma.chatMessage.findMany({
    where: { conversationId },
    orderBy: { sentAt: 'asc' },
    select: messageSelect,
  });

  const unreadCount = messages.filter(
    (message) => message.senderId !== userId && message.readAt === null,
  ).length;
  const latest = messages[messages.length - 1] ?? null;

  return {
    conversation: serializeConversationSummary(conversation, userId, unreadCount, latest),
    messages,
  };
}

export async function sendChatMessage(
  userId: string,
  conversationId: string,
  text: string,
) {
  const conversation = await findAuthorizedConversation(userId, conversationId);
  const { proposal } = conversation;
  if (!canSendInProposal(proposal.status)) {
    throw conflict('Messaging is closed because this proposal was rejected or withdrawn.');
  }

  const isClient = userId === proposal.project.clientId;
  const recipientId = isClient ? proposal.freelancerId : proposal.project.clientId;
  const senderName = isClient ? proposal.project.client.name : proposal.freelancer.name;

  const message = await prisma.$transaction(async (tx) => {
    const created = await tx.chatMessage.create({
      data: {
        conversationId,
        senderId: userId,
        text,
      },
      select: messageSelect,
    });
    await tx.projectConversation.update({
      where: { id: conversationId },
      data: { updatedAt: created.sentAt },
    });
    return created;
  });

  publishChatEvent(recipientId, {
    type: 'chat_message',
    conversationId,
    proposalId: proposal.id,
    senderId: userId,
  });

  const preview = text.length > 140 ? `${text.slice(0, 137)}...` : text;
  await notify({
    userId: recipientId,
    type: 'MESSAGE_RECEIVED',
    title: `New message from ${senderName}`,
    body: `${proposal.project.title}: ${preview}`,
    link: `/inbox/${conversationId}`,
    projectId: proposal.project.id,
  });

  return message;
}

export async function markConversationRead(userId: string, conversationId: string) {
  const conversation = await findAuthorizedConversation(userId, conversationId);
  const now = new Date();
  const result = await prisma.chatMessage.updateMany({
    where: {
      conversationId,
      senderId: { not: userId },
      readAt: null,
    },
    data: { readAt: now },
  });

  const otherUserId =
    userId === conversation.proposal.project.clientId
      ? conversation.proposal.freelancerId
      : conversation.proposal.project.clientId;

  if (result.count > 0) {
    publishChatEvent(otherUserId, {
      type: 'chat_read',
      conversationId,
      readerId: userId,
    });
  }

  return { markedCount: result.count, readAt: now };
}
