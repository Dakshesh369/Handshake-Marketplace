import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { CalendarClock, ChevronDown, ChevronUp, Wallet } from 'lucide-react';
import type { Proposal } from '../lib/types';
import { formatDate, formatMoney, formatRelative, pluralize, truncate } from '../lib/format';
import { Avatar, Card } from './ui';
import { ProposalStatusBadge } from './StatusBadge';

export function ProposalCard({
  proposal,
  showProject = false,
  actions,
  defaultExpanded = false,
}: {
  proposal: Proposal;
  showProject?: boolean;
  actions?: ReactNode;
  defaultExpanded?: boolean;
}) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const letter = proposal.coverLetter;
  const needsToggle = letter.length > 420;
  const shown = expanded || !needsToggle ? letter : `${truncate(letter, 420)}`;

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar name={proposal.freelancer.name} src={proposal.freelancer.avatarUrl} size={44} />
          <div className="min-w-0">
            <Link
              to={`/freelancers/${proposal.freelancer.id}`}
              className="font-display text-base font-semibold text-navy-900 hover:text-teal-700"
            >
              {proposal.freelancer.name}
            </Link>
            <p className="truncate text-xs text-ink-500">
              {proposal.freelancer.title ??
                proposal.freelancer.headline ??
                'Freelancer on Handshake'}
            </p>
          </div>
        </div>
        <ProposalStatusBadge status={proposal.status} />
      </div>

      {showProject ? (
        <Link
          to={`/projects/${proposal.project.id}`}
          className="mt-4 block text-sm font-medium text-ink-700 hover:text-teal-700"
        >
          {proposal.project.title}
        </Link>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-ink-600">
        <span className="inline-flex items-center gap-1.5">
          <Wallet aria-hidden="true" size={13} className="text-teal-600" />
          <strong className="font-semibold tabular text-ink-900">
            {formatMoney(proposal.bidAmountCents, proposal.project.currency)}
          </strong>{' '}
          bid
        </span>
        <span className="inline-flex items-center gap-1.5">
          <CalendarClock aria-hidden="true" size={13} className="text-teal-600" />
          {pluralize(proposal.estimatedDays, 'day')}
        </span>
        <span>Submitted {formatRelative(proposal.createdAt)}</span>
      </div>

      <div className="mt-4 rounded-xl bg-paper-50 px-4 py-3">
        <p className="whitespace-pre-line text-sm leading-6 text-ink-700">{shown}</p>
        {needsToggle ? (
          <button
            type="button"
            onClick={() => setExpanded((value) => !value)}
            className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-600"
            aria-expanded={expanded}
          >
            {expanded ? (
              <>
                Show less <ChevronUp aria-hidden="true" size={13} />
              </>
            ) : (
              <>
                Read full proposal <ChevronDown aria-hidden="true" size={13} />
              </>
            )}
          </button>
        ) : null}
      </div>

      {proposal.freelancer.skills.length > 0 ? (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {proposal.freelancer.skills.slice(0, 8).map((skill) => (
            <span
              key={skill.id}
              className="rounded-full bg-paper-100 px-2 py-0.5 text-[11px] font-medium text-ink-600"
            >
              {skill.name}
            </span>
          ))}
        </div>
      ) : null}

      {actions ? (
        <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-paper-100 pt-4">
          {actions}
        </div>
      ) : null}

      <p className="mt-3 text-[11px] text-ink-500 sm:hidden">
        Submitted {formatDate(proposal.createdAt)}
      </p>
    </Card>
  );
}
