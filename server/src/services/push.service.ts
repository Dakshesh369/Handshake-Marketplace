import webpush from 'web-push';
import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { AppError } from '../utils/errors.js';
import type { PushSubscriptionInput } from '../validators/push.schemas.js';

export interface PushNotificationPayload {
  title: string;
  body: string;
  link?: string | null;
}

function isPushConfigured(): boolean {
  return Boolean(env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY);
}

let vapidConfigured = false;

function configurePush(): void {
  if (!isPushConfigured()) {
    throw new AppError(
      503,
      'PUSH_UNAVAILABLE',
      'Phone notifications are not configured on this server.',
    );
  }
  if (vapidConfigured) return;
  webpush.setVapidDetails(
    env.VAPID_SUBJECT,
    env.VAPID_PUBLIC_KEY,
    env.VAPID_PRIVATE_KEY,
  );
  vapidConfigured = true;
}

export function getPushPublicKey(): string {
  configurePush();
  return env.VAPID_PUBLIC_KEY;
}

export async function savePushSubscription(userId: string, input: PushSubscriptionInput) {
  const existing = await prisma.pushSubscription.findUnique({
    where: { endpoint: input.endpoint },
    select: { id: true, userId: true },
  });
  if (existing && existing.userId !== userId) {
    throw new AppError(409, 'PUSH_SUBSCRIPTION_CONFLICT', 'This device subscription is already linked to another account.');
  }
  if (existing) {
    return prisma.pushSubscription.update({
      where: { id: existing.id },
      data: { p256dh: input.keys.p256dh, auth: input.keys.auth },
      select: { id: true },
    });
  }

  try {
    return await prisma.pushSubscription.create({
      data: {
        userId,
        endpoint: input.endpoint,
        p256dh: input.keys.p256dh,
        auth: input.keys.auth,
      },
      select: { id: true },
    });
  } catch (error) {
    if (
      !(error instanceof Prisma.PrismaClientKnownRequestError) ||
      error.code !== 'P2002'
    ) {
      throw error;
    }
    const raced = await prisma.pushSubscription.findUnique({
      where: { endpoint: input.endpoint },
      select: { id: true, userId: true },
    });
    if (!raced || raced.userId !== userId) {
      throw new AppError(409, 'PUSH_SUBSCRIPTION_CONFLICT', 'This device subscription is already linked to another account.');
    }
    return prisma.pushSubscription.update({
      where: { id: raced.id },
      data: { p256dh: input.keys.p256dh, auth: input.keys.auth },
      select: { id: true },
    });
  }
}

export async function removePushSubscription(userId: string, endpoint: string): Promise<void> {
  await prisma.pushSubscription.deleteMany({ where: { userId, endpoint } });
}

export async function sendPushNotification(
  userId: string,
  payload: PushNotificationPayload,
): Promise<void> {
  if (!isPushConfigured()) return;
  configurePush();

  const subscriptions = await prisma.pushSubscription.findMany({
    where: { userId },
    select: { id: true, endpoint: true, p256dh: true, auth: true },
  });
  const message = JSON.stringify({
    title: payload.title,
    body: payload.body,
    url: payload.link?.startsWith('/') && !payload.link.startsWith('//') ? payload.link : '/notifications',
  });

  await Promise.all(
    subscriptions.map(async (subscription) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: subscription.endpoint,
            keys: { p256dh: subscription.p256dh, auth: subscription.auth },
          },
          message,
        );
      } catch (error) {
        const statusCode =
          typeof error === 'object' && error !== null && 'statusCode' in error
            ? error.statusCode
            : undefined;
        if (statusCode === 404 || statusCode === 410) {
          await prisma.pushSubscription.delete({ where: { id: subscription.id } });
          return;
        }
        logger.error(
          { err: error, userId, subscriptionId: subscription.id, statusCode },
          'Could not send Web Push notification',
        );
      }
    }),
  );
}
