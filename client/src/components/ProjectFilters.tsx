import { useEffect, useState, type FormEvent } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import type { Skill } from '../lib/types';
import { PROJECT_CATEGORIES, SORT_OPTIONS, type SortOption } from '../lib/content';
import { Button, Select } from './ui';
import { SkillPicker } from './SkillPicker';

export interface ProjectFilterState {
  q: string;
  category: string;
  skills: string[];
  budgetMin: string;
  budgetMax: string;
  sort: SortOption;
}

export const EMPTY_FILTERS: ProjectFilterState = {
  q: '',
  category: '',
  skills: [],
  budgetMin: '',
  budgetMax: '',
  sort: 'newest',
};

export function countActiveFilters(filters: ProjectFilterState): number {
  return [
    filters.q.trim() !== '',
    filters.category !== '',
    filters.skills.length > 0,
    filters.budgetMin !== '' || filters.budgetMax !== '',
    filters.sort !== 'newest',
  ].filter(Boolean).length;
}

export function ProjectFilters({
  filters,
  skills,
  resultCount,
  loading = false,
  onChange,
  onClear,
}: {
  filters: ProjectFilterState;
  skills: Skill[];
  resultCount?: number;
  loading?: boolean;
  onChange: (patch: Partial<ProjectFilterState>) => void;
  onClear: () => void;
}) {
  const [search, setSearch] = useState(filters.q);
  const [expanded, setExpanded] = useState(
    Boolean(filters.skills.length || filters.budgetMin || filters.budgetMax),
  );
  const [budgetMin, setBudgetMin] = useState(filters.budgetMin);
  const [budgetMax, setBudgetMax] = useState(filters.budgetMax);
  const [budgetError, setBudgetError] = useState('');

  useEffect(() => setSearch(filters.q), [filters.q]);
  useEffect(() => setBudgetMin(filters.budgetMin), [filters.budgetMin]);
  useEffect(() => setBudgetMax(filters.budgetMax), [filters.budgetMax]);

  const activeCount = countActiveFilters(filters);

  function applySearch(event: FormEvent) {
    event.preventDefault();
    onChange({ q: search.trim() });
  }

  function applyBudget(event: FormEvent) {
    event.preventDefault();
    const min = Number(budgetMin || 0);
    const max = Number(budgetMax || 0);
    if (budgetMin && budgetMax && max < min) {
      setBudgetError('Maximum budget must be at least the minimum.');
      return;
    }
    setBudgetError('');
    onChange({ budgetMin, budgetMax });
  }

  function clearAll() {
    setSearch('');
    setBudgetMin('');
    setBudgetMax('');
    setBudgetError('');
    setExpanded(false);
    onClear();
  }

  return (
    <div className="rounded-2xl border border-paper-200 bg-white p-4 shadow-card sm:p-5">
      <form onSubmit={applySearch} className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search
            aria-hidden="true"
            size={16}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-500"
          />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search projects, skills, or outcomes"
            aria-label="Search projects"
            className="h-11 w-full rounded-xl border border-paper-200 bg-white pl-10 pr-3.5 text-sm text-ink-900 placeholder:text-ink-500/70 transition focus:border-teal-500 focus:outline-none focus:ring-[3px] focus:ring-teal-500/20"
          />
        </div>
        <div className="flex gap-2">
          <Button type="submit" variant="primary" className="flex-1 sm:flex-none">
            Search
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={() => setExpanded((value) => !value)}
            aria-expanded={expanded}
            aria-controls="project-advanced-filters"
          >
            <SlidersHorizontal aria-hidden="true" size={16} />
            Filters
            {activeCount > 0 ? (
              <span className="grid h-5 min-w-5 place-items-center rounded-full bg-teal-600 px-1 text-[10px] font-bold text-white">
                {activeCount}
              </span>
            ) : null}
          </Button>
        </div>
      </form>

      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto]">
        <Select
          label="Category"
          value={filters.category}
          onChange={(event) => onChange({ category: event.target.value })}
          options={[
            { value: '', label: 'All categories' },
            ...PROJECT_CATEGORIES.map((category) => ({ value: category, label: category })),
          ]}
        />
        <Select
          label="Sort by"
          value={filters.sort}
          onChange={(event) => onChange({ sort: event.target.value as SortOption })}
          options={SORT_OPTIONS.map((option) => ({ value: option.value, label: option.label }))}
        />
        <div className="flex items-end justify-between gap-3 pb-0.5 sm:col-span-2 lg:col-span-1">
          <p className="text-xs text-ink-500" aria-live="polite">
            {resultCount !== undefined
              ? loading
                ? 'Searching…'
                : `${resultCount} ${resultCount === 1 ? 'project' : 'projects'} found`
              : null}
          </p>
          {activeCount > 0 ? (
            <Button variant="ghost" size="sm" onClick={clearAll} className="shrink-0">
              <X aria-hidden="true" size={14} />
              Clear
            </Button>
          ) : null}
        </div>
      </div>

      {expanded ? (
        <div
          id="project-advanced-filters"
          className="mt-4 grid gap-4 border-t border-paper-100 pt-4 lg:grid-cols-[1.4fr_1fr]"
        >
          <SkillPicker
            skills={skills}
            value={filters.skills}
            onChange={(skillsSelected) => onChange({ skills: skillsSelected })}
            label="Filter by skills"
            compact
            hint="Projects matching any selected skill are shown."
          />
          <form onSubmit={applyBudget} className="flex flex-col gap-2">
            <span className="text-sm font-semibold text-ink-900">Budget range</span>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-ink-500">
                  $
                </span>
                <input
                  inputMode="numeric"
                  value={budgetMin}
                  onChange={(event) => setBudgetMin(event.target.value.replace(/[^\d]/g, ''))}
                  placeholder="Min"
                  aria-label="Minimum budget in dollars"
                  className="h-10 w-full rounded-xl border border-paper-200 bg-white pl-7 pr-2 text-sm focus:border-teal-500 focus:outline-none focus:ring-[3px] focus:ring-teal-500/20"
                />
              </div>
              <span className="text-xs text-ink-500">to</span>
              <div className="relative flex-1">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-ink-500">
                  $
                </span>
                <input
                  inputMode="numeric"
                  value={budgetMax}
                  onChange={(event) => setBudgetMax(event.target.value.replace(/[^\d]/g, ''))}
                  placeholder="Max"
                  aria-label="Maximum budget in dollars"
                  className="h-10 w-full rounded-xl border border-paper-200 bg-white pl-7 pr-2 text-sm focus:border-teal-500 focus:outline-none focus:ring-[3px] focus:ring-teal-500/20"
                />
              </div>
              <Button type="submit" variant="secondary" size="sm">
                Apply
              </Button>
            </div>
            {budgetError ? <p className="text-xs font-medium text-rose-600">{budgetError}</p> : null}
            <p className="text-xs leading-5 text-ink-500">
              Projects whose budget overlaps your range are included.
            </p>
          </form>
        </div>
      ) : null}
    </div>
  );
}
