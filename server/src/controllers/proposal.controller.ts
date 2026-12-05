import type { Request, Response } from 'express';
import { paramsOf } from '../middleware/validate.js';
import {
  acceptProposal,
  rejectProposal,
  withdrawProposal,
} from '../services/proposal.service.js';

export async function withdrawProposalHandler(req: Request, res: Response): Promise<void> {
  const { proposalId } = paramsOf<{ proposalId: string }>(req);
  const proposal = await withdrawProposal(req.user!.id, proposalId);
  res.status(200).json({ proposal });
}

export async function acceptProposalHandler(req: Request, res: Response): Promise<void> {
  const { proposalId } = paramsOf<{ proposalId: string }>(req);
  const proposal = await acceptProposal(req.user!, proposalId);
  res.status(200).json({ proposal });
}

export async function rejectProposalHandler(req: Request, res: Response): Promise<void> {
  const { proposalId } = paramsOf<{ proposalId: string }>(req);
  const proposal = await rejectProposal(req.user!, proposalId);
  res.status(200).json({ proposal });
}
