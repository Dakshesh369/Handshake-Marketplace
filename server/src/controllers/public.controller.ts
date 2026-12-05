import type { Request, Response } from 'express';
import { checkDatabase, getPublicStats, listSkills } from '../services/public.service.js';
import { getClientProfile, getFreelancerProfile } from '../services/user.service.js';
import { paramsOf } from '../middleware/validate.js';

export async function healthHandler(_req: Request, res: Response): Promise<void> {
  const databaseUp = await checkDatabase();
  res.status(databaseUp ? 200 : 503).json({
    status: databaseUp ? 'ok' : 'degraded',
    database: databaseUp ? 'up' : 'down',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
  });
}

export async function statsHandler(_req: Request, res: Response): Promise<void> {
  const stats = await getPublicStats();
  res.status(200).json({ stats });
}

export async function skillsHandler(_req: Request, res: Response): Promise<void> {
  const skills = await listSkills();
  res.status(200).json({ skills });
}

export async function freelancerProfileHandler(req: Request, res: Response): Promise<void> {
  const { userId } = paramsOf<{ userId: string }>(req);
  const profile = await getFreelancerProfile(userId);
  res.status(200).json({ profile });
}

export async function clientProfileHandler(req: Request, res: Response): Promise<void> {
  const { userId } = paramsOf<{ userId: string }>(req);
  const result = await getClientProfile(userId);
  res.status(200).json(result);
}
