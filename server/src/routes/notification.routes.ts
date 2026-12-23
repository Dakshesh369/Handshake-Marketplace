import { Router } from 'express';
import {
  getPushPublicKeyHandler,
  listNotificationsHandler,
  markAllNotificationsReadHandler,
  markNotificationReadHandler,
  removePushSubscriptionHandler,
  savePushSubscriptionHandler,
  streamNotificationsHandler,
} from '../controllers/notification.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  notificationIdParamsSchema,
  notificationListQuerySchema,
} from '../validators/ai.schemas.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  pushSubscriptionSchema,
  removePushSubscriptionSchema,
} from '../validators/push.schemas.js';

export const notificationRouter = Router();

notificationRouter.use(requireAuth);

notificationRouter.get(
  '/',
  validate({ query: notificationListQuerySchema }),
  asyncHandler(listNotificationsHandler),
);

notificationRouter.get('/stream', streamNotificationsHandler);
notificationRouter.get('/push/public-key', asyncHandler(getPushPublicKeyHandler));
notificationRouter.post(
  '/push/subscriptions',
  validate({ body: pushSubscriptionSchema }),
  asyncHandler(savePushSubscriptionHandler),
);
notificationRouter.post(
  '/push/unsubscribe',
  validate({ body: removePushSubscriptionSchema }),
  asyncHandler(removePushSubscriptionHandler),
);

notificationRouter.patch(
  '/:notificationId/read',
  validate({ params: notificationIdParamsSchema }),
  asyncHandler(markNotificationReadHandler),
);

notificationRouter.post('/read-all', asyncHandler(markAllNotificationsReadHandler));
