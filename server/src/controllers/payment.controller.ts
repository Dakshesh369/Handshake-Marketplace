import type { Request, Response } from 'express';
import { bodyOf, paramsOf } from '../middleware/validate.js';
import { badRequest } from '../utils/errors.js';
import {
  createPaymentOrder,
  getPayment,
  getProjectPayment,
  processRazorpayWebhook,
  verifyPayment,
} from '../services/payment.service.js';
import type {
  CreatePaymentOrderInput,
  VerifyPaymentInput,
} from '../validators/payment.schemas.js';

export async function createPaymentOrderHandler(req: Request, res: Response): Promise<void> {
  const { projectId } = bodyOf<CreatePaymentOrderInput>(req);
  const order = await createPaymentOrder(req.user!, projectId);
  res.status(201).json(order);
}

export async function verifyPaymentHandler(req: Request, res: Response): Promise<void> {
  const payment = await verifyPayment(req.user!, bodyOf<VerifyPaymentInput>(req));
  res.status(200).json({ payment });
}

export async function getPaymentHandler(req: Request, res: Response): Promise<void> {
  const { paymentId } = paramsOf<{ paymentId: string }>(req);
  const payment = await getPayment(req.user!, paymentId);
  res.status(200).json({ payment });
}

export async function getProjectPaymentHandler(req: Request, res: Response): Promise<void> {
  const { projectId } = paramsOf<{ projectId: string }>(req);
  const payment = await getProjectPayment(req.user!, projectId);
  res.status(200).json({ payment });
}

export async function razorpayWebhookHandler(req: Request, res: Response): Promise<void> {
  if (!req.rawBody) {
    throw badRequest('A raw webhook body is required.');
  }
  await processRazorpayWebhook(req.rawBody, req.get('x-razorpay-signature'));
  res.status(200).json({ received: true });
}
