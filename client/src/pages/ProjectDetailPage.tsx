import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowLeft,
  ArrowRight,
  Ban,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  FileText,
  LockKeyhole,
  MessageSquare,
  PencilLine,
  Send,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useAsyncData } from '../hooks/useAsyncData';
import { aiApi, chatApi, paymentsApi, projectsApi, proposalsApi } from '../lib/endpoints';
import { loadRazorpayCheckout } from '../lib/razorpay';
import type { ProjectPayment } from '../lib/types';
import { ApiError } from '../lib/api';
import {
  centsToDollarInput,
  formatBudget,
  formatDate,
  formatDeadline,
  formatRelative,
  parseDollarsToCents,
  pluralize,
} from '../lib/format';
import { proposalFormSchema, type ProposalFormValues } from '../lib/validation';
import {
  Avatar,
  Badge,
  Button,
  buttonClasses,
  Card,
  ErrorState,
  FormError,
  Input,
  Skeleton,
  Textarea,
} from '../components/ui';
import { RichText } from '../components/ui/RichText';
import { ProjectStatusBadge, ProposalStatusBadge } from '../components/StatusBadge';
import { ConfirmDialog } from '../components/ui/Dialog';

export function ProjectDetailPage() {
  const { projectId = '' } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const resource = useAsyncData(
    async () => (await projectsApi.get(projectId)).project,
    `project:${projectId}`,
  );
  const project = resource.data;

  const [confirm, setConfirm] = useState<'cancel' | 'complete' | 'withdraw' | null>(null);
  const [mutating, setMutating] = useState(false);
  const [payment, setPayment] = useState<ProjectPayment | null>(null);
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [paying, setPaying] = useState(false);
  const [applyOpen, setApplyOpen] = useState(false);
  const [drafting, setDrafting] = useState(false);
  const [draftMode, setDraftMode] = useState<'provider' | 'local' | null>(null);
  const [formError, setFormError] = useState<ApiError | Error | null>(null);
  const formRef = useRef<HTMLDivElement>(null);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ProposalFormValues>({
    resolver: zodResolver(proposalFormSchema),
    defaultValues: { coverLetter: '', bid: '', estimatedDays: '' },
  });
  const coverLetterValue = watch('coverLetter');

  useEffect(() => {
    if (applyOpen) {
      window.requestAnimationFrame(() => {
        formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  }, [applyOpen]);

  useEffect(() => {
    if (!project || !user) return;
    const participant =
      user.id === project.client.id || project.assignedFreelancer?.id === user.id;
    const payablePhase =
      project.status === 'IN_PROGRESS' || project.status === 'COMPLETED';
    if (!participant || !payablePhase) {
      setPayment(null);
      return;
    }

    let active = true;
    setPaymentLoading(true);
    paymentsApi
      .getForProject(project.id)
      .then((response) => {
        if (active) setPayment(response.payment);
      })
      .catch(() => {
        // Non-blocking: payment status can still be refreshed via checkout.
      })
      .finally(() => {
        if (active) setPaymentLoading(false);
      });

    return () => {
      active = false;
    };
  }, [project?.id, project?.status, project?.client.id, project?.assignedFreelancer?.id, user?.id]);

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
            This brief may have been removed, or the link may be incorrect.
          </p>
          <Link to="/projects" className={buttonClasses({ className: 'mt-6' })}>
            Browse open projects
          </Link>
        </Card>
      </div>
    );
  }

  if (resource.loading) {
    return (
      <div className="container-handshake py-8">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="mt-6 h-4 w-36" />
        <Skeleton className="mt-3 h-10 w-4/5 max-w-2xl" />
        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_22rem]">
          <Card className="p-7">
            <Skeleton className="h-6 w-40" />
            <Skeleton className="mt-4 h-4 w-full" />
            <Skeleton className="mt-2 h-4 w-full" />
            <Skeleton className="mt-2 h-4 w-3/4" />
            <Skeleton className="mt-6 h-4 w-full" />
            <Skeleton className="mt-2 h-4 w-5/6" />
          </Card>
          <Card className="p-6">
            <Skeleton className="h-5 w-24" />
            <Skeleton className="mt-4 h-8 w-2/3" />
            <Skeleton className="mt-6 h-11 w-full rounded-full" />
          </Card>
        </div>
      </div>
    );
  }

  if (resource.error || !project) {
    return (
      <div className="container-handshake py-10">
        <ErrorState
          error={resource.error}
          title="We could not load this project"
          onRetry={resource.reload}
        />
      </div>
    );
  }

  const isOwner = user?.id === project.client.id;
  const isAdmin = user?.role === 'ADMIN';
  const isAssigned = project.assignedFreelancer?.id === user?.id;
  const canApply = user?.role === 'FREELANCER' && project.status === 'OPEN' && !project.myProposal;
  const canCancel =
    project.status !== 'COMPLETED' &&
    project.status !== 'CANCELLED' &&
    (isAdmin || (isOwner && project.status === 'OPEN'));
  const canComplete = isOwner && project.status === 'IN_PROGRESS';

  async function handlePayWithRazorpay() {
    if (!project) return;
    setPaying(true);
    try {
      const order = await paymentsApi.createOrder(project.id);
      const RazorpayCheckout = await loadRazorpayCheckout();
      const checkout = new RazorpayCheckout({
        key: order.keyId,
        order_id: order.orderId,
        amount: order.amount,
        currency: order.currency,
        name: 'Handshake',
        description: project.title,
        prefill: user ? { name: user.name, email: user.email } : undefined,
        theme: { color: '#0f766e' },
        handler: async (response) => {
          try {
            const verified = await paymentsApi.verify({
              paymentId: order.paymentId,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            setPayment(verified.payment);
            toast({
              title: 'Payment confirmed',
              description: 'Your Razorpay payment has been verified.',
              tone: 'success',
            });
          } catch (error) {
            toast({
              title: 'Payment verification failed',
              description: error instanceof Error ? error.message : undefined,
              tone: 'error',
            });
          } finally {
            setPaying(false);
          }
        },
        modal: {
          ondismiss: () => setPaying(false),
        },
      });
      checkout.on('payment.failed', () => {
        setPaying(false);
        toast({
          title: 'Payment failed',
          description: 'The Razorpay payment was not completed.',
          tone: 'error',
        });
      });
      checkout.open();
    } catch (error) {
      setPaying(false);
      toast({
        title: 'Could not start Razorpay checkout',
        description: error instanceof Error ? error.message : undefined,
        tone: 'error',
      });
    }
  }

  async function handleCancel() {
    setMutating(true);
    try {
      const response = await projectsApi.cancel(projectId);
      resource.setData(response.project);
      setConfirm(null);
      toast({
        title: 'Project cancelled',
        description: 'It has been removed from open discovery.',
        tone: 'success',
      });
    } catch (error) {
      toast({
        title: 'Could not cancel the project',
        description: error instanceof Error ? error.message : undefined,
        tone: 'error',
      });
    } finally {
      setMutating(false);
    }
  }

  async function handleComplete() {
    setMutating(true);
    try {
      const response = await projectsApi.complete(projectId);
      resource.setData(response.project);
      setConfirm(null);
      toast({
        title: 'Project marked complete',
        description: 'The assigned freelancer has been notified.',
        tone: 'success',
      });
    } catch (error) {
      toast({
        title: 'Could not complete the project',
        description: error instanceof Error ? error.message : undefined,
        tone: 'error',
      });
    } finally {
      setMutating(false);
    }
  }

  async function handleWithdraw() {
    const myProposal = project?.myProposal;
    if (!myProposal) return;
    setMutating(true);
    try {
      await proposalsApi.withdraw(myProposal.id);
      setConfirm(null);
      toast({ title: 'Proposal withdrawn', tone: 'success' });
      resource.reload();
    } catch (error) {
      toast({
        title: 'Could not withdraw the proposal',
        description: error instanceof Error ? error.message : undefined,
        tone: 'error',
      });
    } finally {
      setMutating(false);
    }
  }

  async function handleDraft() {
    setDrafting(true);
    setFormError(null);
    try {
      const response = await aiApi.proposalDraft(projectId);
      reset({
        coverLetter: response.draft.coverLetter,
        bid: centsToDollarInput(response.draft.suggestedBidCents),
        estimatedDays: String(response.draft.suggestedDays),
      });
      setDraftMode(response.mode);
      toast({
        title: 'Draft ready to review',
        description: 'Edit anything you like. Nothing is submitted until you choose to send it.',
        tone: 'success',
      });
    } catch (error) {
      setFormError(error instanceof Error ? error : new Error('Draft generation failed.'));
    } finally {
      setDrafting(false);
    }
  }

  async function submitProposal(values: ProposalFormValues) {
    setFormError(null);
    try {
      await projectsApi.submitProposal(projectId, {
        coverLetter: values.coverLetter,
        bidAmountCents: parseDollarsToCents(values.bid),
        estimatedDays: Number(values.estimatedDays),
      });
      toast({
        title: 'Proposal sent',
        description: 'The client has been notified. You can track it from My proposals.',
        tone: 'success',
      });
      setApplyOpen(false);
      reset();
      resource.reload();
      window.dispatchEvent(new Event('handshake:notifications-changed'));
    } catch (error) {
      if (error instanceof ApiError && error.fields) {
        if (error.fields.coverLetter?.[0]) {
          setError('coverLetter', { message: error.fields.coverLetter[0] });
        }
        if (error.fields.bidAmountCents?.[0]) {
          setError('bid', { message: error.fields.bidAmountCents[0] });
        }
        if (error.fields.estimatedDays?.[0]) {
          setError('estimatedDays', { message: error.fields.estimatedDays[0] });
        }
      }
      setFormError(error instanceof Error ? error : new Error('Could not send the proposal.'));
    }
  }

  return (
    <div className="container-handshake">
      <Link
        to="/projects"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-500 transition hover:text-navy-900"
      >
        <ArrowLeft aria-hidden="true" size={15} />
        All projects
      </Link>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <ProjectStatusBadge status={project.status} />
        <Badge tone="muted">{project.category}</Badge>
        <span className="text-xs text-ink-500">Posted {formatRelative(project.createdAt)}</span>
      </div>

      <div className="mt-4 grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <div className="min-w-0">
          <h1 className="max-w-3xl font-display text-3xl font-semibold leading-[1.15] tracking-[-0.02em] text-navy-900 sm:text-4xl">
            {project.title}
          </h1>

          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-ink-600">
            <span className="inline-flex items-center gap-1.5">
              <Wallet aria-hidden="true" size={14} className="text-teal-600" />
              {formatBudget(project.budgetMinCents, project.budgetMaxCents, project.currency)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CalendarClock aria-hidden="true" size={14} className="text-teal-600" />
              {formatDeadline(project.deadline)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Users aria-hidden="true" size={14} className="text-teal-600" />
              {pluralize(project.proposalCount, 'proposal')}
            </span>
          </div>

          <Card className="mt-7 p-6 sm:p-8">
            <h2 className="font-display text-xl font-semibold text-navy-900">Project brief</h2>
            <RichText content={project.description} className="mt-4" />

            <div className="mt-7 border-t border-paper-100 pt-5">
              <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-500">
                Skills needed
              </h3>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {project.skills.map((skill) => (
                  <Link
                    key={skill.id}
                    to={`/projects?skills=${skill.id}`}
                    className="rounded-full border border-paper-200 bg-paper-50 px-3 py-1 text-xs font-medium text-ink-700 transition hover:border-teal-400 hover:text-teal-700"
                  >
                    {skill.name}
                  </Link>
                ))}
              </div>
            </div>
          </Card>

          {/* Proposal area */}
          {canApply ? (
            <div ref={formRef} className="scroll-mt-24">
              {applyOpen ? (
                <Card className="mt-6 p-6 sm:p-8">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="font-display text-xl font-semibold text-navy-900">
                        Write your proposal
                      </h2>
                      <p className="mt-1 max-w-xl text-sm leading-6 text-ink-600">
                        Be specific about the outcome, your approach, and why your experience fits.
                        The client sees your real profile alongside it.
                      </p>
                    </div>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={handleDraft}
                      loading={drafting}
                    >
                      <Sparkles aria-hidden="true" size={14} />
                      Draft with assistant
                    </Button>
                  </div>

                  {draftMode ? (
                    <p className="mt-4 rounded-xl border border-teal-100 bg-teal-50 px-4 py-2.5 text-xs leading-5 text-teal-800">
                      {draftMode === 'local'
                        ? 'Draft generated locally from this project and your profile.'
                        : 'Draft generated by the configured AI provider.'}{' '}
                      Review every word. Nothing is submitted automatically.
                    </p>
                  ) : null}

                  <form className="mt-5 space-y-5" onSubmit={handleSubmit(submitProposal)} noValidate>
                    <FormError error={formError} />
                    <Textarea
                      label="Cover letter"
                      required
                      rows={10}
                      placeholder="Explain how you would approach this project, what you would deliver first, and any risks you see."
                      error={errors.coverLetter?.message}
                      hint={`${coverLetterValue.length}/5,000 characters · at least 80 characters`}
                      {...register('coverLetter')}
                    />
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Input
                        label="Your bid"
                        required
                        inputMode="decimal"
                        prefix={project.currency === 'INR' ? '₹' : '$'}
                        placeholder="1,500"
                        error={errors.bid?.message}
                        hint="Enter the total you would charge for the scope."
                        {...register('bid')}
                      />
                      <Input
                        label="Estimated days"
                        required
                        inputMode="numeric"
                        placeholder="21"
                        error={errors.estimatedDays?.message}
                        hint="A realistic delivery window in days."
                        {...register('estimatedDays')}
                      />
                    </div>
                    <div className="flex flex-col-reverse gap-2 border-t border-paper-100 pt-5 sm:flex-row sm:justify-end">
                      <Button variant="secondary" onClick={() => setApplyOpen(false)}>
                        Cancel
                      </Button>
                      <Button type="submit" loading={isSubmitting}>
                        <Send aria-hidden="true" size={15} />
                        Send proposal
                      </Button>
                    </div>
                  </form>
                </Card>
              ) : null}
            </div>
          ) : null}

          {project.myProposal ? (
            <Card className="mt-6 p-6 sm:p-8">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-500">
                    Your proposal
                  </p>
                  <h2 className="mt-1 font-display text-xl font-semibold text-navy-900">
                    {project.myProposal.status === 'PENDING'
                      ? 'Submitted and waiting for a decision'
                      : project.myProposal.status === 'ACCEPTED'
                        ? 'You were selected for this project'
                        : project.myProposal.status === 'REJECTED'
                          ? 'This proposal was not selected'
                          : 'You withdrew this proposal'}
                  </h2>
                </div>
                <ProposalStatusBadge status={project.myProposal.status} />
              </div>
              <p className="mt-3 text-sm leading-6 text-ink-600">
                Your bid was{' '}
                <strong className="font-semibold text-ink-900">
                  {formatBudget(
                    project.myProposal.bidAmountCents,
                    project.myProposal.bidAmountCents,
                    project.currency,
                  )}
                </strong>{' '}
                with an estimated {pluralize(project.myProposal.estimatedDays, 'day')}. Submitted{' '}
                {formatRelative(project.myProposal.createdAt)}.
              </p>
              {project.myProposal.status === 'PENDING' || project.myProposal.status === 'ACCEPTED' ? (
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={async () => {
                      try {
                        const response = await chatApi.openForProposal(project.myProposal!.id);
                        navigate(`/inbox/${response.conversation.id}`);
                      } catch (error) {
                        toast({
                          title: 'Could not open chat',
                          description: error instanceof Error ? error.message : undefined,
                          tone: 'error',
                        });
                      }
                    }}
                  >
                    <MessageSquare aria-hidden="true" size={14} />
                    Message client
                  </Button>
                  {project.myProposal.status === 'PENDING' ? (
                    <Button variant="secondary" size="sm" onClick={() => setConfirm('withdraw')}>
                      Withdraw proposal
                    </Button>
                  ) : null}
                  <Link
                    to="/dashboard/proposals"
                    className={buttonClasses({ variant: 'ghost', size: 'sm' })}
                  >
                    View all proposals
                  </Link>
                </div>
              ) : null}
            </Card>
          ) : null}

          {isOwner ? (
            <Card className="mt-6 border-navy-900/10 bg-paper-50 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-navy-900">You own this project</p>
                  <p className="mt-0.5 text-xs text-ink-500">
                    Manage proposals, edit the brief while it is open, and keep the status accurate.
                  </p>
                </div>
                <Link
                  to={`/dashboard/projects/${project.id}/proposals`}
                  className={buttonClasses({ variant: 'secondary', size: 'sm' })}
                >
                  Review proposals
                  <ArrowRight aria-hidden="true" size={14} />
                </Link>
              </div>
            </Card>
          ) : null}

          {isAssigned && project.status === 'IN_PROGRESS' ? (
            <Card className="mt-6 border-teal-100 bg-teal-50/60 p-5">
              <div className="flex items-start gap-3">
                <CheckCircle2 aria-hidden="true" size={20} className="mt-0.5 text-teal-600" />
                <div>
                  <p className="text-sm font-semibold text-navy-900">You are working on this</p>
                  <p className="mt-0.5 text-xs leading-5 text-ink-600">
                    The client can mark the project complete from their dashboard.
                  </p>
                </div>
              </div>
            </Card>
          ) : null}
        </div>

        {/* Sidebar */}
        <aside className="space-y-4 lg:sticky lg:top-24">
          <Card className="p-6">
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-500">
                  Budget range
                </p>
                <p className="mt-1 font-display text-2xl font-semibold tabular text-navy-900">
                  {formatBudget(project.budgetMinCents, project.budgetMaxCents, project.currency)}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-500">
                  Deadline
                </p>
                <p className="mt-1 text-sm font-medium text-ink-800">
                  {project.deadline ? formatDate(project.deadline) : 'Flexible'}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-500">
                  Proposals
                </p>
                <p className="mt-1 text-sm font-medium tabular text-ink-800">
                  {project.proposalCount}
                </p>
              </div>
            </div>

            <div className="mt-5 border-t border-paper-100 pt-5">
              {canApply && !applyOpen ? (
                <Button fullWidth onClick={() => setApplyOpen(true)}>
                  <Send aria-hidden="true" size={15} />
                  Write a proposal
                </Button>
              ) : null}

              {project.status === 'OPEN' && user?.role === 'FREELANCER' && project.myProposal ? (
                <Button fullWidth variant="secondary" disabled>
                  Proposal already submitted
                </Button>
              ) : null}

              {project.status === 'OPEN' && !user ? (
                <div className="space-y-2">
                  <Link
                    to={`/login?next=${encodeURIComponent(`/projects/${project.id}`)}`}
                    className={buttonClasses({ fullWidth: true })}
                  >
                    Log in to propose
                  </Link>
                  <Link
                    to="/register?role=FREELANCER"
                    className={buttonClasses({ variant: 'secondary', fullWidth: true, size: 'sm' })}
                  >
                    Create a freelancer account
                  </Link>
                </div>
              ) : null}

              {project.status === 'OPEN' && user?.role === 'CLIENT' && !isOwner ? (
                <p className="rounded-xl bg-paper-50 px-3 py-2.5 text-xs leading-5 text-ink-500">
                  Only freelancer accounts can submit proposals.
                </p>
              ) : null}

              {project.status !== 'OPEN' && !isOwner && !isAdmin ? (
                <p className="rounded-xl bg-paper-50 px-3 py-2.5 text-xs leading-5 text-ink-500">
                  This project is no longer accepting proposals.
                </p>
              ) : null}

              {isOwner && project.status === 'OPEN' ? (
                <div className="space-y-2">
                  <Link
                    to={`/dashboard/projects/${project.id}/proposals`}
                    className={buttonClasses({ fullWidth: true })}
                  >
                    Review {pluralize(project.proposalCount, 'proposal')}
                  </Link>
                  <Link
                    to={`/dashboard/projects/${project.id}/edit`}
                    className={buttonClasses({ variant: 'secondary', fullWidth: true })}
                  >
                    <PencilLine aria-hidden="true" size={14} />
                    Edit project
                  </Link>
                  <Button
                    variant="danger"
                    fullWidth
                    size="sm"
                    onClick={() => setConfirm('cancel')}
                  >
                    <Ban aria-hidden="true" size={14} />
                    Cancel project
                  </Button>
                </div>
              ) : null}

              {(isOwner || isAssigned) &&
              (project.status === 'IN_PROGRESS' || project.status === 'COMPLETED') ? (
                <div className="mb-3 space-y-2">
                  {payment?.status === 'PAID' ? (
                    <div className="flex items-center gap-2 rounded-xl bg-teal-50 px-3 py-2.5 text-xs font-medium text-teal-800">
                      <CheckCircle2 aria-hidden="true" size={15} />
                      Paid via Razorpay ·{' '}
                      {formatBudget(payment.amountMinor, payment.amountMinor, payment.currency)}
                    </div>
                  ) : payment?.status === 'REFUNDED' ? (
                    <div className="rounded-xl bg-paper-50 px-3 py-2.5 text-xs font-medium text-ink-600">
                      Payment refunded ·{' '}
                      {formatBudget(payment.amountMinor, payment.amountMinor, payment.currency)}
                    </div>
                  ) : isOwner && project.status === 'IN_PROGRESS' ? (
                    project.currency === 'INR' ? (
                      <>
                        <Button
                          fullWidth
                          loading={paying || paymentLoading}
                          onClick={handlePayWithRazorpay}
                        >
                          <CreditCard aria-hidden="true" size={15} />
                          {payment?.status === 'FAILED'
                            ? 'Retry Razorpay payment'
                            : 'Pay with Razorpay'}
                        </Button>
                        {payment?.status === 'FAILED' ? (
                          <p className="text-[11px] text-rose-600">
                            Previous payment attempt failed. You can retry checkout.
                          </p>
                        ) : null}
                      </>
                    ) : (
                      <p className="rounded-xl bg-paper-50 px-3 py-2.5 text-xs leading-5 text-ink-500">
                        Razorpay Checkout is available for INR projects only.
                      </p>
                    )
                  ) : null}
                </div>
              ) : null}

              {canComplete ? (
                <div className="space-y-2">
                  <Button fullWidth variant="teal" onClick={() => setConfirm('complete')}>
                    <CheckCircle2 aria-hidden="true" size={15} />
                    Mark complete
                  </Button>
                  <Link
                    to={`/dashboard/projects/${project.id}/proposals`}
                    className={buttonClasses({ variant: 'secondary', fullWidth: true, size: 'sm' })}
                  >
                    Review proposals
                  </Link>
                </div>
              ) : null}

              {isAdmin && canCancel ? (
                <Button
                  variant="danger"
                  fullWidth
                  size="sm"
                  className="mt-2"
                  onClick={() => setConfirm('cancel')}
                >
                  <Ban aria-hidden="true" size={14} />
                  Cancel as administrator
                </Button>
              ) : null}

              {project.status === 'COMPLETED' ? (
                <div className="flex items-center gap-2 rounded-xl bg-teal-50 px-3 py-2.5 text-xs font-medium text-teal-800">
                  <CheckCircle2 aria-hidden="true" size={15} />
                  Completed {project.completedAt ? formatDate(project.completedAt) : ''}
                </div>
              ) : null}
            </div>

            <p className="mt-4 flex items-start gap-1.5 text-[11px] leading-4 text-ink-500">
              <LockKeyhole aria-hidden="true" size={12} className="mt-0.5 shrink-0" />
              INR projects support Razorpay Checkout once a proposal is accepted; agree on delivery terms directly.
            </p>
          </Card>

          <Card className="p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-500">
              About the client
            </p>
            <div className="mt-3 flex items-center gap-3">
              <Avatar name={project.client.name} src={project.client.avatarUrl} size={44} />
              <div className="min-w-0">
                <Link
                  to={`/clients/${project.client.id}`}
                  className="block truncate font-display text-sm font-semibold text-navy-900 hover:text-teal-700"
                >
                  {project.client.name}
                </Link>
                <p className="truncate text-xs text-ink-500">
                  {project.client.companyName ?? 'Independent client'}
                </p>
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-paper-100 pt-3 text-[11px] text-ink-500">
              <span>Project posted</span>
              <span className="font-medium text-ink-700">{formatDate(project.createdAt)}</span>
            </div>
          </Card>

          <Card className="border-paper-200 bg-paper-100/60 p-4">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-navy-900">
              <MessageSquare aria-hidden="true" size={14} className="text-teal-700" />
              Have a question?
            </p>
            <p className="mt-1.5 text-[11px] leading-5 text-ink-600">
              Ask the marketplace assistant to explain the brief or help you draft a response. It
              never contacts the client for you.
            </p>
            <Link
              to="/assistant"
              className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 hover:text-teal-600"
            >
              Open assistant <ArrowRight aria-hidden="true" size={12} />
            </Link>
          </Card>
        </aside>
      </div>

      <ConfirmDialog
        open={confirm === 'cancel'}
        title="Cancel this project?"
        description="It will leave open discovery and stop accepting proposals. This cannot be undone from the client dashboard."
        confirmLabel="Cancel project"
        cancelLabel="Keep project open"
        tone="danger"
        loading={mutating}
        onConfirm={handleCancel}
        onClose={() => setConfirm(null)}
      />
      <ConfirmDialog
        open={confirm === 'complete'}
        title="Mark this project complete?"
        description="This closes the engagement and notifies the assigned freelancer. Make sure the work is genuinely finished."
        confirmLabel="Mark complete"
        cancelLabel="Not yet"
        tone="teal"
        loading={mutating}
        onConfirm={handleComplete}
        onClose={() => setConfirm(null)}
      />
      <ConfirmDialog
        open={confirm === 'withdraw'}
        title="Withdraw your proposal?"
        description="The client will no longer be able to accept it. You cannot submit another proposal to the same project."
        confirmLabel="Withdraw proposal"
        cancelLabel="Keep proposal"
        tone="danger"
        loading={mutating}
        onConfirm={handleWithdraw}
        onClose={() => setConfirm(null)}
      />
    </div>
  );
}
