import { Router } from 'express';
import {
  acceptProposalHandler,
  rejectProposalHandler,
  withdrawProposalHandler,
} from '../controllers/proposal.controller.js';
import { requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { proposalIdParamsSchema } from '../validators/project.schemas.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const proposalRouter = Router();

proposalRouter.patch(
  '/:proposalId/withdraw',
  requireRole('FREELANCER'),
  validate({ params: proposalIdParamsSchema }),
  asyncHandler(withdrawProposalHandler),
);

proposalRouter.patch(
  '/:proposalId/accept',
  requireRole('CLIENT'),
  validate({ params: proposalIdParamsSchema }),
  asyncHandler(acceptProposalHandler),
);

proposalRouter.patch(
  '/:proposalId/reject',
  requireRole('CLIENT'),
  validate({ params: proposalIdParamsSchema }),
  asyncHandler(rejectProposalHandler),
);
