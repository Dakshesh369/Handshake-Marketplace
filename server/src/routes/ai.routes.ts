import { Router } from 'express';
import {
  createConversationHandler,
  deleteConversationHandler,
  getConversationHandler,
  listConversationsHandler,
  profileDraftHandler,
  projectBriefDraftHandler,
  proposalDraftHandler,
  sendMessageHandler,
  statusHandler,
} from '../controllers/ai.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { aiLimiter } from '../middleware/rateLimits.js';
import { validate } from '../middleware/validate.js';
import {
  conversationIdParamsSchema,
  createConversationSchema,
  profileDraftSchema,
  projectBriefDraftSchema,
  proposalDraftSchema,
  sendMessageSchema,
} from '../validators/ai.schemas.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const aiRouter = Router();

aiRouter.use(requireAuth);

aiRouter.get('/status', statusHandler);

aiRouter.get('/conversations', asyncHandler(listConversationsHandler));
aiRouter.post(
  '/conversations',
  validate({ body: createConversationSchema }),
  asyncHandler(createConversationHandler),
);
aiRouter.get(
  '/conversations/:conversationId',
  validate({ params: conversationIdParamsSchema }),
  asyncHandler(getConversationHandler),
);
aiRouter.delete(
  '/conversations/:conversationId',
  validate({ params: conversationIdParamsSchema }),
  asyncHandler(deleteConversationHandler),
);
aiRouter.post(
  '/conversations/:conversationId/messages',
  aiLimiter,
  validate({ params: conversationIdParamsSchema, body: sendMessageSchema }),
  asyncHandler(sendMessageHandler),
);

aiRouter.post(
  '/drafts/project-brief',
  requireRole('CLIENT'),
  aiLimiter,
  validate({ body: projectBriefDraftSchema }),
  asyncHandler(projectBriefDraftHandler),
);
aiRouter.post(
  '/drafts/profile',
  requireRole('FREELANCER'),
  aiLimiter,
  validate({ body: profileDraftSchema }),
  asyncHandler(profileDraftHandler),
);
aiRouter.post(
  '/drafts/proposal',
  requireRole('FREELANCER'),
  aiLimiter,
  validate({ body: proposalDraftSchema }),
  asyncHandler(proposalDraftHandler),
);
