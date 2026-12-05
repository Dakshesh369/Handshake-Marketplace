import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BriefcaseBusiness,
  CalendarDays,
  CheckCircle2,
  Clock3,
  ExternalLink,
  MapPin,
  PencilLine,
  Sparkles,
  UserRound,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useAsyncData } from '../hooks/useAsyncData';
import { publicApi } from '../lib/endpoints';
import {
  AVAILABILITY_LABELS,
  formatDate,
  formatMoney,
  formatMonthYear,
  pluralize,
} from '../lib/format';
import {
  Avatar,
  Badge,
  buttonClasses,
  Card,
  ErrorState,
  Skeleton,
} from '../components/ui';

export function FreelancerProfilePage() {
  const { userId = '' } = useParams();
  const { user } = useAuth();
  const resource = useAsyncData(
    async () => (await publicApi.freelancer(userId)).profile,
    `freelancer:${userId}`,
  );
  const profile = resource.data;

  if (resource.loading) {
    return (
      <div className="container-handshake">
        <Skeleton className="h-4 w-28" />
        <Card className="mt-6 p-7">
          <div className="flex flex-wrap items-center gap-5">
            <Skeleton className="h-24 w-24 rounded-full" />
            <div className="flex-1">
              <Skeleton className="h-8 w-56" />
              <Skeleton className="mt-2 h-4 w-72" />
              <Skeleton className="mt-3 h-4 w-40" />
            </div>
          </div>
        </Card>
        <div className="mt-6 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
          <Card className="p-7">
            <Skeleton className="h-6 w-24" />
            <Skeleton className="mt-4 h-4 w-full" />
            <Skeleton className="mt-2 h-4 w-5/6" />
            <Skeleton className="mt-2 h-4 w-3/4" />
          </Card>
          <Card className="p-6">
            <Skeleton className="h-6 w-32" />
            <Skeleton className="mt-4 h-4 w-full" />
            <Skeleton className="mt-2 h-4 w-2/3" />
          </Card>
        </div>
      </div>
    );
  }

  if (resource.error || !profile) {
    return (
      <div className="container-handshake py-12">
        {resource.error?.isNotFound ? (
          <Card className="mx-auto max-w-lg p-8 text-center">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-paper-100 text-ink-500">
              <UserRound aria-hidden="true" size={24} />
            </span>
            <h1 className="mt-4 font-display text-2xl font-semibold text-navy-900">
              Freelancer not found
            </h1>
            <p className="mt-2 text-sm leading-6 text-ink-600">
              This profile may be unavailable, or the person may no longer be on Handshake.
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

  const isSelf = user?.id === profile.id;
  const availabilityTone =
    profile.availability === 'AVAILABLE'
      ? 'teal'
      : profile.availability === 'OPEN_TO_OFFERS'
        ? 'amber'
        : 'muted';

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
          className="h-28 bg-[radial-gradient(30rem_18rem_at_10%_0%,rgba(20,158,130,0.18),transparent_65%),radial-gradient(24rem_16rem_at_90%_20%,rgba(204,145,38,0.14),transparent_65%)] sm:h-32"
        />
        <div className="relative px-6 pb-7 sm:px-8">
          <div className="-mt-12 flex flex-wrap items-end justify-between gap-5">
            <div className="flex flex-wrap items-end gap-4">
              <Avatar
                name={profile.name}
                src={profile.avatarUrl}
                size={80}
                className="ring-4 ring-white"
              />
              <div className="pb-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-display text-3xl font-semibold tracking-[-0.02em] text-navy-900">
                    {profile.name}
                  </h1>
                  {profile.availability ? (
                    <Badge tone={availabilityTone}>
                      {AVAILABILITY_LABELS[profile.availability]}
                    </Badge>
                  ) : null}
                </div>
                <p className="mt-1 text-sm font-medium text-ink-700">
                  {profile.title ?? profile.headline ?? 'Freelancer on Handshake'}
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
                    Member since {formatMonthYear(profile.stats.memberSince)}
                  </span>
                  {profile.experienceYears !== null ? (
                    <span className="inline-flex items-center gap-1">
                      <BriefcaseBusiness aria-hidden="true" size={12} />
                      {pluralize(profile.experienceYears, 'year')} of experience
                    </span>
                  ) : null}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 pb-1">
              {isSelf ? (
                <Link to="/settings" className={buttonClasses({ variant: 'secondary', size: 'sm' })}>
                  <PencilLine aria-hidden="true" size={14} />
                  Edit your profile
                </Link>
              ) : (
                <Link to="/projects" className={buttonClasses({ size: 'sm' })}>
                  See open projects
                  <ArrowRight aria-hidden="true" size={14} />
                </Link>
              )}
              {profile.portfolioUrl ? (
                <a
                  href={profile.portfolioUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className={buttonClasses({ variant: 'secondary', size: 'sm' })}
                >
                  <ExternalLink aria-hidden="true" size={14} />
                  Portfolio
                </a>
              ) : null}
            </div>
          </div>
        </div>
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.65fr_1fr] lg:items-start">
        <div className="space-y-6">
          <Card className="p-6 sm:p-7">
            <h2 className="font-display text-xl font-semibold text-navy-900">About</h2>
            {profile.bio ? (
              <p className="mt-4 whitespace-pre-line text-sm leading-7 text-ink-700">{profile.bio}</p>
            ) : (
              <p className="mt-3 text-sm leading-6 text-ink-500">
                {profile.name} has not added a bio yet.
              </p>
            )}

            <div className="mt-7 border-t border-paper-100 pt-5">
              <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-500">
                Skills
              </h3>
              {profile.skills.length > 0 ? (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {profile.skills.map((skill) => (
                    <Link
                      key={skill.id}
                      to={`/projects?skills=${skill.id}`}
                      className="rounded-full border border-paper-200 bg-paper-50 px-3 py-1 text-xs font-medium text-ink-700 transition hover:border-teal-400 hover:text-teal-700"
                    >
                      {skill.name}
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-sm text-ink-500">No skills listed yet.</p>
              )}
            </div>
          </Card>

          {!isSelf ? (
            <Card className="border-teal-100 bg-teal-50/60 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <Sparkles aria-hidden="true" size={19} className="mt-0.5 text-teal-700" />
                  <div>
                    <p className="text-sm font-semibold text-navy-900">
                      Working with {profile.name.split(' ')[0]}?
                    </p>
                    <p className="mt-0.5 text-xs leading-5 text-ink-600">
                      Publish a brief or open the project you are discussing. Handshake keeps the scope
                      and decision in one place.
                    </p>
                  </div>
                </div>
                <Link to="/dashboard/projects/new" className={buttonClasses({ size: 'sm' })}>
                  Post a project
                </Link>
              </div>
            </Card>
          ) : null}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24">
          <Card className="p-6">
            <h2 className="font-display text-lg font-semibold text-navy-900">At a glance</h2>
            <dl className="mt-4 space-y-3 text-sm">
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
                  <Clock3 aria-hidden="true" size={14} className="text-teal-600" />
                  In progress
                </dt>
                <dd className="font-semibold tabular text-navy-900">
                  {profile.stats.activeProjects}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="inline-flex items-center gap-1.5 text-ink-500">
                  <Wallet aria-hidden="true" size={14} className="text-teal-600" />
                  Hourly rate
                </dt>
                <dd className="font-semibold tabular text-navy-900">
                  {profile.hourlyRateCents !== null
                    ? `${formatMoney(profile.hourlyRateCents)}/hr`
                    : 'On request'}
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

          {profile.availability ? (
            <Card className="p-5">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-500">
                Availability
              </p>
              <p className="mt-2 text-sm font-semibold text-navy-900">
                {AVAILABILITY_LABELS[profile.availability]}
              </p>
              <p className="mt-1.5 text-xs leading-5 text-ink-500">
                Availability is self-reported. Confirm timing before you agree on a start date.
              </p>
            </Card>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
