import { Router } from 'express';
import {
  cancelProjectHandler,
  completeProjectHandler,
  createProjectHandler,
  getProjectHandler,
  listProjectProposalsHandler,
  listProjectsHandler,
  submitProposalHandler,
  updateProjectHandler,
} from '../controllers/project.controller.js';
import { optionalAuth, requireRole } from '../middleware/auth.js';
import { proposalLimiter } from '../middleware/rateLimits.js';
import { validate } from '../middleware/validate.js';
import {
  createProjectSchema,
  projectIdParamsSchema,
  projectListQuerySchema,
  updateProjectSchema,
} from '../validators/project.schemas.js';
import { createProposalSchema } from '../validators/proposal.schemas.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const projectRouter = Router();

projectRouter.get(
  '/',
  validate({ query: projectListQuerySchema }),
  asyncHandler(listProjectsHandler),
);

projectRouter.get(
  '/:projectId',
  optionalAuth,
  validate({ params: projectIdParamsSchema }),
  asyncHandler(getProjectHandler),
);

projectRouter.post(
  '/',
  requireRole('CLIENT'),
  validate({ body: createProjectSchema }),
  asyncHandler(createProjectHandler),
);

projectRouter.patch(
  '/:projectId',
  requireRole('CLIENT'),
  validate({ params: projectIdParamsSchema, body: updateProjectSchema }),
  asyncHandler(updateProjectHandler),
);

projectRouter.post(
  '/:projectId/cancel',
  requireRole('CLIENT', 'ADMIN'),
  validate({ params: projectIdParamsSchema }),
  asyncHandler(cancelProjectHandler),
);

projectRouter.post(
  '/:projectId/complete',
  requireRole('CLIENT'),
  validate({ params: projectIdParamsSchema }),
  asyncHandler(completeProjectHandler),
);

projectRouter.get(
  '/:projectId/proposals',
  requireRole('CLIENT', 'ADMIN'),
  validate({ params: projectIdParamsSchema }),
  asyncHandler(listProjectProposalsHandler),
);

projectRouter.post(
  '/:projectId/proposals',
  requireRole('FREELANCER'),
  proposalLimiter,
  validate({ params: projectIdParamsSchema, body: createProposalSchema }),
  asyncHandler(submitProposalHandler),
);
