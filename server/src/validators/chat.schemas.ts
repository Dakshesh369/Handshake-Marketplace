import { z } from 'zod';

export const proposalChatParamsSchema = z.object({
  proposalId: z.string().uuid('Invalid proposal id.'),
});

export const conversationParamsSchema = z.object({
  conversationId: z.string().uuid('Invalid conversation id.'),
});

export const sendChatMessageSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, 'Message cannot be empty.')
    .max(4000, 'Message is too long (max 4000 characters).'),
});

export type SendChatMessageInput = z.infer<typeof sendChatMessageSchema>;
