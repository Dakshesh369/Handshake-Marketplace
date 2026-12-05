import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { prisma } from '../config/prisma.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { forbidden, unauthenticated } from '../utils/errors.js';
import { clearSessionCookie, getSessionToken, hashSessionToken } from '../utils/session.js';

async function loadSession(req: Request, res: Response): Promise<void> {
  if (req.authChecked) return;
  req.authChecked = true;

  const token = getSessionToken(req);
  if (!token) return;

  const tokenHash = hashSessionToken(token);
  const session = await prisma.session.findUnique({
    where: { tokenHash },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          avatarUrl: true,
          headline: true,
          isSuspended: true,
        },
      },
    },
  });

  if (!session) {
    clearSessionCookie(res);
    return;
  }

  if (session.expiresAt.getTime() <= Date.now()) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => undefined);
    clearSessionCookie(res);
    return;
  }

  if (session.user.isSuspended) {
    await prisma.session.deleteMany({ where: { userId: session.user.id } });
    clearSessionCookie(res);
    return;
  }

  req.sessionId = session.id;
  req.user = {
    id: session.user.id,
    email: session.user.email,
    name: session.user.name,
    role: session.user.role,
    avatarUrl: session.user.avatarUrl,
    headline: session.user.headline,
  };
}

/** Loads a session when present but never rejects an anonymous request. */
export const optionalAuth = asyncHandler(async (req, res, next) => {
  await loadSession(req, res);
  next();
});

/** Requires a valid, active session. */
export const requireAuth = asyncHandler(async (req, res, next) => {
  await loadSession(req, res);
  if (!req.user) throw unauthenticated();
  next();
});

/** Requires an authenticated user with one of the allowed roles. */
export const requireRole =
  (...roles: Array<'CLIENT' | 'FREELANCER' | 'ADMIN'>): RequestHandler =>
  (req: Request, res: Response, next: NextFunction) => {
    loadSession(req, res)
      .then(() => {
        if (!req.user) throw unauthenticated();
        if (!roles.includes(req.user.role)) {
          throw forbidden('This action is not available for your account role.');
        }
        next();
      })
      .catch(next);
  };
