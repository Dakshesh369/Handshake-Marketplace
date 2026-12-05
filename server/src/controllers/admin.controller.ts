import type { Request, Response } from 'express';
import { bodyOf, paramsOf, queryOf } from '../middleware/validate.js';
import {
  getAdminOverview,
  listAdminProjects,
  listAdminUsers,
  setUserSuspension,
} from '../services/admin.service.js';
import type { AdminProjectsQuery, AdminUsersQuery } from '../validators/user.schemas.js';

export async function overviewHandler(_req: Request, res: Response): Promise<void> {
  const overview = await getAdminOverview();
  res.status(200).json({ overview });
}

export async function usersHandler(req: Request, res: Response): Promise<void> {
  const result = await listAdminUsers(queryOf<AdminUsersQuery>(req));
  res.status(200).json(result);
}

export async function suspensionHandler(req: Request, res: Response): Promise<void> {
  const { userId } = paramsOf<{ userId: string }>(req);
  const body = bodyOf<{ suspended: boolean }>(req);
  const user = await setUserSuspension(req.user!.id, userId, body.suspended);
  res.status(200).json({ user });
}

export async function projectsHandler(req: Request, res: Response): Promise<void> {
  const result = await listAdminProjects(queryOf<AdminProjectsQuery>(req));
  res.status(200).json(result);
}
