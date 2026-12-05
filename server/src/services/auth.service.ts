import { Prisma } from '@prisma/client';
import type { Request } from 'express';
import { prisma } from '../config/prisma.js';
import type { ChangePasswordInput, LoginInput, RegisterInput } from '../validators/auth.schemas.js';
import { conflict, forbidden, unauthenticated } from '../utils/errors.js';
import { hashPassword, verifyPassword } from '../utils/password.js';
import { createSession, revokeSessionByToken, type CreatedSession } from '../utils/session.js';
import { serializeSelfUser } from '../utils/dto.js';

const selfUserSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  avatarUrl: true,
  headline: true,
  bio: true,
  location: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

export interface AuthResult {
  user: ReturnType<typeof serializeSelfUser>;
  session: CreatedSession;
}

export async function registerUser(input: RegisterInput, req: Request): Promise<AuthResult> {
  const existing = await prisma.user.findUnique({ where: { email: input.email }, select: { id: true } });
  if (existing) {
    throw conflict('An account with this email already exists.', {
      email: ['An account with this email already exists.'],
    });
  }

  const passwordHash = await hashPassword(input.password);

  let user;
  try {
    user = await prisma.user.create({
      data: {
        name: input.name,
        email: input.email,
        passwordHash,
        role: input.role,
        ...(input.role === 'CLIENT'
          ? { clientProfile: { create: {} } }
          : { freelancerProfile: { create: {} } }),
      },
      select: selfUserSelect,
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw conflict('An account with this email already exists.', {
        email: ['An account with this email already exists.'],
      });
    }
    throw error;
  }

  const session = await createSession(user.id, req);
  return { user: serializeSelfUser(user), session };
}

export async function loginUser(input: LoginInput, req: Request): Promise<AuthResult> {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
    select: {
      ...selfUserSelect,
      passwordHash: true,
      isSuspended: true,
    },
  });

  const valid = await verifyPassword(input.password, user?.passwordHash);
  if (!user || !valid) {
    throw unauthenticated('Invalid email or password.');
  }

  if (user.isSuspended) {
    throw forbidden('This account is unavailable. Please contact support.');
  }

  // Opportunistic cleanup of expired sessions for this account.
  await prisma.session.deleteMany({
    where: { userId: user.id, expiresAt: { lte: new Date() } },
  });

  const session = await createSession(user.id, req);
  const { passwordHash: _passwordHash, isSuspended: _isSuspended, ...safeUser } = user;
  return { user: serializeSelfUser(safeUser), session };
}

export async function getSelfUser(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: selfUserSelect,
  });
  if (!user) throw unauthenticated();
  return serializeSelfUser(user);
}

export async function changePassword(
  userId: string,
  input: ChangePasswordInput,
  req: Request,
): Promise<CreatedSession> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, passwordHash: true },
  });
  if (!user) throw unauthenticated();

  const valid = await verifyPassword(input.currentPassword, user.passwordHash);
  if (!valid) {
    throw unauthenticated('Your current password is incorrect.');
  }

  const passwordHash = await hashPassword(input.newPassword);

  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { passwordHash } }),
    prisma.session.deleteMany({ where: { userId } }),
  ]);

  return createSession(userId, req);
}

export async function logout(req: Request): Promise<void> {
  const cookies = req.cookies as Record<string, unknown> | undefined;
  const token = cookies?.handshake_session;
  if (typeof token === 'string') {
    await revokeSessionByToken(token);
  }
}
