import { Router } from 'express';
import {
  createPaymentOrderHandler,
  getPaymentHandler,
  getProjectPaymentHandler,
  razorpayWebhookHandler,
  verifyPaymentHandler,
} from '../controllers/payment.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  createPaymentOrderSchema,
  paymentIdParamsSchema,
  paymentProjectIdParamsSchema,
  verifyPaymentSchema,
} from '../validators/payment.schemas.js';

export const paymentRouter = Router();

paymentRouter.post('/webhook', asyncHandler(razorpayWebhookHandler));

paymentRouter.use(requireAuth);

paymentRouter.post(
  '/create-order',
  requireRole('CLIENT'),
  validate({ body: createPaymentOrderSchema }),
  asyncHandler(createPaymentOrderHandler),
);

paymentRouter.post(
  '/verify',
  requireRole('CLIENT'),
  validate({ body: verifyPaymentSchema }),
  asyncHandler(verifyPaymentHandler),
);

paymentRouter.get(
  '/project/:projectId',
  validate({ params: paymentProjectIdParamsSchema }),
  asyncHandler(getProjectPaymentHandler),
);

paymentRouter.get(
  '/:paymentId',
  validate({ params: paymentIdParamsSchema }),
  asyncHandler(getPaymentHandler),
);
