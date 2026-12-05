import type { ErrorRequestHandler, RequestHandler } from 'express';
import { Prisma } from '@prisma/client';
import { ZodError, z } from 'zod';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { AppError } from '../utils/errors.js';
import { requestId } from './security.js';

export const apiNotFound: RequestHandler = (req, res) => {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: 'API endpoint not found.',
      requestId: requestId(req),
    },
  });
};

function prismaCode(error: unknown): string | undefined {
  if (error instanceof Prisma.PrismaClientKnownRequestError) return error.code;
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = (error as { code?: unknown }).code;
    if (typeof code === 'string' && code.startsWith('P')) return code;
  }
  return undefined;
}

export const errorHandler: ErrorRequestHandler = (error, req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  const id = requestId(req);

  if (error instanceof AppError) {
    res.status(error.status).json({
      error: {
        code: error.code,
        message: error.message,
        ...(error.fields ? { fields: error.fields } : {}),
        requestId: id,
      },
    });
    return;
  }

  if (error instanceof ZodError) {
    const fields = z.flattenError(error).fieldErrors as Record<string, string[]>;
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Some fields are invalid.',
        fields,
        requestId: id,
      },
    });
    return;
  }

  if (error instanceof SyntaxError && 'body' in error) {
    res.status(400).json({
      error: {
        code: 'BAD_REQUEST',
        message: 'The request body contains invalid JSON.',
        requestId: id,
      },
    });
    return;
  }

  const maybeType = typeof error === 'object' && error !== null ? (error as { type?: unknown }).type : undefined;
  if (maybeType === 'entity.too.large') {
    res.status(413).json({
      error: {
        code: 'PAYLOAD_TOO_LARGE',
        message: 'The request body is too large.',
        requestId: id,
      },
    });
    return;
  }

  const code = prismaCode(error);
  if (code === 'P2002') {
    res.status(409).json({
      error: {
        code: 'CONFLICT',
        message: 'That value is already in use.',
        requestId: id,
      },
    });
    return;
  }
  if (code === 'P2025') {
    res.status(404).json({
      error: {
        code: 'NOT_FOUND',
        message: 'The requested resource was not found.',
        requestId: id,
      },
    });
    return;
  }
  if (code === 'P2003') {
    res.status(409).json({
      error: {
        code: 'CONFLICT',
        message: 'This action conflicts with related data.',
        requestId: id,
      },
    });
    return;
  }

  logger.error(
    {
      err: error instanceof Error ? { message: error.message, stack: error.stack } : error,
      requestId: id,
      method: req.method,
      path: req.originalUrl,
    },
    'Unhandled request error',
  );

  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected server error occurred. Please try again.',
      requestId: id,
      ...(env.isProduction ? {} : { stack: error instanceof Error ? error.stack : undefined }),
    },
  });
};
