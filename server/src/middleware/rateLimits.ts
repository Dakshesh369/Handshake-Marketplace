import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import type { Request, Response } from 'express';
import { env } from '../config/env.js';
import { requestId } from '../middleware/security.js';

function limited(res: Response, req: Request, message: string, retryAfterSeconds: number): void {
  res.status(429).json({
    error: {
      code: 'RATE_LIMITED',
      message,
      requestId: requestId(req),
      retryAfterSeconds,
    },
  });
}

export const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.isTest ? 10_000 : 300,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (req, res) =>
    limited(res, req, 'Too many requests from this address. Please slow down.', 15 * 60),
});

export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (req, res) =>
    limited(res, req, 'Too many login attempts. Please try again in a few minutes.', 15 * 60),
});

export const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: env.isTest ? 100 : 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (req, res) =>
    limited(res, req, 'Too many accounts created from this address. Try again later.', 60 * 60),
});

export const proposalLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: env.isTest ? 100 : 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: (req) => req.user?.id ?? ipKeyGenerator(req.ip ?? 'unknown'),
  handler: (req, res) =>
    limited(res, req, 'You have sent a lot of proposals. Please try again later.', 60 * 60),
});

export const aiLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: env.isTest ? 100 : env.AI_RATE_LIMIT_MAX,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: (req) => req.user?.id ?? ipKeyGenerator(req.ip ?? 'unknown'),
  handler: (req, res) =>
    limited(res, req, 'The assistant has reached its usage limit. Please try again later.', 60 * 60),
});
