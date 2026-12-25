import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Compass, MessageSquare, Send, Undo2 } from 'lucide-react';
import { useAsyncData } from '../hooks/useAsyncData';
import { useToast } from '../context/ToastContext';
import { chatApi, proposalsApi, usersApi } from '../lib/endpoints';
import { formatRelative, pluralize } from '../lib/format';
import type { Proposal, ProposalStatus } from '../lib/types';
import {
  buttonClasses,
  Card,
  EmptyState,
  ErrorState,
  PageHeader,
  Skeleton,
  Tabs,
} from '../components/ui';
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

export function MyProposalsPage() {
  const navigate = useNavigate();
  const resource = useAsyncData(async () => (await usersApi.myProposals()).proposals, 'my-proposals');
  const { toast } = useToast();
  const [openingChatId, setOpeningChatId] = useState<string | null>(null);
  const proposals = resource.data ?? [];
  const [filter, setFilter] = useState<Filter>('ALL');
  const [withdrawTarget, setWithdrawTarget] = useState<Proposal | null>(null);
  const [withdrawing, setWithdrawing] = useState(false);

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

  async function withdraw() {
    if (!withdrawTarget) return;
    setWithdrawing(true);
    try {
      await proposalsApi.withdraw(withdrawTarget.id);
      toast({ title: 'Proposal withdrawn', tone: 'success' });
      setWithdrawTarget(null);
      resource.reload();
    } catch (error) {
      toast({
        title: 'Could not withdraw the proposal',
        description: error instanceof Error ? error.message : undefined,
        tone: 'error',
      });
    } finally {
      setWithdrawing(false);
    }
  }

  return (
    <div className="container-handshake">
      <PageHeader
        eyebrow="Freelancer workspace"
        title="Your proposals"
        description="Every proposal you have sent, with its current decision. Withdraw anything that is still pending if your availability changes."
        actions={
          <Link to="/projects" className={buttonClasses({})}>
            <Compass aria-hidden="true" size={16} />
            Find work
          </Link>
        }
      />

      <div className="mt-6">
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
        {resource.loading ? (
          <div className="space-y-4">
            {[0, 1, 2].map((item) => (
              <Card key={item} className="p-5 sm:p-6">
                <Skeleton className="h-10 w-44" />
                <Skeleton className="mt-4 h-4 w-3/4" />
                <Skeleton className="mt-2 h-4 w-full" />
                <Skeleton className="mt-2 h-4 w-5/6" />
              </Card>
            ))}
          </div>
        ) : resource.error ? (
          <ErrorState
            error={resource.error}
            title="We could not load your proposals"
            onRetry={resource.reload}
          />
        ) : proposals.length === 0 ? (
          <EmptyState
            icon={Send}
            title="You have not sent a proposal yet"
            description="Find a brief that matches your skills, read it closely, and make a specific case. The assistant can draft a starting point from the real project."
            action={
              <Link to="/projects" className={buttonClasses({ size: 'sm' })}>
                Browse open projects
                <ArrowRight aria-hidden="true" size={14} />
              </Link>
            }
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={Send}
            title="No proposals in this status"
            description="Choose another status to see the rest of your submissions."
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
                showProject
                actions={
                  <>
                    <Link
                      to={`/projects/${proposal.project.id}`}
                      className={buttonClasses({ variant: 'secondary', size: 'sm' })}
                    >
                      View project
                    </Link>
                    {proposal.status === 'PENDING' || proposal.status === 'ACCEPTED' ? (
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
                    {proposal.status === 'PENDING' ? (
                      <button
                        type="button"
                        onClick={() => setWithdrawTarget(proposal)}
                        className={buttonClasses({ variant: 'ghost', size: 'sm' })}
                      >
                        <Undo2 aria-hidden="true" size={13} />
                        Withdraw
                      </button>
                    ) : null}
                    {proposal.status === 'ACCEPTED' ? (
                      <span className="text-[11px] text-ink-500">
                        Accepted {formatRelative(proposal.updatedAt)}
                      </span>
                    ) : null}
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
        open={withdrawTarget !== null}
        title="Withdraw this proposal?"
        description="The client will no longer be able to accept it, and you cannot submit another proposal to the same project."
        confirmLabel="Withdraw proposal"
        cancelLabel="Keep proposal"
        tone="danger"
        loading={withdrawing}
        onConfirm={withdraw}
        onClose={() => setWithdrawTarget(null)}
      >
        {withdrawTarget ? (
          <p className="rounded-xl bg-paper-50 px-4 py-3 text-sm font-medium text-ink-700">
            {withdrawTarget.project.title}
          </p>
        ) : null}
      </ConfirmDialog>
    </div>
  );
}
