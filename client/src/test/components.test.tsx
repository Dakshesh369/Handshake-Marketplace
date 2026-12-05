import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { ProjectCard } from '../components/ProjectCard';
import { SkillPicker } from '../components/SkillPicker';
import { ProjectStatusBadge, ProposalStatusBadge } from '../components/StatusBadge';
import type { ProjectCard as ProjectCardType, Skill } from '../lib/types';

const project: ProjectCardType = {
  id: 'project-1',
  title: 'Design a booking flow for a boutique hotel',
  description:
    'We need a calmer booking experience with fewer steps and a clearer mobile summary.',
  category: 'UI/UX Design',
  budgetMinCents: 200_000,
  budgetMaxCents: 450_000,
  currency: 'USD',
  deadline: '2026-12-20T00:00:00.000Z',
  status: 'OPEN',
  createdAt: '2026-11-25T10:00:00.000Z',
  updatedAt: '2026-11-26T10:00:00.000Z',
  completedAt: null,
  proposalCount: 3,
  client: {
    id: 'client-1',
    name: 'Maya Chen',
    avatarUrl: null,
    companyName: 'Northwind Studio',
  },
  skills: [
    { id: 'skill-1', name: 'Product design', slug: 'product-design' },
    { id: 'skill-2', name: 'Figma', slug: 'figma' },
  ],
  assignedFreelancer: null,
};

const skills: Skill[] = [
  { id: 'skill-1', name: 'React', slug: 'react' },
  { id: 'skill-2', name: 'TypeScript', slug: 'typescript' },
  { id: 'skill-3', name: 'Node.js', slug: 'node-js' },
  { id: 'skill-4', name: 'Figma', slug: 'figma' },
];

function SkillPickerHarness() {
  const [value, setValue] = useState<string[]>([]);
  return (
    <SkillPicker
      skills={skills}
      value={value}
      onChange={setValue}
      max={2}
      label="Skills"
    />
  );
}

describe('ProjectCard', () => {
  it('links to the project and renders budget, status, client, and skills', () => {
    render(
      <MemoryRouter>
        <ProjectCard project={project} />
      </MemoryRouter>,
    );

    const link = screen.getByRole('link', { name: /Design a booking flow for a boutique hotel/i });
    expect(link).toHaveAttribute('href', '/projects/project-1');
    expect(screen.getByText('$2,000 – $4,500')).toBeInTheDocument();
    expect(screen.getByText('Open')).toBeInTheDocument();
    expect(screen.getByText('Northwind Studio')).toBeInTheDocument();
    expect(screen.getByText('Product design')).toBeInTheDocument();
    expect(screen.getByText('Figma')).toBeInTheDocument();
    expect(screen.getByText('3 proposals')).toBeInTheDocument();
  });
});

describe('SkillPicker', () => {
  it('selects, removes, and enforces the maximum number of skills', async () => {
    const user = userEvent.setup();
    render(<SkillPickerHarness />);

    await user.click(screen.getByRole('button', { name: 'React' }));
    expect(screen.getByRole('button', { name: 'Remove React' })).toBeInTheDocument();
    expect(screen.getByText('1/2 selected')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'TypeScript' }));
    expect(screen.getByText('2/2 selected')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Node.js' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Figma' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Remove React' }));
    expect(screen.getByText('1/2 selected')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'React' })).toBeEnabled();
  });
});

describe('status badges', () => {
  it('uses readable labels for project and proposal statuses', () => {
    render(
      <div>
        <ProjectStatusBadge status="IN_PROGRESS" />
        <ProposalStatusBadge status="REJECTED" />
      </div>,
    );
    expect(screen.getByText('In progress')).toBeInTheDocument();
    expect(screen.getByText('Not selected')).toBeInTheDocument();
  });
});
