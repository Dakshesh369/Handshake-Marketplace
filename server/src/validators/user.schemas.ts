import { z } from 'zod';
import {
  nameSchema,
  optionalTrimmedString,
  optionalUrl,
  uuidSchema,
} from './common.schemas.js';

export const userIdParamsSchema = z.object({ userId: uuidSchema });

export const updateProfileSchema = z.object({
  name: nameSchema.optional(),
  headline: optionalTrimmedString(160),
  bio: optionalTrimmedString(3000),
  location: optionalTrimmedString(120),
  avatarUrl: optionalUrl(500),
  title: optionalTrimmedString(120),
  hourlyRateCents: z.coerce.number().int().min(0).max(10_000_000).nullable().optional(),
  availability: z.enum(['AVAILABLE', 'OPEN_TO_OFFERS', 'NOT_AVAILABLE']).optional(),
  experienceYears: z.coerce.number().int().min(0).max(60).nullable().optional(),
  portfolioUrl: optionalUrl(500),
  skillIds: z.array(uuidSchema).max(20, 'Choose at most 20 skills.').optional(),
  companyName: optionalTrimmedString(160),
  industry: optionalTrimmedString(120),
  website: optionalUrl(500),
});

export const adminUsersQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
  role: z.enum(['CLIENT', 'FREELANCER', 'ADMIN']).optional(),
  suspended: z
    .enum(['true', 'false'])
    .optional()
    .transform((value) => (value === undefined ? undefined : value === 'true')),
});

export const suspensionSchema = z.object({
  suspended: z.boolean(),
});

export const adminProjectsQuerySchema = z.object({
  status: z.enum(['OPEN', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']).optional(),
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type AdminUsersQuery = z.infer<typeof adminUsersQuerySchema>;
export type AdminProjectsQuery = z.infer<typeof adminProjectsQuerySchema>;
