import { Link, Navigate } from 'react-router-dom';
import {
  ArrowRight,
  BriefcaseBusiness,
  CheckCircle2,
  Compass,
  FileText,
  FolderOpen,
  Inbox,
  Plus,
  Send,
  Sparkles,
  Timer,
  UserRound,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useAsyncData } from '../hooks/useAsyncData';
import { usersApi } from '../lib/endpoints';
import { formatBudget, formatRelative, pluralize } from '../lib/format';
import type { ClientOverview, FreelancerOverview } from '../lib/types';
import {
  buttonClasses,
  Card,
  EmptyState,
  ErrorState,
  PageHeader,
  Progress,
  Skeleton,
  StatCard,
} from '../components/ui';
import { ProjectCard } from '../components/ProjectCard';
import { ProjectStatusBadge, ProposalStatusBadge } from '../components/StatusBadge';

export function DashboardPage() {
  const { user } = useAuth();
  if (!user) return null;
  if (user.role === 'ADMIN') return <Navigate to="/admin" replace />;
  return user.role === 'CLIENT' ? <ClientDashboard /> : <FreelancerDashboard />;
}

function DashboardSkeleton() {
  return (
    <div className="container-handshake py-8">
      <Skeleton className="h-3 w-28" />
      <Skeleton className="mt-4 h-9 w-1/2 max-w-sm" />
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <Card key={item} className="p-5">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="mt-3 h-8 w-16" />
          </Card>
        ))}
      </div>
      <div className="mt-8 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <Card className="p-6">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="mt-5 h-16 w-full" />
          <Skeleton className="mt-3 h-16 w-full" />
        </Card>
        <Card className="p-6">
          <Skeleton className="h-6 w-32" />
          <Skeleton className="mt-4 h-4 w-full" />
          <Skeleton className="mt-2 h-4 w-4/5" />
        </Card>
      </div>
    </div>
  );
}

function ClientDashboard() {
  const { user } = useAuth();
  const resource = useAsyncData(async () => (await usersApi.overview()).overview, 'overview-client');
  const overview = resource.data as ClientOverview | null;

  if (resource.loading) return <DashboardSkeleton />;
  if (resource.error || !overview) {
    return (
      <div className="container-handshake py-10">
        <ErrorState error={resource.error} onRetry={resource.reload} />
      </div>
    );
  }

  return (
    <div className="container-handshake">
      <PageHeader
        eyebrow="Client dashboard"
        title={`Welcome back, ${user?.name.split(' ')[0] ?? 'there'}`}
        description="Keep your briefs clear, review proposals carefully, and move work forward one decision at a time."
        actions={
          <>
            <Link to="/dashboard/projects/new" className={buttonClasses({})}>
              <Plus aria-hidden="true" size={16} />
              Post a project
            </Link>
            <Link
              to="/dashboard/projects"
              className={buttonClasses({ variant: 'secondary' })}
            >
              All projects
            </Link>
          </>
        }
      />

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Open projects" value={overview.counts.openProjects} icon={FolderOpen} tone="teal" />
        <StatCard label="In progress" value={overview.counts.inProgressProjects} icon={Timer} tone="navy" />
        <StatCard
          label="Completed"
          value={overview.counts.completedProjects}
          icon={CheckCircle2}
          tone="teal"
        />
        <StatCard
          label="Proposals received"
          value={overview.counts.proposalsReceived}
          hint="Pending across your projects"
          icon={Inbox}
          tone="amber"
        />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.65fr_1fr] lg:items-start">
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-paper-100 px-5 py-4 sm:px-6">
            <div>
              <h2 className="font-display text-lg font-semibold text-navy-900">Your projects</h2>
              <p className="mt-0.5 text-xs text-ink-500">Most recently updated first.</p>
            </div>
            <Link
              to="/dashboard/projects"
              className="text-xs font-semibold text-teal-700 hover:text-teal-600"
            >
              View all
            </Link>
          </div>
          {overview.recentProjects.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={FileText}
                title="Your next great hire starts with a clear brief"
                description="Describe the outcome, set a realistic budget, and let the right freelancers find it."
                action={
                  <Link to="/dashboard/projects/new" className={buttonClasses({ size: 'sm' })}>
                    <Plus aria-hidden="true" size={14} />
                    Create your first project
                  </Link>
                }
              />
            </div>
          ) : (
            <ul className="divide-y divide-paper-100">
              {overview.recentProjects.map((project) => (
                <li key={project.id} className="px-5 py-4 sm:px-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link
                        to={`/projects/${project.id}`}
                        className="font-medium text-navy-900 hover:text-teal-700"
                      >
                        {project.title}
                      </Link>
                      <p className="mt-1 text-xs text-ink-500">
                        {formatBudget(project.budgetMinCents, project.budgetMaxCents, project.currency)}{' '}
                        · {pluralize(project.proposalCount, 'proposal')} · updated{' '}
                        {formatRelative(project.updatedAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <ProjectStatusBadge status={project.status} />
                      {project.status === 'OPEN' ? (
                        <Link
                          to={`/dashboard/projects/${project.id}/edit`}
                          className={buttonClasses({ variant: 'ghost', size: 'sm' })}
                        >
                          Edit
                        </Link>
                      ) : null}
                      <Link
                        to={`/dashboard/projects/${project.id}/proposals`}
                        className={buttonClasses({ variant: 'secondary', size: 'sm' })}
                      >
                        Proposals
                      </Link>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div className="border-t border-paper-100 bg-paper-50/60 px-5 py-3 sm:px-6">
            <Link
              to="/dashboard/projects"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:text-teal-600"
            >
              Manage every project <ArrowRight aria-hidden="true" size={13} />
            </Link>
          </div>
        </Card>

        <div className="space-y-4">
          <Card className="p-5">
            <div className="flex items-center gap-2">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-amber-50 text-amber-700">
                <Inbox aria-hidden="true" size={17} />
              </span>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-500">
                  Needs your attention
                </p>
                <p className="text-sm font-semibold text-navy-900">
                  {overview.counts.proposalsReceived}{' '}
                  {overview.counts.proposalsReceived === 1 ? 'pending proposal' : 'pending proposals'}
                </p>
              </div>
            </div>
            <p className="mt-3 text-xs leading-5 text-ink-600">
              Read the full proposal, compare the plan and bid, then accept only when you are ready.
              Accepting assigns the freelancer and closes the project to other proposals.
            </p>
            <Link
              to="/dashboard/projects"
              className={buttonClasses({ variant: 'secondary', size: 'sm', fullWidth: true, className: 'mt-4' })}
            >
              Review projects
            </Link>
          </Card>

          <Card className="p-5">
            <div className="flex items-center gap-2">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-teal-50 text-teal-700">
                <Sparkles aria-hidden="true" size={17} />
              </span>
              <p className="text-sm font-semibold text-navy-900">Sharpen your next brief</p>
            </div>
            <p className="mt-3 text-xs leading-5 text-ink-600">
              The assistant can turn rough notes into a structured draft using the real categories
              and skills on Handshake. You review it before publishing.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link
                to="/dashboard/projects/new"
                className={buttonClasses({ variant: 'secondary', size: 'sm' })}
              >
                Start a brief
              </Link>
              <Link to="/assistant" className={buttonClasses({ variant: 'ghost', size: 'sm' })}>
                Ask the assistant
              </Link>
            </div>
          </Card>

          <Card className="border-navy-900/10 bg-paper-50 p-5">
            <p className="flex items-center gap-2 text-sm font-semibold text-navy-900">
              <UserRound aria-hidden="true" size={16} className="text-navy-700" />
              Client profile
            </p>
            <p className="mt-2 text-xs leading-5 text-ink-600">
              Add your company, industry, and website so freelancers know who they are working with.
            </p>
            <Link
              to="/settings"
              className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-600"
            >
              Edit profile <ArrowRight aria-hidden="true" size={12} />
            </Link>
          </Card>
        </div>
      </div>
    </div>
  );
}

function FreelancerDashboard() {
  const { user } = useAuth();
  const resource = useAsyncData(
    async () => (await usersApi.overview()).overview,
    'overview-freelancer',
  );
  const overview = resource.data as FreelancerOverview | null;

  if (resource.loading) return <DashboardSkeleton />;
  if (resource.error || !overview) {
    return (
      <div className="container-handshake py-10">
        <ErrorState error={resource.error} onRetry={resource.reload} />
      </div>
    );
  }

  return (
    <div className="container-handshake">
      <PageHeader
        eyebrow="Freelancer dashboard"
        title={`Welcome back, ${user?.name.split(' ')[0] ?? 'there'}`}
        description="A clear profile and a considered proposal go a long way. Here is what is happening on your account."
        actions={
          <>
            <Link to="/projects" className={buttonClasses({})}>
              <Compass aria-hidden="true" size={16} />
              Find work
            </Link>
            <Link to="/dashboard/proposals" className={buttonClasses({ variant: 'secondary' })}>
              My proposals
            </Link>
          </>
        }
      />

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Pending proposals" value={overview.counts.pendingProposals} icon={Send} tone="amber" />
        <StatCard label="Accepted" value={overview.counts.acceptedProposals} icon={CheckCircle2} tone="teal" />
        <StatCard
          label="Active projects"
          value={overview.counts.activeProjects}
          icon={BriefcaseBusiness}
          tone="navy"
        />
        <StatCard
          label="Open marketplace"
          value={overview.counts.openProjects}
          hint="Projects accepting proposals"
          icon={Compass}
          tone="teal"
        />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.65fr_1fr] lg:items-start">
        <div>
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-semibold text-navy-900">
                Recommended for your skills
              </h2>
              <p className="mt-1 text-xs text-ink-500">
                Based on the skills on your profile and the newest open briefs.
              </p>
            </div>
            <Link
              to="/projects"
              className="shrink-0 text-xs font-semibold text-teal-700 hover:text-teal-600"
            >
              Browse all
            </Link>
          </div>
          {overview.recommendedProjects.length === 0 ? (
            <div className="mt-4">
              <EmptyState
                icon={Compass}
                title="No open projects to recommend yet"
                description="New briefs appear as clients publish them. Completing your skills helps surface better matches."
                action={
                  <Link to="/settings" className={buttonClasses({ size: 'sm' })}>
                    Update your skills
                  </Link>
                }
              />
            </div>
          ) : (
            <div className="mt-4 grid gap-5 sm:grid-cols-2">
              {overview.recommendedProjects.map((project) => (
                <ProjectCard key={project.id} project={project} />
              ))}
            </div>
          )}

          <Card className="mt-6 overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-paper-100 px-5 py-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-navy-900">Recent proposals</h2>
                <p className="mt-0.5 text-xs text-ink-500">Your five most recent submissions.</p>
              </div>
              <Link
                to="/dashboard/proposals"
                className="text-xs font-semibold text-teal-700 hover:text-teal-600"
              >
                View all
              </Link>
            </div>
            {overview.recentProposals.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  icon={Send}
                  title="You have not sent a proposal yet"
                  description="Find a brief that fits your skills, read it closely, and make a specific case."
                  action={
                    <Link to="/projects" className={buttonClasses({ size: 'sm' })}>
                      Browse open projects
                    </Link>
                  }
                />
              </div>
            ) : (
              <ul className="divide-y divide-paper-100">
                {overview.recentProposals.map((proposal) => (
                  <li key={proposal.id} className="px-5 py-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          to={`/projects/${proposal.project.id}`}
                          className="text-sm font-medium text-navy-900 hover:text-teal-700"
                        >
                          {proposal.project.title}
                        </Link>
                        <p className="mt-0.5 text-[11px] text-ink-500">
                          {formatBudget(
                            proposal.bidAmountCents,
                            proposal.bidAmountCents,
                            proposal.project.currency,
                          )}{' '}
                          · {pluralize(proposal.estimatedDays, 'day')} · submitted{' '}
                          {formatRelative(proposal.createdAt)}
                        </p>
                      </div>
                      <ProposalStatusBadge status={proposal.status} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-4 lg:sticky lg:top-24">
          <Card className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-500">
                  Profile completeness
                </p>
                <p className="mt-1 font-display text-2xl font-semibold tabular text-navy-900">
                  {overview.profileCompleteness}%
                </p>
              </div>
              <span
                className={`grid h-10 w-10 place-items-center rounded-xl ${
                  overview.profileCompleteness >= 80
                    ? 'bg-teal-50 text-teal-700'
                    : 'bg-amber-50 text-amber-700'
                }`}
              >
                <UserRound aria-hidden="true" size={18} />
              </span>
            </div>
            <div className="mt-3">
              <Progress value={overview.profileCompleteness} />
            </div>
            {overview.missingProfileFields.length > 0 ? (
              <>
                <p className="mt-4 text-xs font-medium text-ink-700">Still missing</p>
                <ul className="mt-1.5 flex flex-wrap gap-1.5">
                  {overview.missingProfileFields.map((field) => (
                    <li
                      key={field}
                      className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-700"
                    >
                      {field}
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="mt-4 text-xs text-teal-700">Your profile has every recommended field.</p>
            )}
            <Link to="/settings" className={buttonClasses({ size: 'sm', fullWidth: true, className: 'mt-4' })}>
              Complete profile
            </Link>
          </Card>

          <Card className="border-navy-900/10 bg-navy-900 p-5 text-paper-50">
            <p className="flex items-center gap-2 text-sm font-semibold">
              <Sparkles aria-hidden="true" size={16} className="text-teal-300" />
              Draft a stronger proposal
            </p>
            <p className="mt-2 text-xs leading-5 text-paper-100/70">
              Open a project and choose “Draft with assistant”. It uses the real brief and your
              profile, suggests a bid, and waits for you to edit and send.
            </p>
            <Link
              to="/projects"
              className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-teal-300 hover:text-teal-200"
            >
              Find a project <ArrowRight aria-hidden="true" size={12} />
            </Link>
          </Card>

          <Card className="p-5">
            <p className="text-sm font-semibold text-navy-900">A small reminder</p>
            <p className="mt-2 text-xs leading-5 text-ink-600">
              A proposal is a working plan, not a pitch. Explain the first week, name the risks, and
              keep the bid consistent with the scope.
            </p>
            <Link
              to="/assistant"
              className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-600"
            >
              Ask the assistant
              <ArrowRight aria-hidden="true" size={13} />
            </Link>
          </Card>
        </div>
      </div>
    </div>
  );
}
