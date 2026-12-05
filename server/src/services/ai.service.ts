import type { User } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { env } from '../config/env.js';
import { notFound } from '../utils/errors.js';
import { assistantReply } from '../ai/orchestrator.js';
import type { CreateConversationInput, SendMessageInput } from '../validators/ai.schemas.js';

function titleFromMessage(message: string): string {
  const singleLine = message.replace(/\s+/g, ' ').trim();
  return singleLine.length > 60 ? `${singleLine.slice(0, 57)}…` : singleLine;
}

export function getAiStatus() {
  return {
    mode: env.aiProviderConfigured ? ('provider' as const) : ('local' as const),
    providerConfigured: env.aiProviderConfigured,
    model: env.aiProviderConfigured ? env.AI_MODEL : 'local-deterministic',
  };
}

export async function listConversations(userId: string) {
  const conversations = await prisma.conversation.findMany({
    where: { userId },
    orderBy: { updatedAt: 'desc' },
    take: 50,
    select: {
      id: true,
      title: true,
      createdAt: true,
      updatedAt: true,
      _count: { select: { messages: true } },
      messages: {
        orderBy: { createdAt: 'desc' },
        take: 1,
        select: { role: true, content: true, createdAt: true },
      },
    },
  });

  return {
    conversations: conversations.map((conversation) => ({
      id: conversation.id,
      title: conversation.title,
      createdAt: conversation.createdAt,
      updatedAt: conversation.updatedAt,
      messageCount: conversation._count.messages,
      preview: conversation.messages[0]
        ? {
            role: conversation.messages[0].role,
            content: conversation.messages[0].content.replace(/\s+/g, ' ').slice(0, 120),
            createdAt: conversation.messages[0].createdAt,
          }
        : null,
    })),
  };
}

export async function createConversation(userId: string, input: CreateConversationInput) {
  const conversation = await prisma.conversation.create({
    data: {
      userId,
      title: input.title?.slice(0, 100) || 'New conversation',
    },
    select: { id: true, title: true, createdAt: true, updatedAt: true },
  });
  return { conversation };
}

async function requireConversation(userId: string, conversationId: string) {
  const conversation = await prisma.conversation.findFirst({
    where: { id: conversationId, userId },
    select: { id: true, title: true, createdAt: true, updatedAt: true },
  });
  if (!conversation) {
    // Deliberately 404 (not 403) so other users cannot confirm existence.
    throw notFound('Conversation not found.');
  }
  return conversation;
}

export async function getConversation(userId: string, conversationId: string) {
  const conversation = await requireConversation(userId, conversationId);
  const messages = await prisma.message.findMany({
    where: { conversationId },
    orderBy: { createdAt: 'asc' },
    select: { id: true, role: true, content: true, mode: true, createdAt: true },
  });
  return { conversation: { ...conversation, messages } };
}

export async function deleteConversation(userId: string, conversationId: string) {
  await requireConversation(userId, conversationId);
  await prisma.conversation.delete({ where: { id: conversationId } });
}

export async function sendMessage(
  user: Pick<User, 'id' | 'name' | 'role'>,
  conversationId: string,
  input: SendMessageInput,
) {
  const conversation = await requireConversation(user.id, conversationId);

  const previous = await prisma.message.findMany({
    where: { conversationId },
    orderBy: { createdAt: 'desc' },
    take: 16,
    select: { role: true, content: true },
  });

  const userMessage = await prisma.message.create({
    data: {
      conversationId,
      role: 'USER',
      content: input.content,
    },
    select: { id: true, role: true, content: true, createdAt: true },
  });

  const reply = await assistantReply(
    { id: user.id, name: user.name, role: user.role },
    previous.reverse(),
    input.content,
  );

  const assistantMessage = await prisma.message.create({
    data: {
      conversationId,
      role: 'ASSISTANT',
      content: reply.content,
      mode: reply.mode,
    },
    select: { id: true, role: true, content: true, mode: true, createdAt: true },
  });

  const nextTitle =
    conversation.title === 'New conversation' ? titleFromMessage(input.content) : conversation.title;

  const updated = await prisma.conversation.update({
    where: { id: conversationId },
    data: { title: nextTitle, updatedAt: new Date() },
    select: { id: true, title: true, updatedAt: true },
  });

  return {
    userMessage,
    assistantMessage,
    mode: reply.mode.toLowerCase(),
    conversation: updated,
  };
}
