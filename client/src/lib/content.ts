import type { Availability } from './types';

export const PROJECT_CATEGORIES = [
  'Web Development',
  'Mobile Development',
  'UI/UX Design',
  'Content & Writing',
  'Marketing',
  'Data & Analytics',
  'Other',
] as const;

export type ProjectCategory = (typeof PROJECT_CATEGORIES)[number];

export const CATEGORY_BLURBS: Record<ProjectCategory, string> = {
  'Web Development': 'Front-end, back-end, and full-stack products.',
  'Mobile Development': 'iOS, Android, and cross-platform apps.',
  'UI/UX Design': 'Research, interface design, and design systems.',
  'Content & Writing': 'Editorial, product copy, and documentation.',
  Marketing: 'Positioning, growth, and go-to-market support.',
  'Data & Analytics': 'Dashboards, pipelines, and analysis.',
  Other: 'Specialist work that does not fit a single box.',
};

export const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'budget_desc', label: 'Budget: high to low' },
  { value: 'budget_asc', label: 'Budget: low to high' },
  { value: 'deadline', label: 'Deadline soonest' },
] as const;

export type SortOption = (typeof SORT_OPTIONS)[number]['value'];

export const AVAILABILITY_OPTIONS: Array<{ value: Availability; label: string }> = [
  { value: 'AVAILABLE', label: 'Available for new work' },
  { value: 'OPEN_TO_OFFERS', label: 'Open to the right offers' },
  { value: 'NOT_AVAILABLE', label: 'Not currently available' },
];

export const ASSISTANT_SUGGESTIONS = [
  {
    title: 'Find work that fits',
    prompt: 'Find open projects that match my skills and explain why each one is a good fit.',
    roles: ['FREELANCER', 'ADMIN'],
  },
  {
    title: 'Shape a project brief',
    prompt: 'Help me turn rough notes into a clear project brief I can review and publish myself.',
    roles: ['CLIENT', 'ADMIN'],
  },
  {
    title: 'Review a budget',
    prompt: 'What budget range is typical for the open projects currently listed in web development?',
    roles: ['CLIENT', 'FREELANCER', 'ADMIN'],
  },
  {
    title: 'Draft a proposal',
    prompt: 'Help me draft a thoughtful proposal for a project I am interested in.',
    roles: ['FREELANCER', 'ADMIN'],
  },
] as const;

export const TRUST_POINTS = [
  {
    title: 'Server-owned sessions',
    body: 'Sign-in uses an opaque, HttpOnly cookie. No token is ever exposed to browser JavaScript.',
  },
  {
    title: 'Ownership checked twice',
    body: 'Every private action is checked against your role and the record owner on the server.',
  },
  {
    title: 'The assistant stays read-only',
    body: 'It can search real projects and draft copy, but it cannot publish, apply, or accept on your behalf.',
  },
] as const;
