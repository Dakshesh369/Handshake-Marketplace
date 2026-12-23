import { z } from 'zod';
import { PROJECT_CATEGORIES } from './content';

const email = z
  .string()
  .trim()
  .min(1, 'Enter your email address.')
  .max(254, 'Email is too long.')
  .email('Enter a valid email address.');

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters.')
  .max(72, 'Password must be 72 characters or fewer.')
  .regex(/[a-z]/, 'Password must include a lowercase letter.')
  .regex(/[A-Z]/, 'Password must include an uppercase letter.')
  .regex(/[0-9]/, 'Password must include a number.');

export const loginFormSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password.').max(72),
});
export type LoginFormValues = z.infer<typeof loginFormSchema>;

export const registerFormSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Name must be at least 2 characters.')
      .max(80, 'Name must be 80 characters or fewer.'),
    email,
    password: passwordSchema,
    confirmPassword: z.string().min(1, 'Confirm your password.'),
    role: z.enum(['CLIENT', 'FREELANCER'], { message: 'Choose how you want to use Handshake.' }),
  })
  .refine((values) => values.password === values.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });
export type RegisterFormValues = z.infer<typeof registerFormSchema>;

const amountValue = (message: string, minimum: number, maximum: number) =>
  z
    .string()
    .trim()
    .min(1, message)
    .refine((value) => Number.isFinite(Number(value)), 'Enter a number.')
    .refine(
      (value) => Number(value) >= minimum,
      `Enter at least ${minimum.toLocaleString()}.`,
    )
    .refine(
      (value) => Number(value) <= maximum,
      `Enter an amount under ${maximum.toLocaleString()}.`,
    );
const optionalUrl = (message: string) =>
  z
    .string()
    .trim()
    .max(500, 'Keep this link under 500 characters.')
    .refine(
      (value) => value === '' || /^https?:\/\/[^\s]+$/i.test(value),
      message,
    );

export const projectFormSchema = z
  .object({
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
    budgetMin: amountValue('Enter a minimum budget.', 50, 1_000_000),
    budgetMax: amountValue('Enter a maximum budget.', 50, 1_000_000),
    currency: z.enum(['INR', 'USD']),
    deadline: z
      .string()
      .trim()
      .refine((value) => {
        if (!value) return true;
        const date = new Date(`${value}T23:59:59`);
        return !Number.isNaN(date.getTime()) && date.getTime() > Date.now();
      }, 'Choose a deadline in the future.'),
    skillIds: z
      .array(z.string().min(1))
      .min(1, 'Choose at least one skill.')
      .max(10, 'Choose at most 10 skills.'),
  })
  .refine((values) => Number(values.budgetMax) >= Number(values.budgetMin), {
    message: 'Maximum budget must be at least the minimum budget.',
    path: ['budgetMax'],
  });
export type ProjectFormValues = z.infer<typeof projectFormSchema>;
export type ProjectFormInput = z.input<typeof projectFormSchema>;

export const proposalFormSchema = z.object({
  coverLetter: z
    .string()
    .trim()
    .min(80, 'Write at least 80 characters so the client can evaluate your fit.')
    .max(5000, 'Cover letter must be 5,000 characters or fewer.'),
  bid: amountValue('Enter your bid.', 1, 1_000_000),
  estimatedDays: z
    .string()
    .trim()
    .min(1, 'Estimate at least one day.')
    .refine((value) => Number.isInteger(Number(value)), 'Use a whole number of days.')
    .refine((value) => Number(value) >= 1, 'Estimate at least one day.')
    .refine((value) => Number(value) <= 365, 'Estimate 365 days or fewer.'),
});
export type ProposalFormValues = z.infer<typeof proposalFormSchema>;

export const profileFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters.')
    .max(80, 'Name must be 80 characters or fewer.'),
  headline: z.string().trim().max(160, 'Keep your headline under 160 characters.'),
  location: z.string().trim().max(120, 'Keep your location under 120 characters.'),
  bio: z.string().trim().max(3000, 'Keep your bio under 3,000 characters.'),
  avatarUrl: optionalUrl('Enter a full image URL, including https://.'),
  title: z.string().trim().max(120, 'Keep your title under 120 characters.'),
  hourlyRate: z
    .string()
    .trim()
    .refine(
      (value) => value === '' || (Number.isFinite(Number(value)) && Number(value) >= 0),
      'Enter a valid hourly rate.',
    )
    .refine(
      (value) => value === '' || Number(value) <= 100_000,
      'Keep your hourly rate under $100,000.',
    ),
  availability: z.enum(['AVAILABLE', 'OPEN_TO_OFFERS', 'NOT_AVAILABLE']),
  experienceYears: z
    .string()
    .trim()
    .refine(
      (value) => value === '' || (Number.isInteger(Number(value)) && Number(value) >= 0),
      'Enter a whole number of years.',
    )
    .refine(
      (value) => value === '' || Number(value) <= 60,
      'Experience must be 60 years or fewer.',
    ),
  portfolioUrl: optionalUrl('Enter a full portfolio URL, including https://.'),
  skillIds: z.array(z.string()).max(20, 'Choose at most 20 skills.'),
  companyName: z.string().trim().max(160, 'Keep the company name under 160 characters.'),
  industry: z.string().trim().max(120, 'Keep the industry under 120 characters.'),
  website: optionalUrl('Enter a full website URL, including https://.'),
});
export type ProfileFormValues = z.infer<typeof profileFormSchema>;

export const changePasswordFormSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password.').max(72),
    newPassword: passwordSchema,
    confirmPassword: z.string().min(1, 'Confirm your new password.'),
  })
  .refine((values) => values.newPassword === values.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  })
  .refine((values) => values.currentPassword !== values.newPassword, {
    message: 'Choose a password different from your current one.',
    path: ['newPassword'],
  });
export type ChangePasswordFormValues = z.infer<typeof changePasswordFormSchema>;

export const projectBriefNotesSchema = z.object({
  notes: z
    .string()
    .trim()
    .min(10, 'Add at least a sentence about the project.')
    .max(3000, 'Keep notes under 3,000 characters.'),
});
export type ProjectBriefNotesValues = z.infer<typeof projectBriefNotesSchema>;
