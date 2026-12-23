import type { NotificationType, Prisma } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { notFound } from '../utils/errors.js';
import { dispatchNotification } from './notification.events.js';

export interface NotificationInput {
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  link?: string | null;
  projectId?: string | null;
}

export async function notify(
  input: NotificationInput,
  tx?: Prisma.TransactionClient,
): Promise<void> {
  const client = tx ?? prisma;
  await client.notification.create({
    data: {
      userId: input.userId,
      type: input.type,
      title: input.title.slice(0, 140),
      body: input.body.slice(0, 500),
      link: input.link ?? null,
      projectId: input.projectId ?? null,
    },
  });
  if (!tx) dispatchNotification(input.userId, input);
}

export async function listNotifications(userId: string, limit: number) {
  const [notifications, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: limit,
      select: {
        id: true,
        type: true,
        title: true,
        body: true,
        link: true,
        projectId: true,
        readAt: true,
        createdAt: true,
      },
    }),
    prisma.notification.count({ where: { userId, readAt: null } }),
  ]);

  return {
    notifications: notifications.map((notification) => ({
      ...notification,
      read: notification.readAt !== null,
    })),
    unreadCount,
  };
}

export async function markNotificationRead(userId: string, notificationId: string): Promise<void> {
  const result = await prisma.notification.updateMany({
    where: { id: notificationId, userId },
    data: { readAt: new Date() },
  });
  if (result.count === 0) throw notFound('Notification not found.');
}

export async function markAllNotificationsRead(userId: string): Promise<void> {
  await prisma.notification.updateMany({
    where: { userId, readAt: null },
    data: { readAt: new Date() },
  });
}
