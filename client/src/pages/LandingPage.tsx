import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BadgeCheck,
  Briefcase,
  CheckCircle2,
  Compass,
  FileText,
  LockKeyhole,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useAsyncData } from '../hooks/useAsyncData';
import { publicApi, projectsApi } from '../lib/endpoints';
import { formatBudget, formatDeadline, truncate } from '../lib/format';
import { TRUST_POINTS } from '../lib/content';
import {
  Avatar,
  Badge,
  buttonClasses,
  Card,
  SectionHeading,
  Skeleton,
} from '../components/ui';
import { ProjectCard, ProjectCardSkeleton } from '../components/ProjectCard';

export function LandingPage() {
  const { user } = useAuth();
  const stats = useAsyncData(async () => (await publicApi.stats()).stats, 'landing-stats');
  const featured = useAsyncData(
    async () => (await projectsApi.list({ pageSize: 3, sort: 'newest' })).projects,
    'landing-projects',
  );

  const topProject = featured.data?.[0] ?? null;
  const isClient = user?.role === 'CLIENT';
  const isFreelancer = user?.role === 'FREELANCER';

  const primaryHref = user ? (user.role === 'ADMIN' ? '/admin' : '/dashboard') : '/register';
  const primaryLabel = user ? 'Go to dashboard' : 'Join Handshake';
  const clientCta = isClient ? '/dashboard/projects/new' : '/register?role=CLIENT';
  const freelancerCta = isFreelancer ? '/projects' : '/register?role=FREELANCER';

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(40rem_30rem_at_15%_-10%,rgba(20,158,130,0.10),transparent_60%),radial-gradient(35rem_28rem_at_100%_10%,rgba(204,145,38,0.10),transparent_60%)]"
        />
        <div className="container-handshake grid items-center gap-12 pb-14 pt-10 sm:pb-20 sm:pt-16 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-paper-200 bg-white px-3 py-1.5 text-xs font-medium text-ink-600 shadow-sm">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-teal-400 opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-teal-500" />
              </span>
              Post Work. Find Work. Shake On It.
            </span>

            <h1 className="mt-6 font-display text-[2.6rem] font-semibold leading-[1.04] tracking-[-0.035em] text-navy-900 sm:text-6xl">
              Good work starts
              <br className="hidden sm:block" /> with a{' '}
              <span className="relative inline-block text-teal-700">
                clear brief.
                <svg
                  aria-hidden="true"
                  viewBox="0 0 300 14"
                  className="absolute -bottom-1 left-0 h-2.5 w-full text-teal-400/70"
                  preserveAspectRatio="none"
                >
                  <path
                    d="M2 10c60-7 120-8 296-3"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
            </h1>

            <p className="mt-6 max-w-xl text-base leading-7 text-ink-600 sm:text-lg sm:leading-8">
              Handshake brings clients and independent talent together around well-written projects,
              considered proposals, and an assistant that reads the real marketplace — never
              invents it.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link to={primaryHref} className={buttonClasses({ size: 'lg' })}>
                {primaryLabel}
                <ArrowRight aria-hidden="true" size={16} />
              </Link>
              <Link
                to="/projects"
                className={buttonClasses({ variant: 'secondary', size: 'lg' })}
              >
                <Compass aria-hidden="true" size={16} />
                Browse projects
              </Link>
            </div>

            <dl className="mt-10 grid max-w-xl grid-cols-2 gap-x-6 gap-y-4 border-t border-paper-200 pt-6 sm:grid-cols-4">
              {[
                { label: 'Open projects', value: stats.data?.openProjects },
                { label: 'Freelancers', value: stats.data?.freelancers },
                { label: 'Clients', value: stats.data?.clients },
                { label: 'Completed', value: stats.data?.completedProjects },
              ].map((stat) => (
                <div key={stat.label}>
                  <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-500">
                    {stat.label}
                  </dt>
                  <dd className="mt-1 font-display text-2xl font-semibold tabular text-navy-900">
                    {stats.loading ? (
                      <Skeleton className="mt-1 h-7 w-10" />
                    ) : (
                      (stat.value ?? '—')
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          {/* Live snapshot */}
          <div className="relative mx-auto w-full max-w-md lg:max-w-none">
            <div
              aria-hidden="true"
              className="absolute inset-x-6 top-6 h-full rotate-[2.5deg] rounded-3xl border border-paper-200 bg-paper-100/80"
            />
            <div
              aria-hidden="true"
              className="absolute inset-x-3 top-3 h-full rotate-[1.1deg] rounded-3xl border border-paper-200 bg-white/80"
            />
            <Card className="relative overflow-hidden p-5 sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-teal-700">
                    Fresh from the marketplace
                  </p>
                  <p className="mt-1 text-xs text-ink-500">Live, real project data</p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-teal-700">
                  <span className="h-1.5 w-1.5 rounded-full bg-teal-500" />
                  Open
                </span>
              </div>

              {featured.loading ? (
                <div className="mt-5 space-y-3">
                  <Skeleton className="h-6 w-4/5" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-20 w-full" />
                </div>
              ) : topProject ? (
                <div className="mt-5">
                  <h2 className="font-display text-xl font-semibold leading-7 tracking-[-0.01em] text-navy-900">
                    {topProject.title}
                  </h2>
                  <p className="mt-2 line-clamp-3 text-sm leading-6 text-ink-600">
                    {truncate(topProject.description, 220)}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {topProject.skills.slice(0, 4).map((skill) => (
                      <span
                        key={skill.id}
                        className="rounded-full bg-paper-100 px-2.5 py-1 text-[11px] font-medium text-ink-700"
                      >
                        {skill.name}
                      </span>
                    ))}
                  </div>
                  <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl bg-paper-50 p-4">
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-500">
                        Budget
                      </p>
                      <p className="mt-1 font-display text-base font-semibold tabular text-navy-900">
                        {formatBudget(
                          topProject.budgetMinCents,
                          topProject.budgetMaxCents,
                          topProject.currency,
                        )}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-500">
                        Timeline
                      </p>
                      <p className="mt-1 text-sm font-medium text-ink-800">
                        {formatDeadline(topProject.deadline)}
                      </p>
                    </div>
                  </div>
                  <div className="mt-4 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <Avatar
                        name={topProject.client.name}
                        src={topProject.client.avatarUrl}
                        size={28}
                      />
                      <span className="text-xs font-medium text-ink-600">
                        {topProject.client.companyName ?? topProject.client.name}
                      </span>
                    </div>
                    <Link
                      to={`/projects/${topProject.id}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-600"
                    >
                      View brief
                      <ArrowRight aria-hidden="true" size={13} />
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="mt-5 rounded-xl border border-dashed border-paper-200 bg-paper-50 p-6 text-center">
                  <p className="text-sm font-medium text-ink-700">No open projects right now.</p>
                  <p className="mt-1 text-xs text-ink-500">
                    When a client publishes a brief, it appears here first.
                  </p>
                </div>
              )}

              <div className="mt-5 flex items-center justify-between border-t border-paper-100 pt-4">
                <span className="inline-flex items-center gap-1.5 text-[11px] text-ink-500">
                  <Users aria-hidden="true" size={13} />
                  {topProject ? `${topProject.proposalCount} proposals so far` : 'Real data only'}
                </span>
                <Link
                  to="/projects"
                  className="text-[11px] font-semibold text-navy-900 hover:text-teal-700"
                >
                  See all open projects →
                </Link>
              </div>
            </Card>

            <div className="absolute -bottom-7 -left-3 hidden items-center gap-3 rounded-2xl border border-navy-800 bg-navy-900 px-4 py-3 text-paper-50 shadow-[0_20px_50px_-20px_rgba(15,30,51,0.7)] sm:flex lg:-left-8">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-teal-500/20 text-teal-300">
                <Sparkles aria-hidden="true" size={17} />
              </span>
              <div>
                <p className="text-xs font-semibold">Marketplace assistant</p>
                <p className="text-[10px] text-paper-100/60">Read-only by design</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Audiences */}
      <section className="container-handshake py-14 sm:py-20">
        <SectionHeading
          eyebrow="Built for both sides"
          title="Less noise. Better decisions."
          description="Handshake is shaped around the two moments that matter: writing a brief worth responding to, and finding work worth doing."
        />
        <div className="mt-8 grid gap-5 lg:grid-cols-2">
          <Card className="relative overflow-hidden p-6 sm:p-8">
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-amber-50 text-amber-700">
                <Briefcase aria-hidden="true" size={20} />
              </span>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-700">
                  For clients
                </p>
                <h3 className="font-display text-xl font-semibold text-navy-900">
                  Publish a brief you are proud of
                </h3>
              </div>
            </div>
            <ul className="mt-5 space-y-3">
              {[
                'Set a clear scope, budget range, timeline, and the skills you actually need.',
                'Review proposals side by side, with real profiles and no hidden contact details.',
                'Draft a strong brief with the assistant — then review and publish it yourself.',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-sm leading-6 text-ink-600">
                  <CheckCircle2 aria-hidden="true" size={16} className="mt-0.5 shrink-0 text-teal-600" />
                  {item}
                </li>
              ))}
            </ul>
            <Link
              to={clientCta}
              className={buttonClasses({ variant: 'secondary', size: 'sm', className: 'mt-6' })}
            >
              {isClient ? 'Post a project' : 'Start as a client'}
              <ArrowRight aria-hidden="true" size={14} />
            </Link>
          </Card>

          <Card className="relative overflow-hidden p-6 sm:p-8">
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-teal-50 text-teal-700">
                <Compass aria-hidden="true" size={20} />
              </span>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-teal-700">
                  For freelancers
                </p>
                <h3 className="font-display text-xl font-semibold text-navy-900">
                  Find work that fits your craft
                </h3>
              </div>
            </div>
            <ul className="mt-5 space-y-3">
              {[
                'Browse briefs by skill, category, budget, and deadline instead of guessing.',
                'Build a profile that shows your real skills, availability, and experience.',
                'Draft a considered proposal, edit every word, and decide when to send it.',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-sm leading-6 text-ink-600">
                  <CheckCircle2 aria-hidden="true" size={16} className="mt-0.5 shrink-0 text-teal-600" />
                  {item}
                </li>
              ))}
            </ul>
            <Link
              to={freelancerCta}
              className={buttonClasses({ variant: 'secondary', size: 'sm', className: 'mt-6' })}
            >
              {isFreelancer ? 'Find work' : 'Start as a freelancer'}
              <ArrowRight aria-hidden="true" size={14} />
            </Link>
          </Card>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="container-handshake scroll-mt-24 py-10 sm:py-14">
        <div className="rounded-3xl border border-paper-200 bg-white p-7 shadow-card sm:p-10">
          <SectionHeading
            eyebrow="How it works"
            title="Three deliberate steps"
            description="No endless feeds, no pay-to-win placement, no mystery matching."
          />
          <ol className="mt-8 grid gap-6 md:grid-cols-3">
            {[
              {
                step: '01',
                title: 'Write the brief',
                body: 'Clients describe the outcome, budget, deadline, and skills. The assistant can help shape it, but only the client publishes.',
                icon: FileText,
              },
              {
                step: '02',
                title: 'Make the case',
                body: 'Freelancers submit a focused proposal with a bid and timeline. Every proposal is editable before sending and visible to the project owner.',
                icon: Search,
              },
              {
                step: '03',
                title: 'Choose and build',
                body: 'The client compares real profiles and accepts one proposal. The project moves to in progress and everyone sees the same status.',
                icon: BadgeCheck,
              },
            ].map((item) => (
              <li key={item.step} className="relative rounded-2xl bg-paper-50 p-6">
                <span className="font-display text-xs font-semibold text-teal-700">{item.step}</span>
                <item.icon aria-hidden="true" size={22} className="mt-4 text-navy-800" />
                <h3 className="mt-3 font-display text-lg font-semibold text-navy-900">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-6 text-ink-600">{item.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Featured projects */}
      <section className="container-handshake py-14 sm:py-20">
        <SectionHeading
          eyebrow="Open now"
          title="Briefs with a clear point of view"
          description="A sample of current work on Handshake. Each listing comes straight from the database—no demo cards."
          action={
            <Link
              to="/projects"
              className={buttonClasses({ variant: 'secondary', size: 'sm' })}
            >
              View all projects
              <ArrowRight aria-hidden="true" size={14} />
            </Link>
          }
        />
        <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {featured.loading
            ? [0, 1, 2].map((item) => <ProjectCardSkeleton key={item} />)
            : featured.data && featured.data.length > 0
              ? featured.data.map((project) => <ProjectCard key={project.id} project={project} />)
              : null}
        </div>
        {featured.error ? (
          <p className="mt-4 text-sm text-ink-500">
            We could not load live projects just now.{' '}
            <button
              type="button"
              onClick={featured.reload}
              className="font-semibold text-teal-700 underline underline-offset-4"
            >
              Try again
            </button>
          </p>
        ) : null}
        {!featured.loading && featured.data && featured.data.length === 0 ? (
          <p className="mt-4 text-sm text-ink-500">
            There are no open projects at the moment. Check back soon.
          </p>
        ) : null}
      </section>

      {/* Assistant */}
      <section className="container-handshake py-10 sm:py-14">
        <div className="relative overflow-hidden rounded-3xl bg-navy-900 px-6 py-10 text-paper-50 sm:px-10 sm:py-12 lg:px-14">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(35rem_22rem_at_85%_0%,rgba(20,158,130,0.22),transparent_60%),radial-gradient(28rem_20rem_at_10%_100%,rgba(204,145,38,0.12),transparent_60%)]"
          />
          <div className="relative grid items-center gap-10 lg:grid-cols-[1fr_0.9fr]">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-teal-300">
                <Sparkles aria-hidden="true" size={13} />
                Marketplace assistant
              </p>
              <h2 className="mt-5 font-display text-3xl font-semibold tracking-[-0.02em] sm:text-4xl">
                Helpful, grounded, and
                <br />
                <span className="text-teal-300">never in charge.</span>
              </h2>
              <p className="mt-4 max-w-lg text-sm leading-7 text-paper-100/70">
                The assistant works from the same real projects and profiles you see. It can search,
                explain, and draft. It cannot publish a project, submit a proposal, or accept one
                for you.
              </p>
              <ul className="mt-6 space-y-3">
                {[
                  'Searches live open projects by skill, budget, and category.',
                  'Drafts profiles, project briefs, and proposals from facts on file.',
                  'Keeps every conversation private and stored on your account.',
                  'Runs entirely on the server. No model keys reach the browser.',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-sm text-paper-100/80">
                    <CheckCircle2 aria-hidden="true" size={16} className="mt-0.5 shrink-0 text-teal-400" />
                    {item}
                  </li>
                ))}
              </ul>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link
                  to={user ? '/assistant' : '/login?next=%2Fassistant'}
                  className={buttonClasses({ variant: 'teal', size: 'md' })}
                >
                  Try the assistant
                  <Sparkles aria-hidden="true" size={15} />
                </Link>
                <Link
                  to="/projects"
                  className="inline-flex h-11 items-center gap-2 rounded-full border border-white/15 px-5 text-sm font-semibold text-paper-50 transition hover:border-white/30 hover:bg-white/5"
                >
                  See the real briefs
                  <ArrowRight aria-hidden="true" size={14} />
                </Link>
              </div>
            </div>

            <div className="relative">
              <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="grid h-7 w-7 place-items-center rounded-full bg-teal-500/20 text-teal-300">
                      <Sparkles aria-hidden="true" size={14} />
                    </span>
                    <span className="text-xs font-semibold">Handshake Assistant</span>
                  </div>
                  <Badge tone="teal" className="border-0 bg-teal-500/15 text-teal-200 ring-0">
                    Example
                  </Badge>
                </div>
                <div className="space-y-3 pt-4 text-sm">
                  <div className="ml-auto w-fit max-w-[88%] rounded-2xl rounded-br-md bg-teal-600 px-4 py-2.5 text-white">
                    What can you help me with?
                  </div>
                  <div className="w-fit max-w-[92%] rounded-2xl rounded-bl-md bg-white/10 px-4 py-3 leading-6 text-paper-100/85">
                    I can search live projects, explain a brief, draft a profile, project brief, or
                    proposal, and suggest a bid based on the listed budget. I will never publish,
                    apply, or accept for you.
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {['Find projects', 'Draft a brief', 'Review my bid'].map((chip) => (
                      <span
                        key={chip}
                        className="rounded-full border border-white/10 px-2.5 py-1 text-[10px] text-paper-100/60"
                      >
                        {chip}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
              <div className="absolute -bottom-4 -right-2 hidden rounded-xl border border-white/10 bg-navy-800 px-3 py-2 text-[10px] text-paper-100/60 shadow-lg sm:block">
                Read-only tools · Private conversations
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Trust */}
      <section className="container-handshake py-14 sm:py-20">
        <SectionHeading
          eyebrow="Trust by construction"
          title="The boring security work, done"
          description="Marketplaces hold sensitive conversations. Handshake keeps the important controls on the server."
        />
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {TRUST_POINTS.map((point, index) => {
            const Icon = [LockKeyhole, BadgeCheck, Sparkles][index] ?? LockKeyhole;
            return (
              <Card key={point.title} className="p-6">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-paper-100 text-navy-800">
                  <Icon aria-hidden="true" size={18} />
                </span>
                <h3 className="mt-4 font-display text-base font-semibold text-navy-900">
                  {point.title}
                </h3>
                <p className="mt-2 text-sm leading-6 text-ink-600">{point.body}</p>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Final CTA */}
      <section className="container-handshake pb-8 pt-4">
        <div className="flex flex-col items-start justify-between gap-6 rounded-3xl border border-teal-100 bg-teal-50/70 px-7 py-9 sm:flex-row sm:items-center sm:px-10">
          <div>
            <h2 className="font-display text-2xl font-semibold text-navy-900 sm:text-3xl">
              Ready to do work that fits?
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-6 text-ink-600">
              Join as a client to publish your first brief, or as a freelancer to find work worth
              your attention.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to={primaryHref} className={buttonClasses({ size: 'md' })}>
              {primaryLabel}
              <ArrowRight aria-hidden="true" size={15} />
            </Link>
            {!user ? (
              <Link to="/login" className={buttonClasses({ variant: 'secondary', size: 'md' })}>
                Log in
              </Link>
            ) : null}
          </div>
        </div>
      </section>
    </div>
  );
}
