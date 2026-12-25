import type {
  Availability,
  ProjectStatus,
  ProposalStatus,
  Role,
  NotificationType,
} from './types';

const currencyFormatters = new Map<string, Intl.NumberFormat>();

function currencyFormatter(currency: string, maximumFractionDigits: number): Intl.NumberFormat {
  const key = `${currency}:${maximumFractionDigits}`;
  const existing = currencyFormatters.get(key);
  if (existing) return existing;
  const formatter = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits,
    minimumFractionDigits: maximumFractionDigits,
  });
  currencyFormatters.set(key, formatter);
  return formatter;
}

export function formatMoney(cents: number, currency = 'USD'): string {
  if (!Number.isFinite(cents)) return '—';
  const fractionDigits = cents % 100 === 0 ? 0 : 2;
  return currencyFormatter(currency, fractionDigits).format(cents / 100);
}

export function formatBudget(
  minCents: number,
  maxCents: number,
  currency = 'USD',
): string {
  if (!Number.isFinite(minCents) || !Number.isFinite(maxCents)) return 'Budget not set';
  if (minCents === maxCents) return formatMoney(minCents, currency);
  return `${formatMoney(minCents, currency)} – ${formatMoney(maxCents, currency)}`;
}

export function formatCompactMoney(cents: number, currency = 'USD'): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(cents / 100);
}

export function parseDollarsToCents(value: string): number {
  const numeric = Number.parseFloat(value.replace(/[$,\s]/g, ''));
  return Number.isFinite(numeric) ? Math.round(numeric * 100) : 0;
}

export function centsToDollarInput(cents: number | null | undefined): string {
  if (cents == null || !Number.isFinite(cents)) return '';
  return (cents / 100).toFixed(cents % 100 === 0 ? 0 : 2);
}

export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return '—';
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return '—';
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function formatMonthYear(value: string | Date | null | undefined): string {
  if (!value) return '—';
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(date);
}

const relativeFormatter = new Intl.RelativeTimeFormat('en-US', { numeric: 'auto' });

export function formatRelative(value: string | Date | null | undefined): string {
  if (!value) return '—';
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return '—';
  const diffSeconds = Math.round((date.getTime() - Date.now()) / 1000);
  const ranges: Array<[Intl.RelativeTimeFormatUnit, number]> = [
    ['year', 60 * 60 * 24 * 365],
    ['month', 60 * 60 * 24 * 30],
    ['week', 60 * 60 * 24 * 7],
    ['day', 60 * 60 * 24],
    ['hour', 60 * 60],
    ['minute', 60],
  ];
  for (const [unit, seconds] of ranges) {
    if (Math.abs(diffSeconds) >= seconds) {
      return relativeFormatter.format(Math.round(diffSeconds / seconds), unit);
    }
  }
  return 'just now';
}

export function daysUntil(value: string | Date | null | undefined): number | null {
  if (!value) return null;
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return null;
  return Math.ceil((date.getTime() - Date.now()) / 86_400_000);
}

export function formatDeadline(value: string | null): string {
  if (!value) return 'No deadline';
  const days = daysUntil(value);
  if (days === null) return 'No deadline';
  if (days < 0) return `Closed ${formatDate(value)}`;
  if (days === 0) return 'Due today';
  if (days === 1) return 'Due tomorrow';
  if (days <= 14) return `Due in ${days} days`;
  return `Due ${formatDate(value)}`;
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ''}${parts[parts.length - 1]![0] ?? ''}`.toUpperCase();
}

export function truncate(value: string, length: number): string {
  const singleLine = value.replace(/\s+/g, ' ').trim();
  if (singleLine.length <= length) return singleLine;
  return `${singleLine.slice(0, Math.max(0, length - 1)).trimEnd()}…`;
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

export interface StatusMeta {
  label: string;
  tone: 'teal' | 'amber' | 'rose' | 'navy' | 'muted';
}

export const PROJECT_STATUS: Record<ProjectStatus, StatusMeta> = {
  OPEN: { label: 'Open', tone: 'teal' },
  IN_PROGRESS: { label: 'In progress', tone: 'navy' },
  COMPLETED: { label: 'Completed', tone: 'teal' },
  CANCELLED: { label: 'Cancelled', tone: 'rose' },
};

export const PROPOSAL_STATUS: Record<ProposalStatus, StatusMeta> = {
  PENDING: { label: 'Pending', tone: 'amber' },
  ACCEPTED: { label: 'Accepted', tone: 'teal' },
  REJECTED: { label: 'Not selected', tone: 'rose' },
  WITHDRAWN: { label: 'Withdrawn', tone: 'muted' },
};

export const ROLE_LABELS: Record<Role, string> = {
  CLIENT: 'Client',
  FREELANCER: 'Freelancer',
  ADMIN: 'Admin',
};

export const AVAILABILITY_LABELS: Record<Availability, string> = {
  AVAILABLE: 'Available for new work',
  OPEN_TO_OFFERS: 'Open to offers',
  NOT_AVAILABLE: 'Not available',
};

export const NOTIFICATION_LABELS: Record<NotificationType, string> = {
  PROPOSAL_RECEIVED: 'New proposal',
  PROPOSAL_ACCEPTED: 'Proposal accepted',
  PROPOSAL_REJECTED: 'Proposal update',
  PROJECT_COMPLETED: 'Project completed',
  PROJECT_CANCELLED: 'Project cancelled',
  MESSAGE_RECEIVED: 'Message',
  SYSTEM: 'Handshake',
};

export function isInternalPath(path: string | null | undefined): path is string {
  return Boolean(path && path.startsWith('/') && !path.startsWith('//'));
}
