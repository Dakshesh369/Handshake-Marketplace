import { z } from 'zod';
import { PROJECT_CATEGORIES, uuidSchema } from './common.schemas.js';

export const conversationIdParamsSchema = z.object({ conversationId: uuidSchema });

export const createConversationSchema = z.object({
  title: z.string().trim().min(1).max(100).optional(),
});

export const sendMessageSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, 'Write a message.')
    .max(4000, 'Messages must be 4,000 characters or fewer.'),
});

export const profileDraftSchema = z.object({
  highlights: z.string().trim().max(1000).optional(),
});

export const projectBriefDraftSchema = z.object({
  notes: z
    .string()
    .trim()
    .min(10, 'Add a few notes about the project first.')
    .max(3000, 'Notes must be 3,000 characters or fewer.'),
  title: z.string().trim().max(140).optional(),
  category: z.enum(PROJECT_CATEGORIES).optional(),
  skills: z.array(z.string().trim().min(1).max(60)).max(10).optional(),
});

export const proposalDraftSchema = z.object({
  projectId: uuidSchema,
  highlights: z.string().trim().max(800).optional(),
});

export const notificationIdParamsSchema = z.object({ notificationId: uuidSchema });
export const notificationListQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export type CreateConversationInput = z.infer<typeof createConversationSchema>;
export type SendMessageInput = z.infer<typeof sendMessageSchema>;
export type ProfileDraftInput = z.infer<typeof profileDraftSchema>;
export type ProjectBriefDraftInput = z.infer<typeof projectBriefDraftSchema>;
export type ProposalDraftInput = z.infer<typeof proposalDraftSchema>;
