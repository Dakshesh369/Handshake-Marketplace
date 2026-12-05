import type { Request, Response } from 'express';
import { paramsOf, queryOf } from '../middleware/validate.js';
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notification.service.js';
import type { notificationListQuerySchema } from '../validators/ai.schemas.js';
import type { z } from 'zod';

export async function listNotificationsHandler(req: Request, res: Response): Promise<void> {
  const query = queryOf<z.infer<typeof notificationListQuerySchema>>(req);
  const result = await listNotifications(req.user!.id, query.limit);
  res.status(200).json(result);
}

export async function markNotificationReadHandler(req: Request, res: Response): Promise<void> {
  const { notificationId } = paramsOf<{ notificationId: string }>(req);
  await markNotificationRead(req.user!.id, notificationId);
  res.status(204).send();
}

export async function markAllNotificationsReadHandler(req: Request, res: Response): Promise<void> {
  await markAllNotificationsRead(req.user!.id);
  res.status(204).send();
}
