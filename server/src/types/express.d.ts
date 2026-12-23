import type { Role } from '@prisma/client';

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        name: string;
        role: Role;
        avatarUrl: string | null;
        headline: string | null;
      };
      sessionId?: string;
      authChecked?: boolean;
      rawBody?: Buffer;
      validated?: {
        body?: unknown;
        query?: unknown;
        params?: unknown;
      };
    }
  }
}

export {};
