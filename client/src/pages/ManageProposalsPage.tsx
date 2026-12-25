import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  FileText,
  Inbox,
  MessageSquare,
  PencilLine,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useAsyncData } from '../hooks/useAsyncData';
import { useToast } from '../context/ToastContext';
import { chatApi, projectsApi, proposalsApi } from '../lib/endpoints';
import { formatBudget, pluralize } from '../lib/format';
import type { Proposal, ProposalStatus } from '../lib/types';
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
import { ProposalCard } from '../components/ProposalCard';
import { ConfirmDialog } from '../components/ui/Dialog';

type Filter = 'ALL' | ProposalStatus;

const FILTERS: Array<{ value: Filter; label: string }> = [
  { value: 'ALL', label: 'All' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'ACCEPTED', label: 'Accepted' },
  { value: 'REJECTED', label: 'Not selected' },
  { value: 'WITHDRAWN', label: 'Withdrawn' },
];

type Decision = { type: 'accept' | 'reject'; proposal: Proposal };

export function ManageProposalsPage() {
  const { projectId = '' } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [openingChatId, setOpeningChatId] = useState<string | null>(null);
  const resource = useAsyncData(
    async () => {
      const [projectResponse, proposalResponse] = await Promise.all([
        projectsApi.get(projectId),
        projectsApi.proposals(projectId),
      ]);
      return {
        project: projectResponse.project,
        proposals: proposalResponse.proposals,
      };
    },
    `manage-proposals:${projectId}`,
  );
  const [filter, setFilter] = useState<Filter>('ALL');
  const [decision, setDecision] = useState<Decision | null>(null);
  const [deciding, setDeciding] = useState(false);

  const project = resource.data?.project ?? null;
  const proposals = resource.data?.proposals ?? [];

  const counts = useMemo(() => {
    const next: Record<Filter, number> = {
      ALL: proposals.length,
      PENDING: 0,
      ACCEPTED: 0,
      REJECTED: 0,
      WITHDRAWN: 0,
    };
    for (const proposal of proposals) next[proposal.status] += 1;
    return next;
  }, [proposals]);

  const filtered = useMemo(
    () => proposals.filter((proposal) => filter === 'ALL' || proposal.status === filter),
    [proposals, filter],
  );

  async function handleOpenChat(proposalId: string) {
    setOpeningChatId(proposalId);
    try {
      const response = await chatApi.openForProposal(proposalId);
      navigate(`/inbox/${response.conversation.id}`);
    } catch (error) {
      toast({
        title: 'Could not open chat',
        description: error instanceof Error ? error.message : undefined,
        tone: 'error',
      });
    } finally {
      setOpeningChatId(null);
    }
  }

  async function confirmDecision() {
    if (!decision) return;
    setDeciding(true);
    try {
      if (decision.type === 'accept') {
        await proposalsApi.accept(decision.proposal.id);
        toast({
          title: 'Proposal accepted',
          description:
            'The freelancer is assigned, other pending proposals are closed, and the project is now in progress.',
          tone: 'success',
        });
      } else {
        await proposalsApi.reject(decision.proposal.id);
        toast({
          title: 'Proposal declined',
          description: 'The freelancer has been notified. The project remains open for others.',
          tone: 'success',
        });
      }
      setDecision(null);
      resource.reload();
      window.dispatchEvent(new Event('handshake:notifications-changed'));
    } catch (error) {
      toast({
        title: decision.type === 'accept' ? 'Could not accept the proposal' : 'Could not decline the proposal',
        description: error instanceof Error ? error.message : undefined,
        tone: 'error',
      });
    } finally {
      setDeciding(false);
    }
  }

  if (resource.error?.isNotFound) {
    return (
      <div className="container-handshake py-16">
        <Card className="mx-auto max-w-lg p-8 text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-paper-100 text-ink-500">
            <FileText aria-hidden="true" size={24} />
          </span>
          <h1 className="mt-4 font-display text-2xl font-semibold text-navy-900">
            Project not found
          </h1>
          <p className="mt-2 text-sm leading-6 text-ink-600">
            The project may have been removed, or the link is incorrect.
          </p>
          <Link to="/dashboard/projects" className={buttonClasses({ className: 'mt-6' })}>
            Back to your projects
          </Link>
        </Card>
      </div>
    );
  }

  if (resource.loading) {
    return (
      <div className="container-handshake">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="mt-4 h-9 w-2/3 max-w-xl" />
        <Skeleton className="mt-3 h-4 w-80" />
        <div className="mt-7 space-y-4">
          {[0, 1, 2].map((item) => (
            <Card key={item} className="p-6">
              <Skeleton className="h-10 w-44" />
              <Skeleton className="mt-4 h-4 w-3/4" />
              <Skeleton className="mt-2 h-4 w-full" />
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (resource.error || !project) {
    return (
      <div className="container-handshake py-10">
        <ErrorState
          error={resource.error}
          title="We could not load this project's proposals"
          onRetry={resource.reload}
        />
      </div>
    );
  }

  const canDecide = project.status === 'OPEN';

  return (
    <div className="container-handshake">
      <Link
        to={`/projects/${project.id}`}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-500 transition hover:text-navy-900"
      >
        <ArrowLeft aria-hidden="true" size={15} />
        Back to project
      </Link>

      <div className="mt-5">
        <PageHeader
          eyebrow="Proposal review"
          title={project.title}
          description="Read every proposal in full before deciding. Accepting one assigns the freelancer immediately and closes the project to everyone else."
          actions={
            <>
              <ProjectStatusBadge status={project.status} />
              {project.status === 'OPEN' ? (
                <Link
                  to={`/dashboard/projects/${project.id}/edit`}
                  className={buttonClasses({ variant: 'secondary', size: 'sm' })}
                >
                  <PencilLine aria-hidden="true" size={14} />
                  Edit brief
                </Link>
              ) : null}
            </>
          }
        >
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl bg-paper-50 px-4 py-3">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-500">
                Budget
              </p>
              <p className="mt-1 text-sm font-semibold tabular text-ink-900">
                {formatBudget(project.budgetMinCents, project.budgetMaxCents, project.currency)}
              </p>
            </div>
            <div className="rounded-xl bg-paper-50 px-4 py-3">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-500">
                Proposals
              </p>
              <p className="mt-1 text-sm font-semibold tabular text-ink-900">
                {pluralize(project.proposalCount, 'proposal')}
              </p>
            </div>
            <div className="rounded-xl bg-paper-50 px-4 py-3">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-500">
                Category
              </p>
              <p className="mt-1 text-sm font-semibold text-ink-900">{project.category}</p>
            </div>
            <div className="rounded-xl bg-paper-50 px-4 py-3">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-500">
                Decision
              </p>
              <p className="mt-1 text-sm font-semibold text-ink-900">
                {project.status === 'OPEN'
                  ? 'Open for review'
                  : project.assignedFreelancer
                    ? `Assigned to ${project.assignedFreelancer.name}`
                    : 'Closed'}
              </p>
            </div>
          </div>
        </PageHeader>
      </div>

      {canDecide ? (
        <div className="mt-5 flex items-start gap-3 rounded-2xl border border-amber-100 bg-amber-50 px-4 py-3.5 text-xs leading-5 text-amber-800">
          <ShieldCheck aria-hidden="true" size={17} className="mt-0.5 shrink-0" />
          <p>
            <strong className="font-semibold">Accepting is final.</strong> The selected freelancer
            is assigned, all other pending proposals are declined, and the project moves to{' '}
            <em>In progress</em> in one transaction. Decline only after you are sure you do not want
            to work with that freelancer.
          </p>
        </div>
      ) : !canDecide && project.status === 'IN_PROGRESS' ? (
        <div className="mt-5 flex items-start gap-3 rounded-2xl border border-teal-100 bg-teal-50 px-4 py-3.5 text-xs leading-5 text-teal-800">
          <CheckCircle2 aria-hidden="true" size={17} className="mt-0.5 shrink-0" />
          <p>
            This project is in progress
            {project.assignedFreelancer ? ` with ${project.assignedFreelancer.name}` : ''}. The
            proposal decision is locked. Mark the project complete from its detail page when the
            work is finished.
          </p>
        </div>
      ) : null}

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Tabs
          items={FILTERS.map((item) => ({
            value: item.value,
            label: item.label,
            count: counts[item.value],
          }))}
          value={filter}
          onChange={setFilter}
          label="Filter proposals by status"
        />
      </div>

      <div className="mt-5">
        {proposals.length === 0 ? (
          <EmptyState
            icon={Inbox}
            title="No proposals yet"
            description="Freelancers will appear here when they apply. You can share the project link to invite the right people."
            action={
              <Link
                to={`/projects/${project.id}`}
                className={buttonClasses({ variant: 'secondary', size: 'sm' })}
              >
                View public brief
              </Link>
            }
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={Inbox}
            title="No proposals in this status"
            description="Choose another status to see the rest of the submissions."
            action={
              <button
                type="button"
                className={buttonClasses({ variant: 'secondary', size: 'sm' })}
                onClick={() => setFilter('ALL')}
              >
                Show all proposals
              </button>
            }
          />
        ) : (
          <div className="space-y-4">
            {filtered.map((proposal) => (
              <ProposalCard
                key={proposal.id}
                proposal={proposal}
                defaultExpanded={proposal.status === 'PENDING'}
                actions={
                  <>
                    {(proposal.status === 'PENDING' || proposal.status === 'ACCEPTED') && canDecide ? (
                      <button
                        type="button"
                        disabled={openingChatId === proposal.id}
                        onClick={() => handleOpenChat(proposal.id)}
                        className={buttonClasses({ variant: 'secondary', size: 'sm' })}
                      >
                        <MessageSquare aria-hidden="true" size={14} />
                        Message
                      </button>
                    ) : null}
                    {proposal.status === 'PENDING' && canDecide ? (
                      <>
                        <Badge tone="amber">Your decision</Badge>
                        <button
                          type="button"
                          onClick={() => setDecision({ type: 'reject', proposal })}
                          className={buttonClasses({ variant: 'secondary', size: 'sm' })}
                        >
                          <XCircle aria-hidden="true" size={14} />
                          Decline
                        </button>
                        <button
                          type="button"
                          onClick={() => setDecision({ type: 'accept', proposal })}
                          className={buttonClasses({ variant: 'teal', size: 'sm' })}
                        >
                          <CheckCircle2 aria-hidden="true" size={14} />
                          Accept proposal
                        </button>
                      </>
                    ) : proposal.status === 'ACCEPTED' ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700">
                        <CheckCircle2 aria-hidden="true" size={14} />
                        Freelancer assigned to this project
                      </span>
                    ) : (
                      <span className="text-[11px] text-ink-500">
                        This proposal is no longer actionable.
                      </span>
                    )}
                  </>
                }
              />
            ))}
            <p className="pt-1 text-xs text-ink-500">
              {filtered.length} of {pluralize(proposals.length, 'proposal')} shown.
            </p>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={decision !== null}
        title={decision?.type === 'accept' ? 'Accept this proposal?' : 'Decline this proposal?'}
        description={
          decision?.type === 'accept'
            ? 'The freelancer will be assigned, every other pending proposal will be declined, and the project will move to In progress. This cannot be undone from the dashboard.'
            : 'The freelancer will be notified. The project stays open and you can still accept another proposal.'
        }
        confirmLabel={decision?.type === 'accept' ? 'Accept and assign' : 'Decline proposal'}
        cancelLabel={decision?.type === 'accept' ? 'Keep reviewing' : 'Keep proposal'}
        tone={decision?.type === 'accept' ? 'teal' : 'danger'}
        loading={deciding}
        onConfirm={confirmDecision}
        onClose={() => setDecision(null)}
      >
        {decision ? (
          <div className="rounded-xl bg-paper-50 px-4 py-3">
            <p className="text-sm font-semibold text-navy-900">{decision.proposal.freelancer.name}</p>
            <p className="mt-0.5 text-xs text-ink-500">
              Bid {formatBudget(decision.proposal.bidAmountCents, decision.proposal.bidAmountCents, project.currency)} ·{' '}
              {pluralize(decision.proposal.estimatedDays, 'day')}
            </p>
          </div>
        ) : null}
      </ConfirmDialog>
    </div>
  );
}
