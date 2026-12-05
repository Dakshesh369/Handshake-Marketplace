import { Router } from 'express';
import {
  listNotificationsHandler,
  markAllNotificationsReadHandler,
  markNotificationReadHandler,
} from '../controllers/notification.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  notificationIdParamsSchema,
  notificationListQuerySchema,
} from '../validators/ai.schemas.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const notificationRouter = Router();

notificationRouter.use(requireAuth);

notificationRouter.get(
  '/',
  validate({ query: notificationListQuerySchema }),
  asyncHandler(listNotificationsHandler),
);

notificationRouter.patch(
  '/:notificationId/read',
  validate({ params: notificationIdParamsSchema }),
  asyncHandler(markNotificationReadHandler),
);

notificationRouter.post('/read-all', asyncHandler(markAllNotificationsReadHandler));
