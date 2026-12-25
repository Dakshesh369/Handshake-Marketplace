import type { Request, Response } from 'express';
import { bodyOf, paramsOf, queryOf } from '../middleware/validate.js';
import {
  getPushPublicKey,
  removePushSubscription,
  savePushSubscription,
} from '../services/push.service.js';
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notification.service.js';
import { subscribeToNotifications } from '../services/notification.events.js';
import type { notificationListQuerySchema } from '../validators/ai.schemas.js';
import type { z } from 'zod';
import type { PushSubscriptionInput } from '../validators/push.schemas.js';

export function streamNotificationsHandler(req: Request, res: Response): void {
  res.status(200).set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.flushHeaders();
  res.write('retry: 5000\n\n');
  res.write(': connected\n\n');

  const unsubscribe = subscribeToNotifications(req.user!.id, (event) => {
    if (res.destroyed || res.writableEnded) return;
    if (event.type === 'notification') {
      res.write('event: notification\ndata: {}\n\n');
    } else {
      res.write(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`);
    }
  });
  const heartbeat = setInterval(() => {
    if (!res.destroyed && !res.writableEnded) res.write(': heartbeat\n\n');
  }, 25_000);

  res.on('close', () => {
    clearInterval(heartbeat);
    unsubscribe();
  });
}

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

export async function getPushPublicKeyHandler(_req: Request, res: Response): Promise<void> {
  res.status(200).json({ publicKey: getPushPublicKey() });
}

export async function savePushSubscriptionHandler(req: Request, res: Response): Promise<void> {
  await savePushSubscription(req.user!.id, bodyOf<PushSubscriptionInput>(req));
  res.status(204).send();
}

export async function removePushSubscriptionHandler(req: Request, res: Response): Promise<void> {
  const { endpoint } = bodyOf<{ endpoint: string }>(req);
  await removePushSubscription(req.user!.id, endpoint);
  res.status(204).send();
}
