import { describe, expect, it } from 'vitest';
import {
  changePasswordFormSchema,
  profileFormSchema,
  projectBriefNotesSchema,
  projectFormSchema,
  proposalFormSchema,
  registerFormSchema,
} from '../lib/validation';

const validProject = {
  title: 'Design and build a booking flow',
  description:
    'We need a simpler booking experience for our boutique hotel. The current flow has too many steps and guests abandon it on mobile.',
  category: 'Web Development' as const,
  budgetMin: '2000',
  budgetMax: '4500',
  currency: 'INR' as const,
  deadline: '',
  skillIds: ['skill-1'],
};

const validProfile = {
  name: 'Alex Rivera',
  headline: 'Product designer',
  location: 'Lisbon',
  bio: 'I design calm, useful software.',
  avatarUrl: '',
  title: 'Senior product designer',
  hourlyRate: '85',
  availability: 'AVAILABLE' as const,
  experienceYears: '8',
  portfolioUrl: 'https://example.com/work',
  skillIds: ['skill-1'],
  companyName: '',
  industry: '',
  website: '',
};

describe('project form validation', () => {
  it('accepts a complete brief', () => {
    expect(projectFormSchema.safeParse(validProject).success).toBe(true);
  });

  it('rejects a maximum budget below the minimum', () => {
    const result = projectFormSchema.safeParse({ ...validProject, budgetMax: '500' });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((issue) => issue.path.includes('budgetMax'))).toBe(true);
    }
  });

  it('requires at least one skill and a future-looking deadline format', () => {
    const noSkills = projectFormSchema.safeParse({ ...validProject, skillIds: [] });
    expect(noSkills.success).toBe(false);

    const invalidDeadline = projectFormSchema.safeParse({
      ...validProject,
      deadline: '1999-01-01',
    });
    expect(invalidDeadline.success).toBe(false);
  });
});

describe('proposal validation', () => {
  it('requires a substantive cover letter', () => {
    const result = proposalFormSchema.safeParse({
      coverLetter: 'Too short.',
      bid: '1000',
      estimatedDays: '14',
    });
    expect(result.success).toBe(false);
  });

  it('rejects fractional days and zero bids', () => {
    const result = proposalFormSchema.safeParse({
      coverLetter: 'a'.repeat(80),
      bid: '0',
      estimatedDays: '2.5',
    });
    expect(result.success).toBe(false);
  });

  it('accepts a complete proposal without a project budget constraint', () => {
    const result = proposalFormSchema.safeParse({
      coverLetter: 'a'.repeat(80),
      bid: '1500',
      estimatedDays: '21',
    });
    expect(result.success).toBe(true);
  });
});

describe('account validation', () => {
  it('rejects mismatched registration passwords', () => {
    const result = registerFormSchema.safeParse({
      name: 'Alex Rivera',
      email: 'alex@example.com',
      password: 'StrongPass1',
      confirmPassword: 'StrongPass2',
      role: 'FREELANCER',
    });
    expect(result.success).toBe(false);
  });

  it('requires a password to change', () => {
    const result = changePasswordFormSchema.safeParse({
      currentPassword: 'OldPassword1',
      newPassword: 'OldPassword1',
      confirmPassword: 'OldPassword1',
    });
    expect(result.success).toBe(false);
  });

  it('rejects an invalid profile URL but accepts a blank optional URL', () => {
    const invalid = profileFormSchema.safeParse({
      ...validProfile,
      portfolioUrl: 'not-a-url',
    });
    expect(invalid.success).toBe(false);

    const blank = profileFormSchema.safeParse({
      ...validProfile,
      portfolioUrl: '',
      avatarUrl: '',
    });
    expect(blank.success).toBe(true);
  });

  it('keeps brief notes within a bounded length', () => {
    expect(projectBriefNotesSchema.safeParse({ notes: 'short' }).success).toBe(false);
    expect(
      projectBriefNotesSchema.safeParse({
        notes: 'A clear sentence about the booking flow we need to rebuild.',
      }).success,
    ).toBe(true);
  });
});
