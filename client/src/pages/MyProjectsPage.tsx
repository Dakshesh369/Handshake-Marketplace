import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarClock,
  FolderOpen,
  PencilLine,
  Plus,
  Search,
  Users,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useAsyncData } from '../hooks/useAsyncData';
import { usersApi } from '../lib/endpoints';
import { formatBudget, formatDeadline, formatRelative, pluralize, truncate } from '../lib/format';
import type { ProjectCard, ProjectStatus } from '../lib/types';
import {
  Badge,
  buttonClasses,
  Card,
  EmptyState,
  ErrorState,
  PageHeader,
  Skeleton,
  Tabs,
} from '../components/ui';
import { ProjectStatusBadge } from '../components/StatusBadge';

type Filter = 'ALL' | ProjectStatus;

const FILTERS: Array<{ value: Filter; label: string }> = [
  { value: 'ALL', label: 'All' },
  { value: 'OPEN', label: 'Open' },
  { value: 'IN_PROGRESS', label: 'In progress' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

function ProjectRow({ project, isAdmin }: { project: ProjectCard; isAdmin: boolean }) {
  const canEdit = !isAdmin && project.status === 'OPEN';

  return (
    <li className="px-5 py-5 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <ProjectStatusBadge status={project.status} />
            <Badge tone="muted">{project.category}</Badge>
            <span className="text-[11px] text-ink-500">
              Updated {formatRelative(project.updatedAt)}
            </span>
          </div>
          <Link
            to={`/projects/${project.id}`}
            className="mt-2 block font-display text-lg font-semibold leading-6 text-navy-900 transition hover:text-teal-700"
          >
            {project.title}
          </Link>
          <p className="mt-1 line-clamp-2 max-w-2xl text-sm leading-6 text-ink-600">
            {truncate(project.description, 220)}
          </p>
          <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5 text-[11px] text-ink-500">
            <span className="inline-flex items-center gap-1">
              <Wallet aria-hidden="true" size={12} className="text-teal-600" />
              {formatBudget(project.budgetMinCents, project.budgetMaxCents, project.currency)}
            </span>
            <span className="inline-flex items-center gap-1">
              <CalendarClock aria-hidden="true" size={12} className="text-teal-600" />
              {formatDeadline(project.deadline)}
            </span>
            <span className="inline-flex items-center gap-1">
              <Users aria-hidden="true" size={12} className="text-teal-600" />
              {pluralize(project.proposalCount, 'proposal')}
            </span>
            {project.assignedFreelancer ? (
              <span className="inline-flex items-center gap-1">
                Assigned to {project.assignedFreelancer.name}
              </span>
            ) : null}
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Link
            to={`/dashboard/projects/${project.id}/proposals`}
            className={buttonClasses({ variant: 'secondary', size: 'sm' })}
          >
            Proposals
          </Link>
          {canEdit ? (
            <Link
              to={`/dashboard/projects/${project.id}/edit`}
              className={buttonClasses({ variant: 'ghost', size: 'sm' })}
            >
              <PencilLine aria-hidden="true" size={13} />
              Edit
            </Link>
          ) : null}
          <Link
            to={`/projects/${project.id}`}
            className={buttonClasses({ variant: 'ghost', size: 'sm' })}
            aria-label={`View ${project.title}`}
          >
            <ArrowRight aria-hidden="true" size={15} />
          </Link>
        </div>
      </div>
    </li>
  );
}

export function MyProjectsPage() {
  const { user } = useAuth();
  const resource = useAsyncData(async () => (await usersApi.myProjects()).projects, 'my-projects');
  const projects = resource.data ?? [];
  const [filter, setFilter] = useState<Filter>('ALL');
  const [query, setQuery] = useState('');

  const counts = useMemo(() => {
    const next: Record<Filter, number> = {
      ALL: projects.length,
      OPEN: 0,
      IN_PROGRESS: 0,
      COMPLETED: 0,
      CANCELLED: 0,
    };
    for (const project of projects) next[project.status] += 1;
    return next;
  }, [projects]);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return projects
      .filter((project) => filter === 'ALL' || project.status === filter)
      .filter(
        (project) =>
          !normalized ||
          project.title.toLowerCase().includes(normalized) ||
          project.category.toLowerCase().includes(normalized) ||
          project.skills.some((skill) => skill.name.toLowerCase().includes(normalized)),
      );
  }, [projects, filter, query]);

  const isAdmin = user?.role === 'ADMIN';

  return (
    <div className="container-handshake">
      <PageHeader
        eyebrow={isAdmin ? 'Moderation' : 'Client workspace'}
        title={isAdmin ? 'All marketplace projects' : 'Your projects'}
        description={
          isAdmin
            ? 'Every project on Handshake, newest activity first. Open a project to review its proposals or cancel it as an administrator.'
            : 'Keep each brief accurate, review proposals with care, and move accepted work into progress.'
        }
        actions={
          !isAdmin ? (
            <Link to="/dashboard/projects/new" className={buttonClasses({})}>
              <Plus aria-hidden="true" size={16} />
              Post a project
            </Link>
          ) : (
            <Link to="/admin" className={buttonClasses({ variant: 'secondary' })}>
              Admin overview
            </Link>
          )
        }
      />

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          items={FILTERS.map((item) => ({
            value: item.value,
            label: item.label,
            count: counts[item.value],
          }))}
          value={filter}
          onChange={setFilter}
          label="Filter projects by status"
        />
        <div className="relative w-full sm:max-w-xs">
          <Search
            aria-hidden="true"
            size={15}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-500"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search your projects"
            aria-label="Search your projects"
            className="h-11 w-full rounded-xl border border-paper-200 bg-white pl-9 pr-3.5 text-sm text-ink-900 placeholder:text-ink-500/70 focus:border-teal-500 focus:outline-none focus:ring-[3px] focus:ring-teal-500/20"
          />
        </div>
      </div>

      <div className="mt-5">
        {resource.loading ? (
          <Card className="overflow-hidden">
            {[0, 1, 2, 3].map((item) => (
              <div key={item} className="border-b border-paper-100 px-5 py-5 last:border-0 sm:px-6">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="mt-3 h-5 w-2/3" />
                <Skeleton className="mt-2 h-4 w-full max-w-xl" />
              </div>
            ))}
          </Card>
        ) : resource.error ? (
          <ErrorState
            error={resource.error}
            title="We could not load your projects"
            onRetry={resource.reload}
          />
        ) : projects.length === 0 ? (
          <EmptyState
            icon={FolderOpen}
            title={isAdmin ? 'No projects have been posted yet' : 'Post your first project'}
            description={
              isAdmin
                ? 'Projects appear here as soon as clients publish them.'
                : 'A clear brief with a realistic budget attracts better proposals. You can draft one with the assistant if you are stuck.'
            }
            action={
              !isAdmin ? (
                <Link to="/dashboard/projects/new" className={buttonClasses({ size: 'sm' })}>
                  <Plus aria-hidden="true" size={14} />
                  Create a project
                </Link>
              ) : undefined
            }
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={Search}
            title="No projects match this view"
            description="Try a different status or search term."
            action={
              <button
                type="button"
                className={buttonClasses({ variant: 'secondary', size: 'sm' })}
                onClick={() => {
                  setFilter('ALL');
                  setQuery('');
                }}
              >
                Clear filters
              </button>
            }
          />
        ) : (
          <Card className="overflow-hidden">
            <ul className="divide-y divide-paper-100">
              {filtered.map((project) => (
                <ProjectRow key={project.id} project={project} isAdmin={Boolean(isAdmin)} />
              ))}
            </ul>
            <div className="border-t border-paper-100 bg-paper-50/60 px-5 py-3 text-xs text-ink-500 sm:px-6">
              Showing {filtered.length} of {projects.length}{' '}
              {projects.length === 1 ? 'project' : 'projects'}.
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
