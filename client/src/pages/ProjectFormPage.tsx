import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowLeft,
  CalendarClock,
  Lightbulb,
  LockKeyhole,
  Plus,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useAsyncData } from '../hooks/useAsyncData';
import { aiApi, projectsApi, publicApi } from '../lib/endpoints';
import { ApiError } from '../lib/api';
import { PROJECT_CATEGORIES } from '../lib/content';
import { centsToDollarInput, parseDollarsToCents, pluralize } from '../lib/format';
import { projectFormSchema, type ProjectFormValues } from '../lib/validation';
import type { ProjectBriefDraft } from '../lib/types';
import {
  Badge,
  Button,
  buttonClasses,
  Card,
  ErrorState,
  FormError,
  Input,
  PageHeader,
  Select,
  Skeleton,
  Textarea,
} from '../components/ui';
import { SkillPicker } from '../components/SkillPicker';
import { ForbiddenPage } from '../components/guards';

const EMPTY_FORM: ProjectFormValues = {
  title: '',
  description: '',
  category: PROJECT_CATEGORIES[0],
  currency: 'INR',
  budgetMin: '',
  budgetMax: '',
  deadline: '',
  skillIds: [],
};

export function ProjectFormPage() {
  const { projectId } = useParams();
  const editing = Boolean(projectId);
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();

  const skillsResource = useAsyncData(async () => (await publicApi.skills()).skills, 'skills');
  const projectResource = useAsyncData(
    async () => (editing ? (await projectsApi.get(projectId!)).project : null),
    `project-form:${projectId ?? 'new'}`,
  );

  const skills = skillsResource.data ?? [];
  const project = projectResource.data;
  const loading = skillsResource.loading || (editing && projectResource.loading);

  const [formError, setFormError] = useState<ApiError | Error | null>(null);
  const [notes, setNotes] = useState('');
  const [drafting, setDrafting] = useState(false);
  const [draft, setDraft] = useState<{ draft: ProjectBriefDraft; mode: 'provider' | 'local' } | null>(
    null,
  );

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ProjectFormValues>({
    resolver: zodResolver(projectFormSchema),
    defaultValues: EMPTY_FORM,
  });

  const description = watch('description');
  const category = watch('category');
  const selectedSkillIds = watch('skillIds');
  const currency = watch('currency');
  const hydratedProject = useRef(false);
  const appliedStoredDraft = useRef(false);

  useEffect(() => {
    if (!editing || !project || hydratedProject.current) return;
    hydratedProject.current = true;
    reset({
      title: project.title,
      description: project.description,
      category: project.category as ProjectFormValues['category'],
      budgetMin: centsToDollarInput(project.budgetMinCents),
      budgetMax: centsToDollarInput(project.budgetMaxCents),
      currency: project.currency as 'INR' | 'USD',
      deadline: project.deadline ? project.deadline.slice(0, 10) : '',
      skillIds: project.skills.map((skill) => skill.id),
    });
  }, [editing, project, reset]);

  useEffect(() => {
    if (editing || appliedStoredDraft.current || skills.length === 0) return;
    const raw = window.sessionStorage.getItem('handshake:brief-draft');
    if (!raw) return;
    appliedStoredDraft.current = true;
    window.sessionStorage.removeItem('handshake:brief-draft');
    try {
      const stored = JSON.parse(raw) as ProjectBriefDraft;
      if (stored.title) setValue('title', stored.title, { shouldValidate: true });
      if (stored.description) {
        setValue('description', stored.description, { shouldValidate: true });
      }
      if (Array.isArray(stored.suggestedSkills)) {
        const matched = stored.suggestedSkills
          .map((name) =>
            skills.find((skill) => skill.name.toLowerCase() === name.trim().toLowerCase()),
          )
          .filter((skill): skill is NonNullable<typeof skill> => Boolean(skill))
          .slice(0, 10)
          .map((skill) => skill.id);
        if (matched.length > 0) setValue('skillIds', matched, { shouldValidate: true });
      }
      toast({
        title: 'Assistant draft added',
        description: 'Review the title, brief, and skills before publishing.',
        tone: 'info',
      });
    } catch {
      // A malformed stored draft is ignored; the form stays untouched.
    }
  }, [editing, skills, setValue, toast]);

  async function generateDraft() {
    if (notes.trim().length < 10) {
      toast({
        title: 'Add a little more context',
        description: 'Write at least a sentence about the outcome, scope, or audience.',
        tone: 'warning',
      });
      return;
    }
    setDrafting(true);
    setFormError(null);
    try {
      const response = await aiApi.projectBriefDraft({
        notes: notes.trim(),
        ...(category ? { category } : {}),
        ...(selectedSkillIds.length > 0
          ? {
              skills: selectedSkillIds
                .map((id) => skills.find((skill) => skill.id === id)?.name)
                .filter((name): name is string => Boolean(name)),
            }
          : {}),
      });
      setDraft(response);
      if (response.draft.title) {
        setValue('title', response.draft.title, { shouldValidate: true });
      }
      if (response.draft.description) {
        setValue('description', response.draft.description, { shouldValidate: true });
      }
      if (response.draft.suggestedSkills.length > 0) {
        const matched = response.draft.suggestedSkills
          .map((name) =>
            skills.find((skill) => skill.name.toLowerCase() === name.trim().toLowerCase()),
          )
          .filter((skill): skill is NonNullable<typeof skill> => Boolean(skill))
          .slice(0, 10)
          .map((skill) => skill.id);
        if (matched.length > 0) setValue('skillIds', matched, { shouldValidate: true });
      }
      toast({
        title: 'Draft added to the form',
        description: 'Nothing is published until you choose Publish project.',
        tone: 'success',
      });
    } catch (error) {
      setFormError(error instanceof Error ? error : new Error('Could not generate a draft.'));
    } finally {
      setDrafting(false);
    }
  }

  async function onSubmit(values: ProjectFormValues) {
    setFormError(null);
    const payload = {
      title: values.title,
      description: values.description,
      category: values.category,
      budgetMinCents: parseDollarsToCents(values.budgetMin),
      budgetMaxCents: parseDollarsToCents(values.budgetMax),
      currency: values.currency,
      deadline: values.deadline || null,
      skillIds: values.skillIds,
    };

    try {
      const response = editing
        ? await projectsApi.update(projectId!, payload)
        : await projectsApi.create(payload);
      toast({
        title: editing ? 'Project updated' : 'Project published',
        description: editing
          ? 'Freelancers browsing the marketplace will see the latest brief.'
          : 'Your brief is live and accepting proposals.',
        tone: 'success',
      });
      navigate(`/projects/${response.project.id}`);
    } catch (error) {
      if (error instanceof ApiError && error.fields) {
        const fields = error.fields;
        if (fields.title?.[0]) setError('title', { message: fields.title[0] });
        if (fields.description?.[0]) setError('description', { message: fields.description[0] });
        if (fields.category?.[0]) setError('category', { message: fields.category[0] });
        if (fields.budgetMinCents?.[0]) setError('budgetMin', { message: fields.budgetMinCents[0] });
        if (fields.budgetMaxCents?.[0]) setError('budgetMax', { message: fields.budgetMaxCents[0] });
        if (fields.deadline?.[0]) setError('deadline', { message: fields.deadline[0] });
        if (fields.skillIds?.[0]) setError('skillIds', { message: fields.skillIds[0] });
      }
      setFormError(error instanceof Error ? error : new Error('Could not save the project.'));
    }
  }

  if (loading) {
    return (
      <div className="container-handshake">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="mt-4 h-9 w-2/3 max-w-lg" />
        <Skeleton className="mt-3 h-4 w-96" />
        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_20rem]">
          <Card className="p-6">
            <Skeleton className="h-11 w-full" />
            <Skeleton className="mt-5 h-40 w-full" />
            <Skeleton className="mt-5 h-11 w-full" />
            <Skeleton className="mt-5 h-11 w-full" />
          </Card>
          <Card className="p-6">
            <Skeleton className="h-6 w-32" />
            <Skeleton className="mt-4 h-24 w-full" />
            <Skeleton className="mt-4 h-11 w-full" />
          </Card>
        </div>
      </div>
    );
  }

  if (skillsResource.error) {
    return (
      <div className="container-handshake py-10">
        <ErrorState
          error={skillsResource.error}
          title="We could not load the skill catalog"
          onRetry={skillsResource.reload}
        />
      </div>
    );
  }

  if (editing && projectResource.error) {
    return (
      <div className="container-handshake py-10">
        <ErrorState
          error={projectResource.error}
          title="We could not load this project"
          onRetry={projectResource.reload}
        />
      </div>
    );
  }

  if (editing && project && project.client.id !== user?.id) {
    return (
      <ForbiddenPage
        title="Only the project owner can edit this brief"
        description="You are signed in, but this project belongs to another client. You can still view the public brief and its proposals."
      />
    );
  }

  if (editing && project && project.status !== 'OPEN') {
    return (
      <div className="container-handshake py-12">
        <Card className="mx-auto max-w-xl p-8 text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-amber-50 text-amber-700">
            <LockKeyhole aria-hidden="true" size={24} />
          </span>
          <h1 className="mt-4 font-display text-2xl font-semibold text-navy-900">
            This brief is locked
          </h1>
          <p className="mt-2 text-sm leading-6 text-ink-600">
            Only open projects can be edited. This project is{' '}
            {project.status === 'IN_PROGRESS'
              ? 'in progress'
              : project.status === 'COMPLETED'
                ? 'complete'
                : 'cancelled'}
            , so its brief is now a historical record.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Link to={`/projects/${project.id}`} className={buttonClasses({})}>
              View project
            </Link>
            <Link to="/dashboard/projects" className={buttonClasses({ variant: 'secondary' })}>
              Back to projects
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="container-handshake">
      <Link
        to={editing && project ? `/projects/${project.id}` : '/dashboard/projects'}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-500 transition hover:text-navy-900"
      >
        <ArrowLeft aria-hidden="true" size={15} />
        {editing ? 'Back to project' : 'Back to your projects'}
      </Link>

      <div className="mt-5">
        <PageHeader
          eyebrow={editing ? 'Edit brief' : 'New project'}
          title={editing ? 'Refine the brief' : 'Describe the work clearly'}
          description={
            editing
              ? 'The best briefs stay specific about the outcome, the constraints, and how success will be judged. Published changes are visible immediately.'
              : 'A strong brief gives freelancers enough context to propose a real plan. You can save it as a draft with the assistant, then review every word before publishing.'
          }
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <Card className="p-6 sm:p-7">
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
            <FormError error={formError} />

            <Input
              label="Project title"
              required
              placeholder="Design and build a booking flow for a boutique hotel"
              error={errors.title?.message}
              hint="Lead with the outcome, not the tech stack."
              {...register('title')}
            />

            <Textarea
              label="Project brief"
              required
              rows={12}
              placeholder="Describe the context, the outcome you need, the scope boundaries, and what a successful delivery looks like."
              error={errors.description?.message}
              hint={`${description.length.toLocaleString()}/8,000 characters · at least 80`}
              {...register('description')}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <Select
                label="Category"
                required
                options={PROJECT_CATEGORIES.map((option) => ({ value: option, label: option }))}
                error={errors.category?.message}
                {...register('category')}
              />
              <Input
                label="Deadline"
                type="date"
                min={new Date().toISOString().slice(0, 10)}
                error={errors.deadline?.message}
                hint="Optional. Choose a realistic date."
                {...register('deadline')}
              />
            </div>

            <Select
              label="Currency"
              required
              options={[
                { value: 'INR', label: 'INR (₹) — Indian Rupee' },
                { value: 'USD', label: 'USD ($) — US Dollar' },
              ]}
              error={errors.currency?.message}
              {...register('currency')}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Minimum budget"
                required
                inputMode="decimal"
                prefix={currency === 'INR' ? '₹' : '$'}
                placeholder="2,000"
                error={errors.budgetMin?.message}
                hint="The lowest you would accept for this scope."
                {...register('budgetMin')}
              />
              <Input
                label="Maximum budget"
                required
                inputMode="decimal"
                prefix={currency === 'INR' ? '₹' : '$'}
                placeholder="4,500"
                error={errors.budgetMax?.message}
                hint="Your comfortable upper limit, not a blank cheque."
                {...register('budgetMax')}
              />
            </div>

            <SkillPicker
              skills={skills}
              value={selectedSkillIds}
              onChange={(next) => setValue('skillIds', next, { shouldValidate: true })}
              max={10}
              label="Skills needed"
              hint="Choose up to 10. These power discovery and recommendations."
              error={errors.skillIds?.message}
            />

            <div className="flex flex-col-reverse gap-2 border-t border-paper-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
              <p className="flex items-center gap-1.5 text-[11px] leading-5 text-ink-500">
                <LockKeyhole aria-hidden="true" size={12} className="shrink-0" />
                Publishing makes this brief visible to every freelancer on Handshake.
              </p>
              <div className="flex flex-col-reverse gap-2 sm:flex-row">
                <Link
                  to={editing && project ? `/projects/${project.id}` : '/dashboard/projects'}
                  className={buttonClasses({ variant: 'secondary' })}
                >
                  Cancel
                </Link>
                <Button type="submit" loading={isSubmitting}>
                  {editing ? 'Save changes' : 'Publish project'}
                  {!editing ? <Plus aria-hidden="true" size={15} /> : null}
                </Button>
              </div>
            </div>
          </form>
        </Card>

        <aside className="space-y-4 lg:sticky lg:top-24">
          {user?.role === 'CLIENT' ? (
            <Card className="border-teal-100 p-5">
              <div className="flex items-center gap-2">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-teal-50 text-teal-700">
                  <Sparkles aria-hidden="true" size={17} />
                </span>
                <div>
                  <p className="text-sm font-semibold text-navy-900">Not sure how to start?</p>
                  <p className="text-[11px] text-ink-500">Turn rough notes into a draft.</p>
                </div>
              </div>
              <Textarea
                label="Rough notes"
                rows={4}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="We need a simpler booking flow for our hotel site. Guests abandon the current form…"
                hint="The assistant uses the real categories and skills."
                className="mt-3 min-h-[96px]"
              />
              <Button
                variant="secondary"
                fullWidth
                className="mt-3"
                loading={drafting}
                onClick={generateDraft}
              >
                <Wand2 aria-hidden="true" size={15} />
                Draft into this form
              </Button>
              {draft ? (
                <p className="mt-3 rounded-xl border border-teal-100 bg-teal-50 px-3 py-2 text-[11px] leading-5 text-teal-800">
                  {draft.mode === 'local'
                    ? 'Draft generated locally from your notes and the marketplace catalog.'
                    : 'Draft generated by the configured AI provider.'}{' '}
                  It only fills the fields. You decide when to publish.
                </p>
              ) : null}
            </Card>
          ) : null}

          <Card className="p-5">
            <p className="flex items-center gap-2 text-sm font-semibold text-navy-900">
              <Lightbulb aria-hidden="true" size={16} className="text-amber-600" />
              A brief that gets good proposals
            </p>
            <ul className="mt-3 space-y-2 text-xs leading-5 text-ink-600">
              <li>Name the outcome before the deliverables.</li>
              <li>Explain what exists now and what must change.</li>
              <li>Set a budget range wide enough to be honest.</li>
              <li>Say how you will judge a successful delivery.</li>
              <li>Keep the first milestone small enough to test.</li>
            </ul>
          </Card>

          {editing && project ? (
            <Card className="p-5">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-500">
                Current status
              </p>
              <div className="mt-2 flex items-center justify-between gap-2">
                <Badge tone={project.status === 'OPEN' ? 'teal' : 'muted'}>
                  {project.status === 'OPEN' ? 'Open for proposals' : project.status}
                </Badge>
                <span className="text-xs text-ink-500">
                  {pluralize(project.proposalCount, 'proposal')}
                </span>
              </div>
              <div className="mt-3 flex items-center gap-1.5 text-[11px] text-ink-500">
                <CalendarClock aria-hidden="true" size={12} />
                {project.deadline ? `Deadline ${project.deadline.slice(0, 10)}` : 'No deadline set'}
              </div>
            </Card>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
