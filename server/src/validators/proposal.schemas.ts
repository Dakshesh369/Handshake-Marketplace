import { z } from 'zod';

export const createProposalSchema = z.object({
  coverLetter: z
    .string()
    .trim()
    .min(80, 'Write at least 80 characters so the client can evaluate your fit.')
    .max(5000, 'Cover letter must be 5,000 characters or fewer.'),
  bidAmountCents: z.coerce
    .number()
    .int()
    .min(100, 'Bid must be at least $1.')
    .max(100_000_000, 'Bid is too large.'),
  estimatedDays: z.coerce
    .number()
    .int()
    .min(1, 'Estimate at least one day.')
    .max(365, 'Estimate 365 days or fewer.'),
});

export type CreateProposalInput = z.infer<typeof createProposalSchema>;
