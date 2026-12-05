import { Router } from 'express';
import {
  getMyProposalsHandler,
  getMyProjectsHandler,
  getOverviewHandler,
  getProfileHandler,
  updateProfileHandler,
} from '../controllers/user.controller.js';
import { listNotificationsHandler } from '../controllers/notification.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { updateProfileSchema } from '../validators/user.schemas.js';
import { notificationListQuerySchema } from '../validators/ai.schemas.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const userRouter = Router();

userRouter.use(requireAuth);

userRouter.get('/overview', asyncHandler(getOverviewHandler));
userRouter.get('/profile', asyncHandler(getProfileHandler));
userRouter.put(
  '/profile',
  validate({ body: updateProfileSchema }),
  asyncHandler(updateProfileHandler),
);
userRouter.get('/projects', requireRole('CLIENT', 'ADMIN'), asyncHandler(getMyProjectsHandler));
userRouter.get(
  '/proposals',
  requireRole('FREELANCER', 'ADMIN'),
  asyncHandler(getMyProposalsHandler),
);
userRouter.get(
  '/notifications',
  validate({ query: notificationListQuerySchema }),
  asyncHandler(listNotificationsHandler),
);
