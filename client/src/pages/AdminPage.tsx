import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Ban,
  CheckCircle2,
  FileText,
  FolderOpen,
  Inbox,
  Search,
  Send,
  ShieldCheck,
  UserRound,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useAsyncData, useDebouncedValue } from '../hooks/useAsyncData';
import { adminApi, projectsApi } from '../lib/endpoints';
import { formatDate, formatRelative, pluralize, ROLE_LABELS } from '../lib/format';
import type { AdminOverview, AdminUser, ProjectCard } from '../lib/types';
import type { ApiError } from '../lib/api';
import {
  Avatar,
  Badge,
  Button,
  buttonClasses,
  Card,
  EmptyState,
  ErrorState,
  PageHeader,
  Pagination,
  Select,
  Skeleton,
  StatCard,
  Tabs,
} from '../components/ui';
import { ProjectStatusBadge } from '../components/StatusBadge';
import { ConfirmDialog } from '../components/ui/Dialog';

type AdminTab = 'overview' | 'users' | 'projects';
type SuspendedFilter = '' | 'true' | 'false';

const ADMIN_TABS: Array<{ value: AdminTab; label: string }> = [
  { value: 'overview', label: 'Overview' },
  { value: 'users', label: 'Users' },
  { value: 'projects', label: 'Projects' },
];

export function AdminPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [tab, setTab] = useState<AdminTab>('overview');

  const overviewResource = useAsyncData(
    async () => (await adminApi.overview()).overview,
    'admin-overview',
  );

  const [userQuery, setUserQuery] = useState('');
  const debouncedUserQuery = useDebouncedValue(userQuery, 300);
  const [roleFilter, setRoleFilter] = useState('');
  const [suspendedFilter, setSuspendedFilter] = useState<SuspendedFilter>('');
  const [userPage, setUserPage] = useState(1);

  const usersResource = useAsyncData(
    async () => {
      if (tab !== 'users') return null;
      return adminApi.users({
        q: debouncedUserQuery || undefined,
        role: roleFilter || undefined,
        suspended: suspendedFilter || undefined,
        page: userPage,
        pageSize: 20,
      });
    },
    `admin-users:${tab}:${debouncedUserQuery}:${roleFilter}:${suspendedFilter}:${userPage}`,
  );

  const [projectQuery, setProjectQuery] = useState('');
  const debouncedProjectQuery = useDebouncedValue(projectQuery, 300);
  const [statusFilter, setStatusFilter] = useState('');
  const [projectPage, setProjectPage] = useState(1);

  const projectsResource = useAsyncData(
    async () => {
      if (tab !== 'projects') return null;
      return adminApi.projects({
        q: debouncedProjectQuery || undefined,
        status: statusFilter || undefined,
        page: projectPage,
        pageSize: 20,
      });
    },
    `admin-projects:${tab}:${debouncedProjectQuery}:${statusFilter}:${projectPage}`,
  );

  const [suspensionTarget, setSuspensionTarget] = useState<AdminUser | null>(null);
  const [suspending, setSuspending] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<ProjectCard | null>(null);
  const [cancelling, setCancelling] = useState(false);

  async function applySuspension() {
    if (!suspensionTarget) return;
    setSuspending(true);
    const nextSuspended = !suspensionTarget.isSuspended;
    try {
      await adminApi.setSuspension(suspensionTarget.id, nextSuspended);
      toast({
        title: nextSuspended ? 'Account suspended' : 'Account restored',
        description: nextSuspended
          ? 'Active sessions were revoked. The account cannot sign in until restored.'
          : 'The account can sign in and use the marketplace again.',
        tone: 'success',
      });
      setSuspensionTarget(null);
      usersResource.reload();
      overviewResource.reload();
    } catch (error) {
      toast({
        title: 'Could not update the account',
        description: error instanceof Error ? error.message : undefined,
        tone: 'error',
      });
    } finally {
      setSuspending(false);
    }
  }

  async function cancelProject() {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await projectsApi.cancel(cancelTarget.id);
      toast({
        title: 'Project cancelled',
        description: 'The client and assigned freelancer have been notified.',
        tone: 'success',
      });
      setCancelTarget(null);
      projectsResource.reload();
      overviewResource.reload();
      window.dispatchEvent(new Event('handshake:notifications-changed'));
    } catch (error) {
      toast({
        title: 'Could not cancel the project',
        description: error instanceof Error ? error.message : undefined,
        tone: 'error',
      });
    } finally {
      setCancelling(false);
    }
  }

  return (
    <div className="container-handshake">
      <PageHeader
        eyebrow="Administration"
        title="Marketplace oversight"
        description="Review accounts and projects, and step in only when the marketplace needs moderation. Admin actions are logged to the server."
        actions={
          <Badge tone="navy">
            <ShieldCheck aria-hidden="true" size={12} />
            Administrator
          </Badge>
        }
      />

      <div className="mt-6">
        <Tabs<AdminTab>
          items={ADMIN_TABS}
          value={tab}
          onChange={setTab}
          label="Admin sections"
        />
      </div>

      {tab === 'overview' ? (
        <OverviewSection
          resource={overviewResource}
          onOpenUsers={() => setTab('users')}
          onOpenProjects={() => setTab('projects')}
        />
      ) : null}

      {tab === 'users' ? (
        <section className="mt-6">
          <Card className="p-4 sm:p-5">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_11rem_11rem]">
              <div className="relative">
                <Search
                  aria-hidden="true"
                  size={15}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-500"
                />
                <input
                  type="search"
                  value={userQuery}
                  onChange={(event) => {
                    setUserQuery(event.target.value);
                    setUserPage(1);
                  }}
                  placeholder="Search by name or email"
                  aria-label="Search users"
                  className="h-11 w-full rounded-xl border border-paper-200 bg-white pl-9 pr-3.5 text-sm text-ink-900 placeholder:text-ink-500/70 focus:border-teal-500 focus:outline-none focus:ring-[3px] focus:ring-teal-500/20"
                />
              </div>
              <Select
                label="Role"
                value={roleFilter}
                onChange={(event) => {
                  setRoleFilter(event.target.value);
                  setUserPage(1);
                }}
                options={[
                  { value: '', label: 'All roles' },
                  { value: 'CLIENT', label: 'Clients' },
                  { value: 'FREELANCER', label: 'Freelancers' },
                  { value: 'ADMIN', label: 'Admins' },
                ]}
              />
              <Select
                label="Account status"
                value={suspendedFilter}
                onChange={(event) => {
                  setSuspendedFilter(event.target.value as SuspendedFilter);
                  setUserPage(1);
                }}
                options={[
                  { value: '', label: 'All accounts' },
                  { value: 'false', label: 'Active only' },
                  { value: 'true', label: 'Suspended only' },
                ]}
              />
            </div>
          </Card>

          <div className="mt-4">
            {usersResource.loading ? (
              <Card className="p-5">
                {[0, 1, 2, 3, 4].map((item) => (
                  <div key={item} className="flex items-center gap-4 border-b border-paper-100 py-4 last:border-0">
                    <Skeleton className="h-10 w-10 rounded-full" />
                    <Skeleton className="h-4 w-48" />
                    <Skeleton className="ml-auto h-7 w-20 rounded-full" />
                  </div>
                ))}
              </Card>
            ) : usersResource.error ? (
              <ErrorState
                error={usersResource.error}
                title="We could not load the user list"
                onRetry={usersResource.reload}
              />
            ) : usersResource.data && usersResource.data.users.length === 0 ? (
              <EmptyState
                icon={Users}
                title="No users match this view"
                description="Try clearing the search or choosing a different role."
                action={
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setUserQuery('');
                      setRoleFilter('');
                      setSuspendedFilter('');
                      setUserPage(1);
                    }}
                  >
                    Clear filters
                  </Button>
                }
              />
            ) : usersResource.data ? (
              <Card className="overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[820px] border-collapse text-left">
                    <thead>
                      <tr className="border-b border-paper-200 bg-paper-50/80 text-[10px] uppercase tracking-[0.12em] text-ink-500">
                        <th className="px-5 py-3 font-semibold">Member</th>
                        <th className="px-4 py-3 font-semibold">Role</th>
                        <th className="px-4 py-3 font-semibold">Joined</th>
                        <th className="px-4 py-3 font-semibold">Activity</th>
                        <th className="px-4 py-3 font-semibold">Status</th>
                        <th className="px-5 py-3 text-right font-semibold">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-paper-100">
                      {usersResource.data.users.map((member) => {
                        const isSelf = member.id === user?.id;
                        return (
                          <tr key={member.id} className="text-sm">
                            <td className="px-5 py-3.5">
                              <div className="flex items-center gap-3">
                                <Avatar name={member.name} size={32} />
                                <div className="min-w-0">
                                  <p className="truncate font-medium text-navy-900">
                                    {member.name}
                                    {isSelf ? (
                                      <span className="ml-1.5 text-[10px] font-semibold text-teal-700">
                                        you
                                      </span>
                                    ) : null}
                                  </p>
                                  <p className="truncate text-[11px] text-ink-500">{member.email}</p>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3.5">
                              <Badge tone={member.role === 'ADMIN' ? 'navy' : 'muted'}>
                                {ROLE_LABELS[member.role]}
                              </Badge>
                            </td>
                            <td className="px-4 py-3.5 text-xs text-ink-600">
                              {formatDate(member.createdAt)}
                            </td>
                            <td className="px-4 py-3.5 text-xs text-ink-600">
                              {pluralize(member.projectCount, 'project')} ·{' '}
                              {pluralize(member.proposalCount, 'proposal')}
                            </td>
                            <td className="px-4 py-3.5">
                              <Badge tone={member.isSuspended ? 'rose' : 'teal'}>
                                {member.isSuspended ? 'Suspended' : 'Active'}
                              </Badge>
                            </td>
                            <td className="px-5 py-3.5 text-right">
                              {isSelf ? (
                                <span className="text-[11px] text-ink-500">Cannot suspend self</span>
                              ) : (
                                <Button
                                  variant={member.isSuspended ? 'secondary' : 'danger'}
                                  size="sm"
                                  onClick={() => setSuspensionTarget(member)}
                                >
                                  {member.isSuspended ? (
                                    <>
                                      <CheckCircle2 aria-hidden="true" size={13} />
                                      Restore
                                    </>
                                  ) : (
                                    <>
                                      <Ban aria-hidden="true" size={13} />
                                      Suspend
                                    </>
                                  )}
                                </Button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <Pagination
                  page={usersResource.data.pagination.page}
                  totalPages={usersResource.data.pagination.totalPages}
                  total={usersResource.data.pagination.total}
                  onPageChange={setUserPage}
                />
              </Card>
            ) : null}
          </div>
        </section>
      ) : null}

      {tab === 'projects' ? (
        <section className="mt-6">
          <Card className="p-4 sm:p-5">
            <div className="grid gap-3 sm:grid-cols-[1fr_12rem]">
              <div className="relative">
                <Search
                  aria-hidden="true"
                  size={15}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-500"
                />
                <input
                  type="search"
                  value={projectQuery}
                  onChange={(event) => {
                    setProjectQuery(event.target.value);
                    setProjectPage(1);
                  }}
                  placeholder="Search project titles or briefs"
                  aria-label="Search projects"
                  className="h-11 w-full rounded-xl border border-paper-200 bg-white pl-9 pr-3.5 text-sm text-ink-900 placeholder:text-ink-500/70 focus:border-teal-500 focus:outline-none focus:ring-[3px] focus:ring-teal-500/20"
                />
              </div>
              <Select
                label="Status"
                value={statusFilter}
                onChange={(event) => {
                  setStatusFilter(event.target.value);
                  setProjectPage(1);
                }}
                options={[
                  { value: '', label: 'All statuses' },
                  { value: 'OPEN', label: 'Open' },
                  { value: 'IN_PROGRESS', label: 'In progress' },
                  { value: 'COMPLETED', label: 'Completed' },
                  { value: 'CANCELLED', label: 'Cancelled' },
                ]}
              />
            </div>
          </Card>

          <div className="mt-4">
            {projectsResource.loading ? (
              <Card className="p-5">
                {[0, 1, 2, 3].map((item) => (
                  <div key={item} className="border-b border-paper-100 py-4 last:border-0">
                    <Skeleton className="h-5 w-2/3" />
                    <Skeleton className="mt-2 h-3 w-1/3" />
                  </div>
                ))}
              </Card>
            ) : projectsResource.error ? (
              <ErrorState
                error={projectsResource.error}
                title="We could not load the project list"
                onRetry={projectsResource.reload}
              />
            ) : projectsResource.data && projectsResource.data.projects.length === 0 ? (
              <EmptyState
                icon={FileText}
                title="No projects match this view"
                description="Try clearing the search or choosing a different status."
                action={
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setProjectQuery('');
                      setStatusFilter('');
                      setProjectPage(1);
                    }}
                  >
                    Clear filters
                  </Button>
                }
              />
            ) : projectsResource.data ? (
              <Card className="overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[820px] border-collapse text-left">
                    <thead>
                      <tr className="border-b border-paper-200 bg-paper-50/80 text-[10px] uppercase tracking-[0.12em] text-ink-500">
                        <th className="px-5 py-3 font-semibold">Project</th>
                        <th className="px-4 py-3 font-semibold">Client</th>
                        <th className="px-4 py-3 font-semibold">Status</th>
                        <th className="px-4 py-3 font-semibold">Proposals</th>
                        <th className="px-4 py-3 font-semibold">Posted</th>
                        <th className="px-5 py-3 text-right font-semibold">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-paper-100">
                      {projectsResource.data.projects.map((project) => (
                        <tr key={project.id} className="text-sm">
                          <td className="px-5 py-3.5">
                            <Link
                              to={`/projects/${project.id}`}
                              className="font-medium text-navy-900 hover:text-teal-700"
                            >
                              {project.title}
                            </Link>
                            <p className="mt-0.5 text-[11px] text-ink-500">{project.category}</p>
                          </td>
                          <td className="px-4 py-3.5">
                            <p className="text-xs font-medium text-ink-700">
                              {project.client.name}
                            </p>
                            <p className="text-[11px] text-ink-500">
                              {project.client.companyName ?? 'Independent'}
                            </p>
                          </td>
                          <td className="px-4 py-3.5">
                            <ProjectStatusBadge status={project.status} />
                          </td>
                          <td className="px-4 py-3.5 text-xs tabular text-ink-600">
                            {project.proposalCount}
                          </td>
                          <td className="px-4 py-3.5 text-xs text-ink-600">
                            {formatRelative(project.createdAt)}
                          </td>
                          <td className="px-5 py-3.5">
                            <div className="flex items-center justify-end gap-2">
                              <Link
                                to={`/dashboard/projects/${project.id}/proposals`}
                                className={buttonClasses({ variant: 'ghost', size: 'sm' })}
                              >
                                Proposals
                              </Link>
                              {project.status === 'OPEN' || project.status === 'IN_PROGRESS' ? (
                                <Button
                                  variant="danger"
                                  size="sm"
                                  onClick={() => setCancelTarget(project)}
                                >
                                  <Ban aria-hidden="true" size={13} />
                                  Cancel
                                </Button>
                              ) : (
                                <span className="text-[11px] text-ink-500">No action</span>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <Pagination
                  page={projectsResource.data.pagination.page}
                  totalPages={projectsResource.data.pagination.totalPages}
                  total={projectsResource.data.pagination.total}
                  onPageChange={setProjectPage}
                />
              </Card>
            ) : null}
          </div>
        </section>
      ) : null}

      <ConfirmDialog
        open={suspensionTarget !== null}
        title={
          suspensionTarget?.isSuspended
            ? 'Restore this account?'
            : 'Suspend this account?'
        }
        description={
          suspensionTarget?.isSuspended
            ? 'The member will be able to sign in and use the marketplace again immediately.'
            : 'All active sessions will be revoked and the member will not be able to sign in. Existing projects and proposals stay intact.'
        }
        confirmLabel={suspensionTarget?.isSuspended ? 'Restore account' : 'Suspend account'}
        cancelLabel="Keep as is"
        tone={suspensionTarget?.isSuspended ? 'teal' : 'danger'}
        loading={suspending}
        onConfirm={applySuspension}
        onClose={() => setSuspensionTarget(null)}
      >
        {suspensionTarget ? (
          <div className="rounded-xl bg-paper-50 px-4 py-3">
            <p className="text-sm font-semibold text-navy-900">{suspensionTarget.name}</p>
            <p className="mt-0.5 text-xs text-ink-500">{suspensionTarget.email}</p>
          </div>
        ) : null}
      </ConfirmDialog>

      <ConfirmDialog
        open={cancelTarget !== null}
        title="Cancel this project as administrator?"
        description="The project will leave open discovery and the client and assigned freelancer will be notified. This is a moderation action, not a delete."
        confirmLabel="Cancel project"
        cancelLabel="Keep project"
        tone="danger"
        loading={cancelling}
        onConfirm={cancelProject}
        onClose={() => setCancelTarget(null)}
      >
        {cancelTarget ? (
          <div className="rounded-xl bg-paper-50 px-4 py-3">
            <p className="text-sm font-semibold text-navy-900">{cancelTarget.title}</p>
            <p className="mt-0.5 text-xs text-ink-500">
              {cancelTarget.client.name} · {cancelTarget.status}
            </p>
          </div>
        ) : null}
      </ConfirmDialog>
    </div>
  );
}

function OverviewSection({
  resource,
  onOpenUsers,
  onOpenProjects,
}: {
  resource: {
    data: AdminOverview | null;
    error: ApiError | Error | null;
    loading: boolean;
    reload: () => void;
  };
  onOpenUsers: () => void;
  onOpenProjects: () => void;
}) {
  if (resource.loading) {
    return (
      <div className="mt-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((item) => (
            <Card key={item} className="p-5">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="mt-3 h-8 w-16" />
            </Card>
          ))}
        </div>
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <Card className="p-6">
            <Skeleton className="h-6 w-40" />
            <Skeleton className="mt-5 h-16 w-full" />
            <Skeleton className="mt-3 h-16 w-full" />
          </Card>
          <Card className="p-6">
            <Skeleton className="h-6 w-40" />
            <Skeleton className="mt-5 h-16 w-full" />
            <Skeleton className="mt-3 h-16 w-full" />
          </Card>
        </div>
      </div>
    );
  }

  if (resource.error || !resource.data) {
    return (
      <div className="mt-6">
        <ErrorState
          error={resource.error}
          title="We could not load the admin overview"
          onRetry={resource.reload}
        />
      </div>
    );
  }

  const overview = resource.data;

  return (
    <div className="mt-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total members"
          value={overview.counts.users}
          hint={`${overview.counts.freelancers} freelancers · ${overview.counts.clients} clients`}
          icon={Users}
          tone="navy"
        />
        <StatCard
          label="Open projects"
          value={overview.counts.openProjects}
          hint={`${overview.counts.inProgressProjects} in progress`}
          icon={FolderOpen}
          tone="teal"
        />
        <StatCard
          label="Proposals"
          value={overview.counts.proposals}
          hint={`${overview.counts.completedProjects} completed projects`}
          icon={Send}
          tone="amber"
        />
        <StatCard
          label="Suspended accounts"
          value={overview.counts.suspendedUsers}
          hint="Sessions revoked on suspension"
          icon={Ban}
          tone="rose"
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-paper-100 px-5 py-4 sm:px-6">
            <div>
              <h2 className="font-display text-lg font-semibold text-navy-900">Newest members</h2>
              <p className="mt-0.5 text-xs text-ink-500">The five most recent sign-ups.</p>
            </div>
            <button
              type="button"
              onClick={onOpenUsers}
              className="text-xs font-semibold text-teal-700 hover:text-teal-600"
            >
              Manage users
            </button>
          </div>
          {overview.recentUsers.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={UserRound}
                title="No members yet"
                description="New accounts will appear here."
              />
            </div>
          ) : (
            <ul className="divide-y divide-paper-100">
              {overview.recentUsers.map((member) => (
                <li key={member.id} className="flex items-center gap-3 px-5 py-3.5 sm:px-6">
                  <Avatar name={member.name} size={32} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-navy-900">{member.name}</p>
                    <p className="truncate text-[11px] text-ink-500">{member.email}</p>
                  </div>
                  <Badge tone={member.role === 'ADMIN' ? 'navy' : 'muted'}>
                    {ROLE_LABELS[member.role]}
                  </Badge>
                  {member.isSuspended ? <Badge tone="rose">Suspended</Badge> : null}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-paper-100 px-5 py-4 sm:px-6">
            <div>
              <h2 className="font-display text-lg font-semibold text-navy-900">Newest projects</h2>
              <p className="mt-0.5 text-xs text-ink-500">The five most recently posted briefs.</p>
            </div>
            <button
              type="button"
              onClick={onOpenProjects}
              className="text-xs font-semibold text-teal-700 hover:text-teal-600"
            >
              Manage projects
            </button>
          </div>
          {overview.recentProjects.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={Inbox}
                title="No projects yet"
                description="Published briefs will appear here."
              />
            </div>
          ) : (
            <ul className="divide-y divide-paper-100">
              {overview.recentProjects.map((project) => (
                <li key={project.id} className="px-5 py-3.5 sm:px-6">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        to={`/projects/${project.id}`}
                        className="block truncate text-sm font-medium text-navy-900 hover:text-teal-700"
                      >
                        {project.title}
                      </Link>
                      <p className="mt-0.5 text-[11px] text-ink-500">
                        {project.client.name} · {formatDate(project.createdAt)}
                      </p>
                    </div>
                    <ProjectStatusBadge status={project.status} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-paper-200 bg-paper-50 p-5">
        <div className="flex items-start gap-3">
          <ShieldCheck aria-hidden="true" size={19} className="mt-0.5 text-teal-700" />
          <div>
            <p className="text-sm font-semibold text-navy-900">Moderate with care</p>
            <p className="mt-0.5 text-xs leading-5 text-ink-600">
              Suspension revokes sessions but preserves history. Cancelling a project notifies both
              sides and removes it from discovery. Neither action deletes records.
            </p>
          </div>
        </div>
        <Link to="/projects" className={buttonClasses({ variant: 'secondary', size: 'sm' })}>
          View public marketplace
          <ArrowRight aria-hidden="true" size={13} />
        </Link>
      </div>
    </div>
  );
}
