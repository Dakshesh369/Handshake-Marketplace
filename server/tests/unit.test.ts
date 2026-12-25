import { describe, expect, it, vi } from 'vitest';
import { buildPagination } from '../src/utils/pagination.js';
import { hashPassword, verifyPassword } from '../src/utils/password.js';
import { generateSessionToken, hashSessionToken } from '../src/utils/session.js';
import { parseProviderJson } from '../src/ai/provider.js';
import { passwordSchema } from '../src/validators/common.schemas.js';
import {
  createProjectSchema,
  projectListQuerySchema as projectQuerySchema,
} from '../src/validators/project.schemas.js';
import { registerSchema } from '../src/validators/auth.schemas.js';
import {
  publishChatEvent,
  publishNotificationUpdate,
  subscribeToNotifications,
} from '../src/services/notification.events.js';
import { pushSubscriptionSchema } from '../src/validators/push.schemas.js';

const validProject = {
  title: 'A sufficiently long project title',
  description:
    'This project description is deliberately long enough to satisfy the eighty character minimum so that the schema can validate the rest of the payload.',
  category: 'Web Development' as const,
  budgetMinCents: 100_000,
  budgetMaxCents: 200_000,
  deadline: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString(),
  skillIds: ['00000000-0000-4000-8000-000000000001'],
};

describe('validation schemas', () => {
  it('enforces password strength and a sensible length ceiling', () => {
    expect(passwordSchema.safeParse('short').success).toBe(false);
    expect(passwordSchema.safeParse('alllowercase1').success).toBe(false);
    expect(passwordSchema.safeParse('NoNumbersHere').success).toBe(false);
    expect(passwordSchema.safeParse('StrongPass123!').success).toBe(true);
    expect(passwordSchema.safeParse(`${'Aa1'.repeat(30)}`).success).toBe(false);
  });

  it('does not permit admin self-registration', () => {
    const result = registerSchema.safeParse({
      name: 'Would-be admin',
      email: 'admin@example.test',
      password: 'StrongPass123!',
      role: 'ADMIN',
    });
    expect(result.success).toBe(false);

    const client = registerSchema.safeParse({
      name: 'A client',
      email: 'client@example.test',
      password: 'StrongPass123!',
      role: 'CLIENT',
    });
    expect(client.success).toBe(true);
  });

  it('rejects reversed budgets, short descriptions, empty skills, and past deadlines', () => {
    expect(
      createProjectSchema.safeParse({ ...validProject, budgetMinCents: 300_000 }).success,
    ).toBe(false);
    expect(createProjectSchema.safeParse({ ...validProject, description: 'too short' }).success).toBe(
      false,
    );
    expect(createProjectSchema.safeParse({ ...validProject, skillIds: [] }).success).toBe(false);
    expect(
      createProjectSchema.safeParse({
        ...validProject,
        deadline: new Date(Date.now() - 7 * 86_400_000).toISOString(),
      }).success,
    ).toBe(false);
    expect(createProjectSchema.safeParse(validProject).success).toBe(true);
  });

  it('parses comma-separated skill filters and pagination bounds', () => {
    const parsed = projectQuerySchema.parse({
      skills: '00000000-0000-4000-8000-000000000001,00000000-0000-4000-8000-000000000002',
      page: '2',
      pageSize: '10',
    });
    expect(parsed.skills).toHaveLength(2);
    expect(parsed.page).toBe(2);
    expect(parsed.pageSize).toBe(10);

    expect(() => projectQuerySchema.parse({ pageSize: '51' })).toThrow();
    expect(() => projectListQuerySchema.parse({ page: '0' })).toThrow();
  });
});

describe('pagination', () => {
  it('computes stable metadata including a minimum of one page', () => {
    expect(buildPagination(2, 10, 25)).toEqual({
      page: 2,
      pageSize: 10,
      total: 25,
      totalPages: 3,
    });
    expect(buildPagination(1, 12, 0).totalPages).toBe(1);
  });
});

describe('notification event subscriptions', () => {
  it('only publishes to the matching user and stops after unsubscribe', () => {
    const aliceListener = vi.fn();
    const bobListener = vi.fn();
    const unsubscribe = subscribeToNotifications('alice', aliceListener);
    subscribeToNotifications('bob', bobListener);

    publishNotificationUpdate('alice');
    expect(aliceListener).toHaveBeenCalledOnce();
    expect(bobListener).not.toHaveBeenCalled();

    unsubscribe();
    publishNotificationUpdate('alice');
    expect(aliceListener).toHaveBeenCalledOnce();
  });

  it('publishes chat events only to the matching recipient', () => {
    const aliceListener = vi.fn();
    const bobListener = vi.fn();
    const unsubAlice = subscribeToNotifications('alice-chat', aliceListener);
    const unsubBob = subscribeToNotifications('bob-chat', bobListener);

    publishChatEvent('bob-chat', {
      type: 'chat_message',
      conversationId: 'conv-1',
      proposalId: 'prop-1',
      senderId: 'alice-chat',
    });

    expect(aliceListener).not.toHaveBeenCalled();
    expect(bobListener).toHaveBeenCalledWith({
      type: 'chat_message',
      conversationId: 'conv-1',
      proposalId: 'prop-1',
      senderId: 'alice-chat',
    });

    unsubAlice();
    unsubBob();
  });
});

describe('push subscription validation', () => {
  it('accepts secure browser push endpoints and rejects arbitrary hosts', () => {
    const subscription = {
      endpoint: 'https://fcm.googleapis.com/fcm/send/test-subscription',
      keys: { p256dh: 'public-key', auth: 'auth-secret' },
    };
    expect(pushSubscriptionSchema.safeParse(subscription).success).toBe(true);
    expect(
      pushSubscriptionSchema.safeParse({
        ...subscription,
        endpoint: 'http://127.0.0.1/internal',
      }).success,
    ).toBe(false);
    expect(
      pushSubscriptionSchema.safeParse({
        ...subscription,
        endpoint: 'https://127.0.0.1/internal',
      }).success,
    ).toBe(false);
  });
});

describe('password and session helpers', () => {
  it('hashes passwords irreversibly and verifies them', async () => {
    const hash = await hashPassword('StrongPass123!');
    expect(hash).not.toContain('StrongPass123!');
    expect(await verifyPassword('StrongPass123!', hash)).toBe(true);
    expect(await verifyPassword('WrongPass123!', hash)).toBe(false);
    // Unknown users still perform a dummy comparison rather than returning immediately.
    expect(await verifyPassword('StrongPass123!', undefined)).toBe(false);
  });

  it('generates opaque session tokens and hashes them deterministically', () => {
    const token = generateSessionToken();
    expect(token).toHaveLength(43);
    expect(token).not.toBe(generateSessionToken());
    expect(hashSessionToken(token)).toHaveLength(64);
    expect(hashSessionToken(token)).toBe(hashSessionToken(token));
    expect(hashSessionToken(token)).not.toBe(hashSessionToken(generateSessionToken()));
  });
});

describe('provider parsing', () => {
  it('extracts JSON from plain or fenced provider content', () => {
    expect(parseProviderJson<{ ok: boolean }>('{"ok":true}')).toEqual({ ok: true });
    expect(parseProviderJson<{ ok: boolean }>('Here you go:\n```json\n{"ok":true}\n```')).toEqual({
      ok: true,
    });
    expect(() => parseProviderJson('not json')).toThrow();
    expect(() => parseProviderJson(null)).toThrow();
  });
});
