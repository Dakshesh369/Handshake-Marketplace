import { Link, useSearchParams } from 'react-router-dom';
import { Compass, Plus, SearchX } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useAsyncData } from '../hooks/useAsyncData';
import { projectsApi, publicApi } from '../lib/endpoints';
import { PROJECT_CATEGORIES, type SortOption } from '../lib/content';
import { ProjectFilters, type ProjectFilterState } from '../components/ProjectFilters';
import { ProjectCard, ProjectCardSkeleton } from '../components/ProjectCard';
import {
  buttonClasses,
  EmptyState,
  ErrorState,
  PageHeader,
  Pagination,
} from '../components/ui';

function validCategory(value: string | null): string {
  return value && PROJECT_CATEGORIES.includes(value as (typeof PROJECT_CATEGORIES)[number])
    ? value
    : '';
}

function validSort(value: string | null): SortOption {
  return value === 'budget_desc' || value === 'budget_asc' || value === 'deadline'
    ? value
    : 'newest';
}

function parseFilters(params: URLSearchParams): ProjectFilterState {
  return {
    q: params.get('q') ?? '',
    category: validCategory(params.get('category')),
    skills: (params.get('skills') ?? '').split(',').filter(Boolean),
    budgetMin: /^\d+$/.test(params.get('min') ?? '') ? (params.get('min') ?? '') : '',
    budgetMax: /^\d+$/.test(params.get('max') ?? '') ? (params.get('max') ?? '') : '',
    sort: validSort(params.get('sort')),
  };
}

function positiveInt(value: string | null, fallback: number): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

export function ProjectsPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = parseFilters(searchParams);
  const page = positiveInt(searchParams.get('page'), 1);
  const queryString = searchParams.toString();

  const skills = useAsyncData(async () => (await publicApi.skills()).skills, 'skill-catalog');
  const projects = useAsyncData(async () => {
    const response = await projectsApi.list({
      q: filters.q || undefined,
      category: filters.category || undefined,
      skills: filters.skills,
      budgetMinCents: filters.budgetMin ? Math.round(Number(filters.budgetMin) * 100) : undefined,
      budgetMaxCents: filters.budgetMax ? Math.round(Number(filters.budgetMax) * 100) : undefined,
      sort: filters.sort,
      page,
      pageSize: 9,
    });
    return response;
  }, `projects:${queryString}`);

  function updateFilters(patch: Partial<ProjectFilterState>) {
    const next = new URLSearchParams(searchParams);
    if ('q' in patch) {
      if (patch.q) next.set('q', patch.q);
      else next.delete('q');
    }
    if ('category' in patch) {
      if (patch.category) next.set('category', patch.category);
      else next.delete('category');
    }
    if ('skills' in patch) {
      if (patch.skills && patch.skills.length > 0) next.set('skills', patch.skills.join(','));
      else next.delete('skills');
    }
    if ('budgetMin' in patch) {
      if (patch.budgetMin) next.set('min', patch.budgetMin);
      else next.delete('min');
    }
    if ('budgetMax' in patch) {
      if (patch.budgetMax) next.set('max', patch.budgetMax);
      else next.delete('max');
    }
    if ('sort' in patch) {
      if (patch.sort && patch.sort !== 'newest') next.set('sort', patch.sort);
      else next.delete('sort');
    }
    next.delete('page');
    setSearchParams(next);
  }

  function clearFilters() {
    setSearchParams(new URLSearchParams());
  }

  function goToPage(nextPage: number) {
    const next = new URLSearchParams(searchParams);
    if (nextPage <= 1) next.delete('page');
    else next.set('page', String(nextPage));
    setSearchParams(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const primaryAction =
    user?.role === 'CLIENT' ? (
      <Link to="/dashboard/projects/new" className={buttonClasses({ size: 'md' })}>
        <Plus aria-hidden="true" size={16} />
        Post a project
      </Link>
    ) : user?.role === 'FREELANCER' ? (
      <Link to="/dashboard/proposals" className={buttonClasses({ variant: 'secondary', size: 'md' })}>
        My proposals
      </Link>
    ) : (
      <Link to="/register?role=FREELANCER" className={buttonClasses({ size: 'md' })}>
        Join to propose
      </Link>
    );

  return (
    <div className="container-handshake">
      <PageHeader
        eyebrow="Marketplace"
        title="Find work worth your attention"
        description="Every project below is open and accepting proposals. Filter by the skills, budget, and timeline that actually fit."
        actions={primaryAction}
      />

      <div className="mt-6">
        <ProjectFilters
          filters={filters}
          skills={skills.data ?? []}
          resultCount={projects.data?.pagination.total}
          loading={projects.loading}
          onChange={updateFilters}
          onClear={clearFilters}
        />
      </div>

      <div className="mt-8">
        {projects.error ? (
          <ErrorState
            error={projects.error}
            title="We could not load projects"
            onRetry={projects.reload}
          />
        ) : projects.loading ? (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((item) => (
              <ProjectCardSkeleton key={item} />
            ))}
          </div>
        ) : projects.data && projects.data.projects.length > 0 ? (
          <>
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {projects.data.projects.map((project) => (
                <ProjectCard key={project.id} project={project} />
              ))}
            </div>
            <Pagination
              page={projects.data.pagination.page}
              totalPages={projects.data.pagination.totalPages}
              total={projects.data.pagination.total}
              onPageChange={goToPage}
            />
          </>
        ) : (
          <EmptyState
            icon={filters.q || filters.category || filters.skills.length ? SearchX : Compass}
            title={
              filters.q || filters.category || filters.skills.length
                ? 'No projects match those filters'
                : 'No open projects right now'
            }
            description={
              filters.q || filters.category || filters.skills.length
                ? 'Try a broader search, remove a skill, or widen the budget range.'
                : 'New briefs appear here as soon as clients publish them. Check back shortly.'
            }
            action={
              <div className="flex flex-wrap justify-center gap-2">
                {filters.q || filters.category || filters.skills.length || filters.budgetMin || filters.budgetMax ? (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className={buttonClasses({ variant: 'secondary', size: 'sm' })}
                  >
                    Clear filters
                  </button>
                ) : null}
                {user?.role === 'CLIENT' ? (
                  <Link
                    to="/dashboard/projects/new"
                    className={buttonClasses({ size: 'sm' })}
                  >
                    Post a project
                  </Link>
                ) : null}
              </div>
            }
          />
        )}
      </div>

      <p className="sr-only" aria-live="polite">
        {projects.data ? `${projects.data.pagination.total} projects found.` : ''}
      </p>
    </div>
  );
}
