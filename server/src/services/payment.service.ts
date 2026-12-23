import { PaymentStatus, Prisma, type User } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import {
  createRazorpayOrder,
  fetchRazorpayPayment,
  getRazorpayKeyId,
  verifyCheckoutSignature,
  verifyWebhookSignature,
} from '../config/razorpay.js';
import { conflict, forbidden, notFound, AppError } from '../utils/errors.js';
import type { VerifyPaymentInput } from '../validators/payment.schemas.js';

const paymentSelect = {
  id: true,
  projectId: true,
  proposalId: true,
  clientId: true,
  freelancerId: true,
  amountMinor: true,
  currency: true,
  razorpayOrderId: true,
  razorpayPaymentId: true,
  status: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.PaymentSelect;

type PaymentRecord = Prisma.PaymentGetPayload<{ select: typeof paymentSelect }>;

function serializePayment(payment: PaymentRecord) {
  return payment;
}

function paymentOrderResponse(payment: PaymentRecord) {
  if (!payment.razorpayOrderId) {
    throw conflict('A payment order is already being created. Please retry shortly.');
  }
  return {
    paymentId: payment.id,
    orderId: payment.razorpayOrderId,
    amount: payment.amountMinor,
    currency: payment.currency,
    keyId: getRazorpayKeyId(),
  };
}

function isUniqueConstraintError(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

async function findPaymentForOrder(orderId: string) {
  return prisma.payment.findUnique({
    where: { razorpayOrderId: orderId },
    select: paymentSelect,
  });
}

export async function createPaymentOrder(
  user: Pick<User, 'id'>,
  projectId: string,
) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: {
      id: true,
      clientId: true,
      assignedFreelancerId: true,
      status: true,
      currency: true,
    },
  });
  if (!project) throw notFound('Project not found.');
  if (project.clientId !== user.id) {
    throw forbidden('Only the project owner can pay for this project.');
  }
  if (project.status !== 'IN_PROGRESS' || !project.assignedFreelancerId) {
    throw conflict('A project must be in progress with an assigned freelancer before payment.');
  }
  if (project.currency !== 'INR') {
    throw conflict('Razorpay checkout currently supports INR projects only.');
  }

  const proposal = await prisma.proposal.findFirst({
    where: {
      projectId,
      freelancerId: project.assignedFreelancerId,
      status: 'ACCEPTED',
    },
    select: { id: true, bidAmountCents: true },
  });
  if (!proposal) throw conflict('No accepted proposal was found for this project.');
  if (!Number.isSafeInteger(proposal.bidAmountCents) || proposal.bidAmountCents <= 0) {
    throw conflict('The accepted proposal has an invalid payment amount.');
  }

  let payment = await prisma.payment.findUnique({
    where: { proposalId: proposal.id },
    select: paymentSelect,
  });
  if (payment?.status === PaymentStatus.PAID) {
    throw conflict('This accepted proposal has already been paid.');
  }
  if (payment?.status === PaymentStatus.REFUNDED) {
    throw conflict('This payment was refunded and cannot be charged again.');
  }

  if (payment?.razorpayOrderId) {
    if (payment.status === PaymentStatus.FAILED) {
      payment = await prisma.payment.update({
        where: { id: payment.id },
        data: { status: PaymentStatus.PENDING },
        select: paymentSelect,
      });
    }
    return paymentOrderResponse(payment);
  }

  if (!payment) {
    try {
      payment = await prisma.payment.create({
        data: {
          projectId: project.id,
          proposalId: proposal.id,
          clientId: project.clientId,
          freelancerId: project.assignedFreelancerId,
          amountMinor: proposal.bidAmountCents,
          currency: project.currency,
        },
        select: paymentSelect,
      });
    } catch (error) {
      if (!isUniqueConstraintError(error)) throw error;
      payment = await prisma.payment.findUnique({
        where: { proposalId: proposal.id },
        select: paymentSelect,
      });
      if (!payment) throw error;
      if (payment.status === PaymentStatus.PAID) {
        throw conflict('This accepted proposal has already been paid.');
      }
      if (payment.razorpayOrderId) return paymentOrderResponse(payment);
      throw conflict('A payment order is already being created. Please retry shortly.');
    }
  } else {
    payment = await prisma.payment.update({
      where: { id: payment.id },
      data: { status: PaymentStatus.PENDING },
      select: paymentSelect,
    });
  }

  const order = await createRazorpayOrder({
    amount: proposal.bidAmountCents,
    currency: 'INR',
    receipt: payment.id,
    notes: {
      paymentId: payment.id,
      projectId: project.id,
      proposalId: proposal.id,
    },
  });

  payment = await prisma.payment.update({
    where: { id: payment.id },
    data: { razorpayOrderId: order.id },
    select: paymentSelect,
  });
  return paymentOrderResponse(payment);
}

export async function verifyPayment(user: Pick<User, 'id'>, input: VerifyPaymentInput) {
  const payment = await prisma.payment.findFirst({
    where: { id: input.paymentId, clientId: user.id },
    select: paymentSelect,
  });
  if (!payment) throw notFound('Payment not found.');
  if (!payment.razorpayOrderId || payment.razorpayOrderId !== input.razorpay_order_id) {
    throw new AppError(400, 'INVALID_PAYMENT_ORDER', 'The Razorpay order does not match this payment.');
  }
  if (payment.status === PaymentStatus.REFUNDED) {
    throw conflict('This payment has already been refunded.');
  }

  if (
    !verifyCheckoutSignature(
      payment.razorpayOrderId,
      input.razorpay_payment_id,
      input.razorpay_signature,
    )
  ) {
    throw new AppError(400, 'INVALID_PAYMENT_SIGNATURE', 'The payment signature is invalid.');
  }

  const razorpayPayment = await fetchRazorpayPayment(input.razorpay_payment_id);
  if (
    razorpayPayment.id !== input.razorpay_payment_id ||
    razorpayPayment.order_id !== payment.razorpayOrderId
  ) {
    throw new AppError(400, 'PAYMENT_ORDER_MISMATCH', 'The payment does not belong to this order.');
  }
  if (razorpayPayment.amount !== payment.amountMinor) {
    throw new AppError(400, 'PAYMENT_AMOUNT_MISMATCH', 'The payment amount does not match the stored order.');
  }
  if (razorpayPayment.currency !== payment.currency) {
    throw new AppError(400, 'PAYMENT_CURRENCY_MISMATCH', 'The payment currency does not match the stored order.');
  }
  if (razorpayPayment.status !== 'captured') {
    throw conflict(`The payment has not been captured (current status: ${razorpayPayment.status}).`);
  }

  if (payment.status === PaymentStatus.PAID) {
    if (
      payment.razorpayPaymentId !== input.razorpay_payment_id ||
      payment.razorpayPaymentId !== razorpayPayment.id
    ) {
      throw conflict('This order was paid using a different payment.');
    }
    return serializePayment(payment);
  }

  const updated = await prisma.payment.updateMany({
    where: {
      id: payment.id,
      clientId: user.id,
      status: { in: [PaymentStatus.PENDING, PaymentStatus.FAILED] },
    },
    data: {
      status: PaymentStatus.PAID,
      razorpayPaymentId: razorpayPayment.id,
    },
  });
  if (updated.count !== 1) {
    const current = await prisma.payment.findUnique({
      where: { id: payment.id },
      select: paymentSelect,
    });
    if (
      current?.status === PaymentStatus.PAID &&
      current.razorpayPaymentId === razorpayPayment.id
    ) {
      return serializePayment(current);
    }
    throw conflict('The payment status changed. Refresh and try again.');
  }

  const verified = await prisma.payment.findUnique({
    where: { id: payment.id },
    select: paymentSelect,
  });
  if (!verified) throw notFound('Payment not found.');
  return serializePayment(verified);
}

export async function getPayment(user: Pick<User, 'id'>, paymentId: string) {
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    select: paymentSelect,
  });
  if (!payment) throw notFound('Payment not found.');
  if (payment.clientId !== user.id && payment.freelancerId !== user.id) {
    throw forbidden('You do not have permission to view this payment.');
  }
  return serializePayment(payment);
}

export async function getProjectPayment(user: Pick<User, 'id'>, projectId: string) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { id: true, clientId: true, assignedFreelancerId: true },
  });
  if (!project) throw notFound('Project not found.');
  if (project.clientId !== user.id && project.assignedFreelancerId !== user.id) {
    throw forbidden('You do not have permission to view this project payment.');
  }

  const payment = await prisma.payment.findFirst({
    where: { projectId },
    orderBy: { createdAt: 'desc' },
    select: paymentSelect,
  });
  return payment ? serializePayment(payment) : null;
}

type RazorpayPaymentEntity = {
  id: string;
  order_id: string;
  amount: number;
  currency: string;
};

function paymentEntity(payload: unknown): RazorpayPaymentEntity | null {
  if (typeof payload !== 'object' || payload === null || !('payment' in payload)) return null;
  const payment = payload.payment;
  if (typeof payment !== 'object' || payment === null || !('entity' in payment)) return null;
  const entity = payment.entity;
  if (
    typeof entity !== 'object' ||
    entity === null ||
    !('id' in entity) ||
    typeof entity.id !== 'string' ||
    !('order_id' in entity) ||
    typeof entity.order_id !== 'string' ||
    !('amount' in entity) ||
    typeof entity.amount !== 'number' ||
    !('currency' in entity) ||
    typeof entity.currency !== 'string'
  ) {
    return null;
  }
  return {
    id: entity.id,
    order_id: entity.order_id,
    amount: entity.amount,
    currency: entity.currency,
  };
}

export async function processRazorpayWebhook(rawBody: Buffer, signature: string | undefined) {
  if (!signature || !verifyWebhookSignature(rawBody, signature)) {
    throw new AppError(400, 'INVALID_WEBHOOK_SIGNATURE', 'The webhook signature is invalid.');
  }

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody.toString('utf8'));
  } catch {
    throw new AppError(400, 'BAD_REQUEST', 'The webhook body contains invalid JSON.');
  }

  if (
    typeof payload !== 'object' ||
    payload === null ||
    !('event' in payload) ||
    typeof payload.event !== 'string'
  ) {
    throw new AppError(400, 'BAD_REQUEST', 'The webhook event is invalid.');
  }

  const event = payload as { event: string; payload?: unknown };
  if (event.event === 'refund.processed') {
    if (
      typeof event.payload !== 'object' ||
      event.payload === null ||
      !('refund' in event.payload) ||
      typeof event.payload.refund !== 'object' ||
      event.payload.refund === null ||
      !('entity' in event.payload.refund) ||
      typeof event.payload.refund.entity !== 'object' ||
      event.payload.refund.entity === null ||
      !('payment_id' in event.payload.refund.entity) ||
      typeof event.payload.refund.entity.payment_id !== 'string'
    ) {
      throw new AppError(400, 'BAD_REQUEST', 'The webhook refund data is invalid.');
    }

    await prisma.payment.updateMany({
      where: {
        razorpayPaymentId: event.payload.refund.entity.payment_id,
        status: PaymentStatus.PAID,
      },
      data: { status: PaymentStatus.REFUNDED },
    });
    return;
  }

  if (
    event.event === 'payment.captured' ||
    event.event === 'order.paid' ||
    event.event === 'payment.failed'
  ) {
    const entity = paymentEntity(event.payload);
    if (!entity) throw new AppError(400, 'BAD_REQUEST', 'The webhook payment data is invalid.');
    const payment = await findPaymentForOrder(entity.order_id);
    if (!payment) return;
    if (entity.amount !== payment.amountMinor || entity.currency !== payment.currency) {
      throw new AppError(400, 'PAYMENT_MISMATCH', 'The webhook amount does not match the stored order.');
    }
    if (event.event === 'payment.failed') {
      await prisma.payment.updateMany({
        where: {
          id: payment.id,
          status: { in: [PaymentStatus.PENDING, PaymentStatus.FAILED] },
        },
        data: { status: PaymentStatus.FAILED },
      });
      return;
    }

    await prisma.payment.updateMany({
      where: {
        id: payment.id,
        status: { in: [PaymentStatus.PENDING, PaymentStatus.FAILED] },
      },
      data: {
        status: PaymentStatus.PAID,
        razorpayPaymentId: entity.id,
      },
    });
  }
}
