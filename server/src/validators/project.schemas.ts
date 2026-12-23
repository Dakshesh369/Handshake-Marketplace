import { z } from 'zod';
import { PROJECT_CATEGORIES, UUID_RE, uuidSchema } from './common.schemas.js';

export const projectIdParamsSchema = z.object({ projectId: uuidSchema });

export const proposalIdParamsSchema = z.object({ proposalId: uuidSchema });

const skillsQuery = z.preprocess((value) => {
  if (typeof value === 'string') {
    return value
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return value;
}, z.array(z.string().regex(UUID_RE, 'Invalid skill ID.')).max(10).default([]));

export const projectListQuerySchema = z
  .object({
    q: z.string().trim().max(100).optional(),
    category: z.enum(PROJECT_CATEGORIES).optional(),
    skills: skillsQuery,
    budgetMinCents: z.coerce.number().int().min(0).max(100_000_000).optional(),
    budgetMaxCents: z.coerce.number().int().min(0).max(100_000_000).optional(),
    sort: z.enum(['newest', 'budget_asc', 'budget_desc', 'deadline']).default('newest'),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(50).default(12),
  })
  .refine(
    (data) =>
      data.budgetMinCents === undefined ||
      data.budgetMaxCents === undefined ||
      data.budgetMaxCents >= data.budgetMinCents,
    { message: 'Maximum budget must be at least the minimum budget.', path: ['budgetMaxCents'] },
  );

const deadlineSchema = z
  .preprocess((value) => {
    if (value === null || value === '') return null;
    if (typeof value === 'string') {
      const parsed = new Date(value);
      return Number.isNaN(parsed.getTime()) ? value : parsed;
    }
    return value;
  }, z.date().nullable().optional())
  .refine((value) => value === null || value === undefined || value.getTime() >= Date.now() - 86_400_000, {
    message: 'Choose a deadline in the future.',
  });

const baseProjectFields = {
  title: z
    .string()
    .trim()
    .min(10, 'Title must be at least 10 characters.')
    .max(140, 'Title must be 140 characters or fewer.'),
  description: z
    .string()
    .trim()
    .min(80, 'Describe the project in at least 80 characters.')
    .max(8000, 'Description must be 8,000 characters or fewer.'),
  category: z.enum(PROJECT_CATEGORIES, { message: 'Choose a category.' }),
  budgetMinCents: z.coerce
    .number()
    .int()
    .min(5_000, 'Minimum budget must be at least $50.')
    .max(100_000_000),
  budgetMaxCents: z.coerce
    .number()
    .int()
    .min(5_000, 'Maximum budget must be at least $50.')
    .max(100_000_000),
  deadline: deadlineSchema,
  skillIds: z
    .array(uuidSchema)
    .min(1, 'Choose at least one skill.')
    .max(10, 'Choose at most 10 skills.')
    .refine((ids) => new Set(ids).size === ids.length, 'Skills must be unique.'),
};

export const createProjectSchema = z
  .object({
    ...baseProjectFields,
    currency: z.enum(['INR', 'USD']).default('INR'),
  })
  .refine((data) => data.budgetMaxCents >= data.budgetMinCents, {
    message: 'Maximum budget must be at least the minimum budget.',
    path: ['budgetMaxCents'],
  });

export const updateProjectSchema = z
  .object({
    title: baseProjectFields.title.optional(),
    description: baseProjectFields.description.optional(),
    category: baseProjectFields.category.optional(),
    budgetMinCents: baseProjectFields.budgetMinCents.optional(),
    budgetMaxCents: baseProjectFields.budgetMaxCents.optional(),
    currency: z.enum(['INR', 'USD']).optional(),
    deadline: deadlineSchema,
    skillIds: baseProjectFields.skillIds.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one field to update.',
  });

export type ProjectListQuery = z.infer<typeof projectListQuerySchema>;
export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
