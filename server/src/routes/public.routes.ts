import { Router } from 'express';
import {
  clientProfileHandler,
  freelancerProfileHandler,
  healthHandler,
  skillsHandler,
  statsHandler,
} from '../controllers/public.controller.js';
import { validate } from '../middleware/validate.js';
import { userIdParamsSchema } from '../validators/user.schemas.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const publicRouter = Router();

publicRouter.get('/health', asyncHandler(healthHandler));
publicRouter.get('/stats', asyncHandler(statsHandler));
publicRouter.get('/skills', asyncHandler(skillsHandler));
publicRouter.get(
  '/freelancers/:userId',
  validate({ params: userIdParamsSchema }),
  asyncHandler(freelancerProfileHandler),
);
publicRouter.get(
  '/clients/:userId',
  validate({ params: userIdParamsSchema }),
  asyncHandler(clientProfileHandler),
);
