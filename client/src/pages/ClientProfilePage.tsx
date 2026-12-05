import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  CalendarDays,
  CheckCircle2,
  ExternalLink,
  Globe2,
  MapPin,
  PencilLine,
  UserRound,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useAsyncData } from '../hooks/useAsyncData';
import { publicApi } from '../lib/endpoints';
import { formatDate, formatMonthYear, pluralize } from '../lib/format';
import {
  Avatar,
  buttonClasses,
  Card,
  EmptyState,
  ErrorState,
  Skeleton,
} from '../components/ui';
import { ProjectCard } from '../components/ProjectCard';

export function ClientProfilePage() {
  const { userId = '' } = useParams();
  const { user } = useAuth();
  const resource = useAsyncData(
    async () => publicApi.client(userId),
    `client:${userId}`,
  );
  const data = resource.data;

  if (resource.loading) {
    return (
      <div className="container-handshake">
        <Skeleton className="h-4 w-28" />
        <Card className="mt-6 p-7">
          <div className="flex items-center gap-5">
            <Skeleton className="h-20 w-20 rounded-full" />
            <div className="flex-1">
              <Skeleton className="h-8 w-52" />
              <Skeleton className="mt-2 h-4 w-64" />
            </div>
          </div>
        </Card>
        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          {[0, 1].map((item) => (
            <Card key={item} className="p-6">
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="mt-3 h-4 w-full" />
              <Skeleton className="mt-2 h-4 w-4/5" />
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (resource.error || !data) {
    return (
      <div className="container-handshake py-12">
        {resource.error?.isNotFound ? (
          <Card className="mx-auto max-w-lg p-8 text-center">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-paper-100 text-ink-500">
              <UserRound aria-hidden="true" size={24} />
            </span>
            <h1 className="mt-4 font-display text-2xl font-semibold text-navy-900">
              Client not found
            </h1>
            <p className="mt-2 text-sm leading-6 text-ink-600">
              This client profile may be unavailable, or the account is no longer active.
            </p>
            <Link to="/projects" className={buttonClasses({ className: 'mt-6' })}>
              Browse projects
            </Link>
          </Card>
        ) : (
          <ErrorState
            error={resource.error}
            title="We could not load this profile"
            onRetry={resource.reload}
          />
        )}
      </div>
    );
  }

  const { profile, openProjects } = data;
  const isSelf = user?.id === profile.id;

  return (
    <div className="container-handshake">
      <Link
        to="/projects"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-500 transition hover:text-navy-900"
      >
        <ArrowLeft aria-hidden="true" size={15} />
        Browse projects
      </Link>

      <Card className="mt-5 overflow-hidden">
        <div
          aria-hidden="true"
          className="h-24 bg-[radial-gradient(28rem_16rem_at_80%_0%,rgba(20,158,130,0.16),transparent_60%),radial-gradient(20rem_14rem_at_10%_100%,rgba(15,30,51,0.09),transparent_60%)] sm:h-28"
        />
        <div className="px-6 pb-7 sm:px-8">
          <div className="-mt-10 flex flex-wrap items-end justify-between gap-5">
            <div className="flex flex-wrap items-end gap-4">
              <Avatar
                name={profile.name}
                src={profile.avatarUrl}
                size={80}
                className="ring-4 ring-white"
              />
              <div className="pb-1">
                <h1 className="font-display text-3xl font-semibold tracking-[-0.02em] text-navy-900">
                  {profile.name}
                </h1>
                <p className="mt-1 text-sm font-medium text-ink-700">
                  {profile.companyName ?? 'Independent client'}
                  {profile.industry ? ` · ${profile.industry}` : ''}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-500">
                  {profile.location ? (
                    <span className="inline-flex items-center gap-1">
                      <MapPin aria-hidden="true" size={12} />
                      {profile.location}
                    </span>
                  ) : null}
                  <span className="inline-flex items-center gap-1">
                    <CalendarDays aria-hidden="true" size={12} />
                    Member since {formatMonthYear(profile.createdAt)}
                  </span>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 pb-1">
              {isSelf ? (
                <Link to="/settings" className={buttonClasses({ variant: 'secondary', size: 'sm' })}>
                  <PencilLine aria-hidden="true" size={14} />
                  Edit your profile
                </Link>
              ) : null}
              {profile.website ? (
                <a
                  href={profile.website}
                  target="_blank"
                  rel="noreferrer noopener"
                  className={buttonClasses({ variant: 'secondary', size: 'sm' })}
                >
                  <ExternalLink aria-hidden="true" size={14} />
                  Website
                </a>
              ) : null}
            </div>
          </div>
        </div>
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.65fr_1fr] lg:items-start">
        <div className="space-y-6">
          <Card className="p-6 sm:p-7">
            <h2 className="font-display text-xl font-semibold text-navy-900">About the client</h2>
            {profile.bio ? (
              <p className="mt-4 whitespace-pre-line text-sm leading-7 text-ink-700">{profile.bio}</p>
            ) : (
              <p className="mt-3 text-sm leading-6 text-ink-500">
                {profile.name} has not added a bio yet.
              </p>
            )}
          </Card>

          <div>
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-xl font-semibold text-navy-900">Open projects</h2>
              <Link
                to="/projects"
                className="text-xs font-semibold text-teal-700 hover:text-teal-600"
              >
                Browse all projects
              </Link>
            </div>
            {openProjects.length === 0 ? (
              <div className="mt-4">
                <EmptyState
                  icon={Globe2}
                  title="No open projects right now"
                  description="This client is not accepting proposals at the moment. Check back later or browse the rest of the marketplace."
                  action={
                    <Link to="/projects" className={buttonClasses({ size: 'sm' })}>
                      Browse open projects
                    </Link>
                  }
                />
              </div>
            ) : (
              <div className="mt-4 grid gap-5 sm:grid-cols-2">
                {openProjects.map((project) => (
                  <ProjectCard key={project.id} project={project} />
                ))}
              </div>
            )}
          </div>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24">
          <Card className="p-6">
            <h2 className="font-display text-lg font-semibold text-navy-900">Track record</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="inline-flex items-center gap-1.5 text-ink-500">
                  <Globe2 aria-hidden="true" size={14} className="text-teal-600" />
                  Open projects
                </dt>
                <dd className="font-semibold tabular text-navy-900">
                  {profile.stats.openProjects}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="inline-flex items-center gap-1.5 text-ink-500">
                  <CheckCircle2 aria-hidden="true" size={14} className="text-teal-600" />
                  Completed
                </dt>
                <dd className="font-semibold tabular text-navy-900">
                  {pluralize(profile.stats.completedProjects, 'project')}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="inline-flex items-center gap-1.5 text-ink-500">
                  <CalendarDays aria-hidden="true" size={14} className="text-teal-600" />
                  Joined
                </dt>
                <dd className="font-medium text-ink-700">{formatDate(profile.createdAt)}</dd>
              </div>
            </dl>
          </Card>

          {profile.companyName || profile.industry || profile.website ? (
            <Card className="p-6">
              <h2 className="font-display text-lg font-semibold text-navy-900">Company</h2>
              <div className="mt-3 space-y-2 text-sm text-ink-700">
                {profile.companyName ? (
                  <p className="flex items-center gap-2">
                    <Building2 aria-hidden="true" size={15} className="text-teal-600" />
                    {profile.companyName}
                  </p>
                ) : null}
                {profile.industry ? (
                  <p className="flex items-center gap-2">
                    <Globe2 aria-hidden="true" size={15} className="text-teal-600" />
                    {profile.industry}
                  </p>
                ) : null}
                {profile.website ? (
                  <a
                    href={profile.website}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:text-teal-600"
                  >
                    Visit website
                    <ExternalLink aria-hidden="true" size={12} />
                  </a>
                ) : null}
              </div>
            </Card>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
