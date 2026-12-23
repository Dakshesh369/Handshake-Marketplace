import { logger } from '../config/logger.js';
import { sendPushNotification, type PushNotificationPayload } from './push.service.js';

type NotificationListener = () => void;

const listenersByUser = new Map<string, Set<NotificationListener>>();

export function subscribeToNotifications(
  userId: string,
  listener: NotificationListener,
): () => void {
  let listeners = listenersByUser.get(userId);
  if (!listeners) {
    listeners = new Set();
    listenersByUser.set(userId, listeners);
  }
  listeners.add(listener);

  let subscribed = true;
  return () => {
    if (!subscribed) return;
    subscribed = false;
    listeners.delete(listener);
    if (listeners.size === 0 && listenersByUser.get(userId) === listeners) {
      listenersByUser.delete(userId);
    }
  };
}

export function publishNotificationUpdate(userId: string): void {
  for (const listener of listenersByUser.get(userId) ?? []) listener();
}

export function dispatchNotification(
  userId: string,
  payload: PushNotificationPayload,
): void {
  publishNotificationUpdate(userId);
  void sendPushNotification(userId, payload).catch((error: unknown) => {
    logger.error({ err: error, userId }, 'Could not deliver phone notification');
  });
}
