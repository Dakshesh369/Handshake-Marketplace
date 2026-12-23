import { z } from 'zod';
import { uuidSchema } from './common.schemas.js';

export const createPaymentOrderSchema = z.object({
  projectId: uuidSchema,
});

export const verifyPaymentSchema = z.object({
  paymentId: uuidSchema,
  razorpay_order_id: z.string().trim().min(1).max(64),
  razorpay_payment_id: z.string().trim().min(1).max(64),
  razorpay_signature: z.string().regex(/^[\da-f]{64}$/i, 'Invalid payment signature.'),
});

export const paymentIdParamsSchema = z.object({
  paymentId: uuidSchema,
});

export const paymentProjectIdParamsSchema = z.object({
  projectId: uuidSchema,
});

export type CreatePaymentOrderInput = z.infer<typeof createPaymentOrderSchema>;
export type VerifyPaymentInput = z.infer<typeof verifyPaymentSchema>;
