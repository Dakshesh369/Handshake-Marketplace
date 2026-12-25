import { Router } from 'express';
import {
  getConversationMessagesHandler,
  getOrCreateProposalConversationHandler,
  listChatConversationsHandler,
  markConversationReadHandler,
  sendChatMessageHandler,
} from '../controllers/chat.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  conversationParamsSchema,
  proposalChatParamsSchema,
  sendChatMessageSchema,
} from '../validators/chat.schemas.js';

export const chatRouter = Router();

chatRouter.use(requireAuth);

chatRouter.get('/conversations', asyncHandler(listChatConversationsHandler));

chatRouter.post(
  '/proposals/:proposalId/conversation',
  validate({ params: proposalChatParamsSchema }),
  asyncHandler(getOrCreateProposalConversationHandler),
);

chatRouter.get(
  '/conversations/:conversationId/messages',
  validate({ params: conversationParamsSchema }),
  asyncHandler(getConversationMessagesHandler),
);

chatRouter.post(
  '/conversations/:conversationId/messages',
  validate({ params: conversationParamsSchema, body: sendChatMessageSchema }),
  asyncHandler(sendChatMessageHandler),
);

chatRouter.post(
  '/conversations/:conversationId/read',
  validate({ params: conversationParamsSchema }),
  asyncHandler(markConversationReadHandler),
);
