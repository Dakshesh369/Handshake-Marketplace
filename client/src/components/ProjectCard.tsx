import { Link } from 'react-router-dom';
import { ArrowUpRight, CalendarClock, MapPin, Users } from 'lucide-react';
import type { ProjectCard as ProjectCardType } from '../lib/types';
import { formatBudget, formatDeadline, truncate } from '../lib/format';
import { Avatar, Badge, Card } from './ui';

export function ProjectCard({ project, featured = false }: { project: ProjectCardType; featured?: boolean }) {
  const visibleSkills = project.skills.slice(0, featured ? 4 : 3);
  const extraSkills = project.skills.length - visibleSkills.length;

  return (
    <Link
      to={`/projects/${project.id}`}
      className="group block h-full rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2"
      aria-label={`${project.title} — ${formatBudget(project.budgetMinCents, project.budgetMaxCents, project.currency)}`}
    >
      <Card hover className="flex h-full flex-col p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={project.status === 'OPEN' ? 'teal' : project.status === 'IN_PROGRESS' ? 'navy' : 'muted'}>
              {project.status === 'OPEN'
                ? 'Open'
                : project.status === 'IN_PROGRESS'
                  ? 'In progress'
                  : project.status === 'COMPLETED'
                    ? 'Completed'
                    : 'Cancelled'}
            </Badge>
            <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-500">
              {project.category}
            </span>
          </div>
          <ArrowUpRight
            aria-hidden="true"
            size={18}
            className="mt-0.5 shrink-0 text-ink-500 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-teal-600"
          />
        </div>

        <h3 className="mt-4 line-clamp-2 font-display text-lg font-semibold leading-6 tracking-[-0.01em] text-navy-900 transition group-hover:text-teal-700">
          {project.title}
        </h3>
        <p className="mt-2 line-clamp-2 text-sm leading-6 text-ink-600">
          {truncate(project.description, 180)}
        </p>

        <div className="mt-4 flex flex-wrap gap-1.5">
          {visibleSkills.map((skill) => (
            <span
              key={skill.id}
              className="rounded-full bg-paper-100 px-2.5 py-1 text-[11px] font-medium text-ink-700"
            >
              {skill.name}
            </span>
          ))}
          {extraSkills > 0 ? (
            <span className="rounded-full bg-paper-100 px-2.5 py-1 text-[11px] font-medium text-ink-500">
              +{extraSkills}
            </span>
          ) : null}
        </div>

        <div className="mt-auto pt-5">
          <div className="flex items-end justify-between gap-3 border-t border-paper-100 pt-4">
            <div>
              <p className="font-display text-base font-semibold tabular text-navy-900">
                {formatBudget(project.budgetMinCents, project.budgetMaxCents, project.currency)}
              </p>
              <p className="mt-0.5 flex items-center gap-1 text-[11px] text-ink-500">
                <CalendarClock aria-hidden="true" size={12} />
                {formatDeadline(project.deadline)}
              </p>
            </div>
            <div className="text-right">
              <p className="flex items-center justify-end gap-1 text-[11px] text-ink-500">
                <Users aria-hidden="true" size={12} />
                {project.proposalCount} {project.proposalCount === 1 ? 'proposal' : 'proposals'}
              </p>
              <div className="mt-1.5 flex items-center justify-end gap-1.5">
                <Avatar name={project.client.name} src={project.client.avatarUrl} size={24} />
                <span className="max-w-[10rem] truncate text-[11px] font-medium text-ink-600">
                  {project.client.companyName ?? project.client.name}
                </span>
              </div>
            </div>
          </div>
        </div>
      </Card>
    </Link>
  );
}

export function ProjectCardSkeleton() {
  return (
    <Card className="flex h-full flex-col p-6">
      <div className="flex items-center justify-between">
        <div className="h-5 w-20 animate-pulse rounded-full bg-paper-200" />
        <div className="h-4 w-4 animate-pulse rounded bg-paper-200" />
      </div>
      <div className="mt-4 h-5 w-4/5 animate-pulse rounded bg-paper-200" />
      <div className="mt-2 h-5 w-3/5 animate-pulse rounded bg-paper-200" />
      <div className="mt-3 h-4 w-full animate-pulse rounded bg-paper-100" />
      <div className="mt-2 h-4 w-2/3 animate-pulse rounded bg-paper-100" />
      <div className="mt-4 flex gap-2">
        <div className="h-6 w-16 animate-pulse rounded-full bg-paper-100" />
        <div className="h-6 w-20 animate-pulse rounded-full bg-paper-100" />
      </div>
      <div className="mt-6 flex items-center justify-between border-t border-paper-100 pt-4">
        <div className="h-8 w-24 animate-pulse rounded bg-paper-100" />
        <div className="h-6 w-20 animate-pulse rounded bg-paper-100" />
      </div>
    </Card>
  );
}

export function ClientLocation({ location }: { location: string | null }) {
  if (!location) return null;
  return (
    <span className="inline-flex items-center gap-1 text-xs text-ink-500">
      <MapPin aria-hidden="true" size={12} />
      {location}
    </span>
  );
}
