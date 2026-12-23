import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ quiet: true });

const booleanish = z.preprocess((value) => {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    return ['1', 'true', 'yes', 'on'].includes(value.trim().toLowerCase());
  }
  return value;
}, z.boolean());

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  FRONTEND_ORIGIN: z.string().min(1).default('http://localhost:5173'),
  SESSION_SECRET: z.string().min(32, 'SESSION_SECRET must be at least 32 characters'),
  SESSION_TTL_DAYS: z.coerce.number().int().min(1).max(30).default(7),
  COOKIE_SECURE: booleanish.default(false),
  TRUST_PROXY: booleanish.default(false),
  ALLOWED_HOSTS: z.string().optional().default(''),
  AI_API_KEY: z.string().trim().optional().default(''),
  AI_BASE_URL: z.string().url().default('https://api.openai.com/v1'),
  AI_MODEL: z.string().trim().min(1).max(100).default('gpt-4o-mini'),
  AI_TIMEOUT_MS: z.coerce.number().int().min(5000).max(120_000).default(30_000),
  AI_RATE_LIMIT_MAX: z.coerce.number().int().min(1).max(1_000).default(40),
  RAZORPAY_KEY_ID: z.string().trim().optional().default(''),
  RAZORPAY_KEY_SECRET: z.string().trim().optional().default(''),
  RAZORPAY_WEBHOOK_SECRET: z.string().trim().optional().default(''),
  VAPID_PUBLIC_KEY: z.string().trim().optional().default(''),
  VAPID_PRIVATE_KEY: z.string().trim().optional().default(''),
  VAPID_SUBJECT: z.string().trim().min(1).default('mailto:notifications@handshake.example'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const issues = z.flattenError(parsed.error).fieldErrors;
  console.error('Invalid server environment configuration:', issues);
  throw new Error('Invalid server environment configuration. Check server/.env against .env.example.');
}

const raw = parsed.data;

if (raw.SESSION_SECRET.includes('replace_with') || raw.SESSION_SECRET.includes('change_me')) {
  throw new Error('SESSION_SECRET is still a placeholder. Generate a random secret before starting.');
}

const vercelSystemOrigins =
  process.env.VERCEL === '1'
    ? [
        process.env.VERCEL_URL,
        process.env.VERCEL_BRANCH_URL,
        process.env.VERCEL_PROJECT_PRODUCTION_URL,
      ]
        .filter((host): host is string => Boolean(host && host.trim()))
        .map((host) => `https://${host.trim().replace(/^https?:\/\//, '').replace(/\/$/, '')}`)
    : [];

export const env = {
  ...raw,
  isProduction: raw.NODE_ENV === 'production',
  isTest: raw.NODE_ENV === 'test',
  frontendOrigins: Array.from(
    new Set([
      ...raw.FRONTEND_ORIGIN.split(',')
        .map((origin) => origin.trim().replace(/\/$/, ''))
        .filter(Boolean),
      ...vercelSystemOrigins,
    ]),
  ),
  allowedHosts: raw.ALLOWED_HOSTS.split(',')
    .map((host) => host.trim().toLowerCase())
    .filter(Boolean),
  aiProviderConfigured: Boolean(raw.AI_API_KEY),
  sessionTtlMs: raw.SESSION_TTL_DAYS * 24 * 60 * 60 * 1000,
} as const;

export type Env = typeof env;
