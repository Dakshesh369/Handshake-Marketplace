import { Router } from 'express';
import {
  overviewHandler,
  projectsHandler,
  suspensionHandler,
  usersHandler,
} from '../controllers/admin.controller.js';
import { requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  adminProjectsQuerySchema,
  adminUsersQuerySchema,
  suspensionSchema,
  userIdParamsSchema,
} from '../validators/user.schemas.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const adminRouter = Router();

adminRouter.use(requireRole('ADMIN'));

adminRouter.get('/overview', asyncHandler(overviewHandler));
adminRouter.get('/users', validate({ query: adminUsersQuerySchema }), asyncHandler(usersHandler));
adminRouter.patch(
  '/users/:userId/suspension',
  validate({ params: userIdParamsSchema, body: suspensionSchema }),
  asyncHandler(suspensionHandler),
);
adminRouter.get(
  '/projects',
  validate({ query: adminProjectsQuerySchema }),
  asyncHandler(projectsHandler),
);
