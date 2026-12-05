import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { env } from '../config/env.js';
import { AppError } from '../utils/errors.js';

export function requestId(req: Request): string {
  return ((req as Request & { id?: string }).id ?? 'unknown').toString();
}

/** Rejects browser requests whose Origin is not explicitly allowed. */
export const enforceTrustedOrigin: RequestHandler = (req, _res, next) => {
  const origin = req.get('origin');
  if (origin) {
    const normalized = origin.replace(/\/$/, '');
    if (!env.frontendOrigins.includes(normalized)) {
      next(new AppError(403, 'FORBIDDEN', 'This origin is not allowed to access the API.'));
      return;
    }
  }

  if (env.allowedHosts.length > 0) {
    const host = (req.hostname ?? '').toLowerCase();
    if (!env.allowedHosts.includes(host)) {
      next(new AppError(403, 'FORBIDDEN', 'This host is not allowed to access the API.'));
      return;
    }
  }

  next();
};

/** Mutations must be JSON (and are therefore not simple cross-site form posts). */
export const requireJsonForMutations: RequestHandler = (req, _res, next) => {
  if (!['POST', 'PUT', 'PATCH'].includes(req.method)) {
    next();
    return;
  }

  const hasBody =
    Number(req.headers['content-length'] ?? 0) > 0 || Boolean(req.headers['transfer-encoding']);

  if (hasBody && !req.is('application/json')) {
    next(
      new AppError(400, 'BAD_REQUEST', 'Content-Type must be application/json for this request.'),
    );
    return;
  }

  next();
};

export const securityHeaders = (req: Request, res: Response, next: NextFunction) => {
  // Helmet is configured in app.ts. This middleware exists for route-level checks
  // that depend on the parsed request and is kept separate for clarity.
  void req;
  void res;
  next();
};
