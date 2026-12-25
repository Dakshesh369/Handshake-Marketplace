import type { Request, Response } from 'express';
import { bodyOf, paramsOf } from '../middleware/validate.js';
import {
  getConversationMessages,
  getOrCreateProposalConversation,
  listChatConversations,
  markConversationRead,
  sendChatMessage,
} from '../services/chat.service.js';
import type { SendChatMessageInput } from '../validators/chat.schemas.js';

export async function listChatConversationsHandler(req: Request, res: Response): Promise<void> {
  const result = await listChatConversations(req.user!.id);
  res.status(200).json(result);
}

export async function getOrCreateProposalConversationHandler(
  req: Request,
  res: Response,
): Promise<void> {
  const { proposalId } = paramsOf<{ proposalId: string }>(req);
  const conversation = await getOrCreateProposalConversation(req.user!.id, proposalId);
  res.status(200).json({ conversation });
}

export async function getConversationMessagesHandler(req: Request, res: Response): Promise<void> {
  const { conversationId } = paramsOf<{ conversationId: string }>(req);
  const result = await getConversationMessages(req.user!.id, conversationId);
  res.status(200).json(result);
}

export async function sendChatMessageHandler(req: Request, res: Response): Promise<void> {
  const { conversationId } = paramsOf<{ conversationId: string }>(req);
  const { text } = bodyOf<SendChatMessageInput>(req);
  const message = await sendChatMessage(req.user!.id, conversationId, text);
  res.status(201).json({ message });
}

export async function markConversationReadHandler(req: Request, res: Response): Promise<void> {
  const { conversationId } = paramsOf<{ conversationId: string }>(req);
  const result = await markConversationRead(req.user!.id, conversationId);
  res.status(200).json(result);
}
