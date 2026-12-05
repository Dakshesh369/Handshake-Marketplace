import { Badge } from './ui';
import { PROJECT_STATUS, PROPOSAL_STATUS } from '../lib/format';
import type { ProjectStatus, ProposalStatus } from '../lib/types';

export function ProjectStatusBadge({ status }: { status: ProjectStatus }) {
  const meta = PROJECT_STATUS[status];
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}

export function ProposalStatusBadge({ status }: { status: ProposalStatus }) {
  const meta = PROPOSAL_STATUS[status];
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}
