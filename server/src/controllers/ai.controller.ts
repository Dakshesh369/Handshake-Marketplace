import type { Request, Response } from 'express';
import { bodyOf, paramsOf } from '../middleware/validate.js';
import {
  createConversation,
  deleteConversation,
  getAiStatus,
  getConversation,
  listConversations,
  sendMessage,
} from '../services/ai.service.js';
import {
  generateProfileDraft,
  generateProjectBriefDraft,
  generateProposalDraft,
} from '../ai/drafts.js';
import type {
  CreateConversationInput,
  ProfileDraftInput,
  ProjectBriefDraftInput,
  ProposalDraftInput,
  SendMessageInput,
} from '../validators/ai.schemas.js';

export function statusHandler(_req: Request, res: Response): void {
  res.status(200).json(getAiStatus());
}

export async function listConversationsHandler(req: Request, res: Response): Promise<void> {
  const result = await listConversations(req.user!.id);
  res.status(200).json(result);
}

export async function createConversationHandler(req: Request, res: Response): Promise<void> {
  const result = await createConversation(
    req.user!.id,
    bodyOf<CreateConversationInput>(req),
  );
  res.status(201).json(result);
}

export async function getConversationHandler(req: Request, res: Response): Promise<void> {
  const { conversationId } = paramsOf<{ conversationId: string }>(req);
  const result = await getConversation(req.user!.id, conversationId);
  res.status(200).json(result);
}

export async function deleteConversationHandler(req: Request, res: Response): Promise<void> {
  const { conversationId } = paramsOf<{ conversationId: string }>(req);
  await deleteConversation(req.user!.id, conversationId);
  res.status(204).send();
}

export async function sendMessageHandler(req: Request, res: Response): Promise<void> {
  const { conversationId } = paramsOf<{ conversationId: string }>(req);
  const result = await sendMessage(
    req.user!,
    conversationId,
    bodyOf<SendMessageInput>(req),
  );
  res.status(201).json(result);
}

export async function profileDraftHandler(req: Request, res: Response): Promise<void> {
  const result = await generateProfileDraft(
    req.user!.id,
    bodyOf<ProfileDraftInput>(req),
  );
  res.status(200).json({ draft: result.draft, mode: result.mode });
}

export async function projectBriefDraftHandler(req: Request, res: Response): Promise<void> {
  const result = await generateProjectBriefDraft(
    req.user!.id,
    req.user!.role,
    bodyOf<ProjectBriefDraftInput>(req),
  );
  res.status(200).json({ draft: result.draft, mode: result.mode });
}

export async function proposalDraftHandler(req: Request, res: Response): Promise<void> {
  const result = await generateProposalDraft(
    req.user!.id,
    req.user!.role,
    bodyOf<ProposalDraftInput>(req),
  );
  res.status(200).json({ draft: result.draft, mode: result.mode });
}
