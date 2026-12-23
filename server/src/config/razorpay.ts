import { createHmac, timingSafeEqual } from 'node:crypto';
import { env } from './env.js';
import { AppError } from '../utils/errors.js';

interface RazorpayOrderInput {
  amount: number;
  currency: 'INR';
  receipt: string;
  notes: Record<string, string>;
}

interface RazorpayOrder {
  id: string;
  amount: number;
  currency: 'INR';
  status: string;
}

export interface RazorpayPayment {
  id: string;
  order_id: string;
  amount: number;
  currency: string;
  status: string;
}

function razorpayCredentials() {
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) {
    throw new AppError(503, 'PAYMENT_UNAVAILABLE', 'Razorpay is not configured on this server.');
  }
  return { keyId: env.RAZORPAY_KEY_ID, keySecret: env.RAZORPAY_KEY_SECRET };
}

export function getRazorpayKeyId(): string {
  return razorpayCredentials().keyId;
}

export async function createRazorpayOrder(input: RazorpayOrderInput): Promise<RazorpayOrder> {
  const { keyId, keySecret } = razorpayCredentials();
  let response: Response;
  try {
    response = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(input),
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new AppError(502, 'PAYMENT_PROVIDER_ERROR', 'Could not reach the payment provider.');
  }

  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    throw new AppError(502, 'PAYMENT_PROVIDER_ERROR', 'The payment provider could not create an order.');
  }

  if (
    typeof payload !== 'object' ||
    payload === null ||
    !('id' in payload) ||
    typeof payload.id !== 'string' ||
    !('amount' in payload) ||
    payload.amount !== input.amount ||
    !('currency' in payload) ||
    payload.currency !== input.currency ||
    !('status' in payload) ||
    typeof payload.status !== 'string'
  ) {
    throw new AppError(502, 'PAYMENT_PROVIDER_ERROR', 'The payment provider returned an invalid order.');
  }

  return {
    id: payload.id,
    amount: payload.amount,
    currency: payload.currency,
    status: payload.status,
  };
}

export async function fetchRazorpayPayment(paymentId: string): Promise<RazorpayPayment> {
  const { keyId, keySecret } = razorpayCredentials();
  let response: Response;
  try {
    response = await fetch(
      `https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`,
      {
        headers: {
          Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(15_000),
      },
    );
  } catch {
    throw new AppError(502, 'PAYMENT_PROVIDER_ERROR', 'Could not reach the payment provider.');
  }

  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    throw new AppError(502, 'PAYMENT_PROVIDER_ERROR', 'The payment provider could not retrieve the payment.');
  }

  if (
    typeof payload !== 'object' ||
    payload === null ||
    !('id' in payload) ||
    typeof payload.id !== 'string' ||
    !('order_id' in payload) ||
    typeof payload.order_id !== 'string' ||
    !('amount' in payload) ||
    typeof payload.amount !== 'number' ||
    !('currency' in payload) ||
    typeof payload.currency !== 'string' ||
    !('status' in payload) ||
    typeof payload.status !== 'string'
  ) {
    throw new AppError(502, 'PAYMENT_PROVIDER_ERROR', 'The payment provider returned invalid payment details.');
  }

  return {
    id: payload.id,
    order_id: payload.order_id,
    amount: payload.amount,
    currency: payload.currency,
    status: payload.status,
  };
}

function matchesHexHmac(secret: string, value: string, signature: string): boolean {
  if (!/^[\da-f]{64}$/i.test(signature)) return false;
  const expected = createHmac('sha256', secret).update(value).digest();
  const supplied = Buffer.from(signature, 'hex');
  return supplied.length === expected.length && timingSafeEqual(expected, supplied);
}

export function verifyCheckoutSignature(
  orderId: string,
  paymentId: string,
  signature: string,
): boolean {
  const { keySecret } = razorpayCredentials();
  return matchesHexHmac(keySecret, `${orderId}|${paymentId}`, signature);
}

export function verifyWebhookSignature(rawBody: Buffer, signature: string): boolean {
  if (!env.RAZORPAY_WEBHOOK_SECRET) {
    throw new AppError(503, 'PAYMENT_UNAVAILABLE', 'Razorpay webhooks are not configured.');
  }
  return matchesHexHmac(env.RAZORPAY_WEBHOOK_SECRET, rawBody.toString('utf8'), signature);
}
