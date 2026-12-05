import type { Request, Response } from 'express';
import { bodyOf, paramsOf } from '../middleware/validate.js';
import {
  getClientProfile,
  getFreelancerProfile,
  getMyProposals,
  getMyProjects,
  getOverview,
  getSelfProfile,
  updateProfile,
} from '../services/user.service.js';
import type { UpdateProfileInput } from '../validators/user.schemas.js';

export async function getOverviewHandler(req: Request, res: Response): Promise<void> {
  const overview = await getOverview(req.user!);
  res.status(200).json({ overview });
}

export async function getProfileHandler(req: Request, res: Response): Promise<void> {
  const profile = await getSelfProfile(req.user!.id);
  res.status(200).json({ profile });
}

export async function updateProfileHandler(req: Request, res: Response): Promise<void> {
  const profile = await updateProfile(req.user!.id, bodyOf<UpdateProfileInput>(req));
  res.status(200).json({ profile });
}

export async function getMyProjectsHandler(req: Request, res: Response): Promise<void> {
  const projects = await getMyProjects(req.user!);
  res.status(200).json({ projects });
}

export async function getMyProposalsHandler(req: Request, res: Response): Promise<void> {
  const proposals = await getMyProposals(req.user!);
  res.status(200).json({ proposals });
}

export async function getFreelancerProfileHandler(req: Request, res: Response): Promise<void> {
  const { userId } = paramsOf<{ userId: string }>(req);
  const profile = await getFreelancerProfile(userId);
  res.status(200).json({ profile });
}

export async function getClientProfileHandler(req: Request, res: Response): Promise<void> {
  const { userId } = paramsOf<{ userId: string }>(req);
  const result = await getClientProfile(userId);
  res.status(200).json(result);
}
