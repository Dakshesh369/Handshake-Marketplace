/**
 * Handshake development seed.
 *
 * Safe properties:
 * - Idempotent upserts by stable email/slug/project id.
 * - Never deletes users, projects, proposals, or conversations.
 * - Refuses to run in production unless ALLOW_SEED_IN_PRODUCTION=true.
 * - Does not reset existing project states or moderation decisions on re-run.
 */
import 'dotenv/config';
import { PrismaClient, type Prisma } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

if (process.env.NODE_ENV === 'production' && process.env.ALLOW_SEED_IN_PRODUCTION !== 'true') {
  console.error('Refusing to seed a production database. Set ALLOW_SEED_IN_PRODUCTION=true if intended.');
  process.exit(1);
}

const CLIENT_PASSWORD = process.env.SEED_CLIENT_PASSWORD ?? 'Client123!';
const FREELANCER_PASSWORD = process.env.SEED_FREELANCER_PASSWORD ?? 'Freelance123!';
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD ?? 'Admin123!';

const ID = {
  admin: '10000000-0000-4000-8000-000000000001',
  maya: '10000000-0000-4000-8000-000000000101',
  jonas: '10000000-0000-4000-8000-000000000102',
  priya: '10000000-0000-4000-8000-000000000103',
  dev: '10000000-0000-4000-8000-000000000201',
  lena: '10000000-0000-4000-8000-000000000202',
  omar: '10000000-0000-4000-8000-000000000203',
  sara: '10000000-0000-4000-8000-000000000204',
  projectMarketing: '40000000-0000-4000-8000-000000000001',
  projectDashboard: '40000000-0000-4000-8000-000000000002',
  projectContent: '40000000-0000-4000-8000-000000000003',
  projectData: '40000000-0000-4000-8000-000000000004',
  projectOnboarding: '40000000-0000-4000-8000-000000000005',
  projectBrand: '40000000-0000-4000-8000-000000000006',
  projectCancelled: '40000000-0000-4000-8000-000000000007',
  proposalDevMarketing: '50000000-0000-4000-8000-000000000001',
  proposalLenaMarketing: '50000000-0000-4000-8000-000000000002',
  proposalLenaDashboard: '50000000-0000-4000-8000-000000000003',
  proposalSaraContent: '50000000-0000-4000-8000-000000000004',
  proposalDevData: '50000000-0000-4000-8000-000000000005',
  proposalOmarOnboarding: '50000000-0000-4000-8000-000000000006',
  proposalDevOnboarding: '50000000-0000-4000-8000-000000000007',
  proposalLenaBrand: '50000000-0000-4000-8000-000000000008',
  conversationDev: '60000000-0000-4000-8000-000000000001',
  notificationReceived: '80000000-0000-4000-8000-000000000001',
  notificationAccepted: '80000000-0000-4000-8000-000000000002',
  notificationRejected: '80000000-0000-4000-8000-000000000003',
  notificationCompleted: '80000000-0000-4000-8000-000000000004',
} as const;

function daysFromNow(days: number): Date {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  date.setUTCHours(12, 0, 0, 0);
  return date;
}

const SKILLS = [
  ['React', 'react'],
  ['TypeScript', 'typescript'],
  ['Node.js', 'nodejs'],
  ['Next.js', 'nextjs'],
  ['UI/UX Design', 'ui-ux-design'],
  ['Figma', 'figma'],
  ['Content Writing', 'content-writing'],
  ['SEO', 'seo'],
  ['Product Marketing', 'product-marketing'],
  ['Data Analysis', 'data-analysis'],
  ['PostgreSQL', 'postgresql'],
  ['Tailwind CSS', 'tailwind-css'],
  ['Brand Design', 'brand-design'],
  ['Mobile Development', 'mobile-development'],
] as const;

async function main(): Promise<void> {
  console.log('Seeding Handshake development data...');

  const clientHash = await bcrypt.hash(CLIENT_PASSWORD, 12);
  const freelancerHash = await bcrypt.hash(FREELANCER_PASSWORD, 12);
  const adminHash = await bcrypt.hash(ADMIN_PASSWORD, 12);

  const skillIds = new Map<string, string>();
  for (const [name, slug] of SKILLS) {
    const skill = await prisma.skill.upsert({
      where: { slug },
      update: { name },
      create: { name, slug },
    });
    skillIds.set(slug, skill.id);
  }

  const skillId = (slug: string): string => {
    const id = skillIds.get(slug);
    if (!id) throw new Error(`Missing seeded skill: ${slug}`);
    return id;
  };

  const people: Array<{
    id: string;
    email: string;
    name: string;
    role: 'CLIENT' | 'FREELANCER' | 'ADMIN';
    passwordHash: string;
    headline?: string;
    bio?: string;
    location?: string;
  }> = [
    {
      id: ID.admin,
      email: 'admin@folio.test',
      name: 'Ana Ortiz',
      role: 'ADMIN',
      passwordHash: adminHash,
      headline: 'Handshake marketplace operations',
      location: 'Remote',
    },
    {
      id: ID.maya,
      email: 'maya@folio.test',
      name: 'Maya Chen',
      role: 'CLIENT',
      passwordHash: clientHash,
      headline: 'Founder at Northstar Labs',
      bio: 'Building developer tools for small product teams. I care about clear scope, calm collaboration, and shipping useful things.',
      location: 'San Francisco, CA',
    },
    {
      id: ID.jonas,
      email: 'jonas@folio.test',
      name: 'Jonas Reed',
      role: 'CLIENT',
      passwordHash: clientHash,
      headline: 'Product lead at Fieldnote',
      bio: 'Product lead working on research workflows. I hire designers and engineers who like turning messy inputs into simple interfaces.',
      location: 'Berlin, Germany',
    },
    {
      id: ID.priya,
      email: 'priya@folio.test',
      name: 'Priya Nair',
      role: 'CLIENT',
      passwordHash: clientHash,
      headline: 'Marketing at Relay API',
      bio: 'I lead marketing for an API infrastructure platform. Looking for writers and designers who can explain technical ideas with clarity.',
      location: 'London, UK',
    },
    {
      id: ID.dev,
      email: 'dev@folio.test',
      name: 'Dev Patel',
      role: 'FREELANCER',
      passwordHash: freelancerHash,
      headline: 'Full-stack product engineer',
      bio: 'I build thoughtful web products with React, Node.js, and PostgreSQL. Five years of experience across early-stage startups and design-led agencies. I communicate clearly and ship in small, reviewable steps.',
      location: 'Toronto, Canada',
    },
    {
      id: ID.lena,
      email: 'lena@folio.test',
      name: 'Lena Fischer',
      role: 'FREELANCER',
      passwordHash: freelancerHash,
      headline: 'Product designer for complex tools',
      bio: 'Product designer focused on dashboards, onboarding, and design systems. I turn ambiguous workflows into calm, testable interfaces and leave teams with reusable components.',
      location: 'Amsterdam, Netherlands',
    },
    {
      id: ID.omar,
      email: 'omar@folio.test',
      name: 'Omar Haddad',
      role: 'FREELANCER',
      passwordHash: freelancerHash,
      headline: 'Frontend engineer, React specialist',
      bio: 'Frontend engineer with a soft spot for accessible interfaces and performance budgets. I have shipped onboarding flows and dashboards for fintech and climate products.',
      location: 'Dubai, UAE',
    },
    {
      id: ID.sara,
      email: 'sara@folio.test',
      name: 'Sara Kim',
      role: 'FREELANCER',
      passwordHash: freelancerHash,
      headline: 'Technical writer and content strategist',
      bio: 'Technical writer who makes developer products easier to adopt. I write tutorials, product guides, and content systems grounded in real user questions and search data.',
      location: 'Seoul, South Korea',
    },
  ];

  for (const person of people) {
    await prisma.user.upsert({
      where: { email: person.email },
      update: {
        name: person.name,
        role: person.role,
        passwordHash: person.passwordHash,
        headline: person.headline,
        bio: person.bio,
        location: person.location,
      },
      create: {
        id: person.id,
        email: person.email,
        name: person.name,
        role: person.role,
        passwordHash: person.passwordHash,
        headline: person.headline,
        bio: person.bio,
        location: person.location,
      },
    });
  }

  const users = await prisma.user.findMany({
    where: { email: { in: people.map((person) => person.email) } },
    select: { id: true, email: true, role: true },
  });
  const userId = (email: string): string => {
    const found = users.find((user) => user.email === email);
    if (!found) throw new Error(`Missing seeded user: ${email}`);
    return found.id;
  };

  await prisma.clientProfile.upsert({
    where: { userId: userId('maya@folio.test') },
    update: {},
    create: {
      userId: userId('maya@folio.test'),
      companyName: 'Northstar Labs',
      industry: 'Developer tools',
      website: 'https://example.com/northstar',
    },
  });
  await prisma.clientProfile.upsert({
    where: { userId: userId('jonas@folio.test') },
    update: {},
    create: {
      userId: userId('jonas@folio.test'),
      companyName: 'Fieldnote',
      industry: 'Productivity software',
      website: 'https://example.com/fieldnote',
    },
  });
  await prisma.clientProfile.upsert({
    where: { userId: userId('priya@folio.test') },
    update: {},
    create: {
      userId: userId('priya@folio.test'),
      companyName: 'Relay API',
      industry: 'API infrastructure',
      website: 'https://example.com/relay',
    },
  });

  const freelancerSeeds: Array<{
    email: string;
    title: string;
    hourlyRateCents: number;
    availability: 'AVAILABLE' | 'OPEN_TO_OFFERS' | 'NOT_AVAILABLE';
    experienceYears: number;
    portfolioUrl: string;
    skills: string[];
  }> = [
    {
      email: 'dev@folio.test',
      title: 'Full-stack developer',
      hourlyRateCents: 8500,
      availability: 'AVAILABLE',
      experienceYears: 5,
      portfolioUrl: 'https://example.com/dev',
      skills: ['react', 'typescript', 'nodejs', 'postgresql', 'tailwind-css'],
    },
    {
      email: 'lena@folio.test',
      title: 'Product designer',
      hourlyRateCents: 9000,
      availability: 'OPEN_TO_OFFERS',
      experienceYears: 7,
      portfolioUrl: 'https://example.com/lena',
      skills: ['ui-ux-design', 'figma', 'brand-design'],
    },
    {
      email: 'omar@folio.test',
      title: 'Frontend engineer',
      hourlyRateCents: 7500,
      availability: 'AVAILABLE',
      experienceYears: 4,
      portfolioUrl: 'https://example.com/omar',
      skills: ['react', 'typescript', 'tailwind-css', 'nextjs'],
    },
    {
      email: 'sara@folio.test',
      title: 'Technical writer',
      hourlyRateCents: 6000,
      availability: 'AVAILABLE',
      experienceYears: 6,
      portfolioUrl: 'https://example.com/sara',
      skills: ['content-writing', 'seo', 'product-marketing'],
    },
  ];

  for (const seed of freelancerSeeds) {
    const profile = await prisma.freelancerProfile.upsert({
      where: { userId: userId(seed.email) },
      update: {},
      create: {
        userId: userId(seed.email),
        title: seed.title,
        hourlyRateCents: seed.hourlyRateCents,
        availability: seed.availability,
        experienceYears: seed.experienceYears,
        portfolioUrl: seed.portfolioUrl,
      },
    });
    await prisma.freelancerSkill.createMany({
      data: seed.skills.map((slug) => ({ freelancerProfileId: profile.id, skillId: skillId(slug) })),
      skipDuplicates: true,
    });
  }

  const projectSeeds: Array<{
    id: string;
    clientEmail: string;
    assignedEmail?: string;
    title: string;
    description: string;
    category: string;
    budgetMinCents: number;
    budgetMaxCents: number;
    deadline: Date | null;
    status: 'OPEN' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
    completedAt?: Date;
    skills: string[];
  }> = [
    {
      id: ID.projectMarketing,
      clientEmail: 'maya@folio.test',
      title: 'Marketing site for a developer tools startup',
      description:
        'Northstar Labs needs a thoughtful marketing site for our CLI and hosted dashboard. We have brand copy and a rough information architecture, but need help shaping the story, designing a polished responsive experience, and building it in React. The site should explain the product to engineering leads without jargon, include pricing and docs entry points, and be easy for our small team to update. We value performance, accessibility, and clear handoff documentation.',
      category: 'Web Development',
      budgetMinCents: 200000,
      budgetMaxCents: 400000,
      deadline: daysFromNow(45),
      status: 'OPEN',
      skills: ['react', 'typescript', 'tailwind-css', 'ui-ux-design'],
    },
    {
      id: ID.projectDashboard,
      clientEmail: 'jonas@folio.test',
      title: 'Mobile-first redesign for a research dashboard',
      description:
        'Fieldnote helps product teams organize customer interviews. Our current dashboard works on desktop but falls apart on phones, and the navigation has grown confusing. We are looking for a product designer to audit the core flows, produce a mobile-first redesign, and deliver a clickable prototype plus a small component spec. We have existing research recordings and a design system foundation. Close collaboration with our two engineers is important.',
      category: 'UI/UX Design',
      budgetMinCents: 150000,
      budgetMaxCents: 250000,
      deadline: daysFromNow(30),
      status: 'OPEN',
      skills: ['ui-ux-design', 'figma'],
    },
    {
      id: ID.projectContent,
      clientEmail: 'priya@folio.test',
      title: 'Technical content series for an API platform',
      description:
        'Relay API is launching a new webhooks product and needs a six-part technical content series for developers. Each piece should solve a real integration question, include tested code samples, and fit our existing documentation style. We are looking for a writer who can interview our engineers, work from product docs, and propose a coherent editorial arc rather than six disconnected posts. SEO awareness matters, but usefulness comes first.',
      category: 'Content & Writing',
      budgetMinCents: 80000,
      budgetMaxCents: 150000,
      deadline: daysFromNow(60),
      status: 'OPEN',
      skills: ['content-writing', 'seo'],
    },
    {
      id: ID.projectData,
      clientEmail: 'maya@folio.test',
      title: 'Data pipeline health dashboard for internal operations',
      description:
        'We need an internal dashboard that shows the health of our ingestion pipelines: freshness, failure rates, latency, and recent incidents. Data currently lives in PostgreSQL and a small metrics API. The dashboard should support filtering by pipeline and time range, make anomalies obvious, and let on-call engineers jump to the relevant runbook. We expect a React frontend, a thin Node service if required, and clear setup documentation. Please include relevant data visualization experience in your proposal.',
      category: 'Data & Analytics',
      budgetMinCents: 400000,
      budgetMaxCents: 700000,
      deadline: daysFromNow(75),
      status: 'OPEN',
      skills: ['react', 'typescript', 'postgresql', 'data-analysis'],
    },
    {
      id: ID.projectOnboarding,
      clientEmail: 'jonas@folio.test',
      assignedEmail: 'omar@folio.test',
      title: 'Build a new onboarding flow for Fieldnote',
      description:
        'Our signup conversion is fine, but new teams struggle to reach their first useful research session. We need a frontend engineer to build a guided onboarding flow: workspace setup, a sample project, and a short interactive tour. The design is approved and available in Figma. The work is React and TypeScript against an existing API, with analytics events defined. We are looking for someone who can work independently, test edge cases, and leave the codebase better documented.',
      category: 'Web Development',
      budgetMinCents: 300000,
      budgetMaxCents: 500000,
      deadline: daysFromNow(20),
      status: 'IN_PROGRESS',
      skills: ['react', 'typescript', 'nextjs'],
    },
    {
      id: ID.projectBrand,
      clientEmail: 'priya@folio.test',
      assignedEmail: 'lena@folio.test',
      title: 'Brand identity refresh for a climate data startup',
      description:
        'We are refreshing the identity for a climate data startup preparing for its first enterprise sales cycle. The work includes a refined logo system, a restrained color and type system, presentation templates, and a short usage guide. The brand should feel credible and optimistic without drifting into generic green technology clichés. We have stakeholder interview notes and existing product screenshots. The final handoff should include editable source files and practical guidance for our small marketing team.',
      category: 'UI/UX Design',
      budgetMinCents: 250000,
      budgetMaxCents: 450000,
      deadline: daysFromNow(-15),
      status: 'COMPLETED',
      completedAt: daysFromNow(-10),
      skills: ['brand-design', 'figma', 'ui-ux-design'],
    },
    {
      id: ID.projectCancelled,
      clientEmail: 'maya@folio.test',
      title: 'Internal tool prototype for support triage',
      description:
        'An exploratory prototype for a support triage interface. This project was paused while we rework our support data model, so it is kept for history and will be reposted with a clearer brief later. The original scope included a React interface, saved filters, and a lightweight activity view backed by an existing API. No new proposals are being accepted.',
      category: 'Web Development',
      budgetMinCents: 100000,
      budgetMaxCents: 200000,
      deadline: null,
      status: 'CANCELLED',
      skills: ['react', 'typescript'],
    },
  ];

  for (const project of projectSeeds) {
    const existing = await prisma.project.findUnique({ where: { id: project.id }, select: { id: true } });
    if (existing) continue;

    await prisma.project.create({
      data: {
        id: project.id,
        clientId: userId(project.clientEmail),
        assignedFreelancerId: project.assignedEmail ? userId(project.assignedEmail) : null,
        title: project.title,
        description: project.description,
        category: project.category,
        budgetMinCents: project.budgetMinCents,
        budgetMaxCents: project.budgetMaxCents,
        deadline: project.deadline,
        status: project.status,
        completedAt: project.completedAt ?? null,
        skills: {
          create: project.skills.map((slug) => ({ skillId: skillId(slug) })),
        },
      },
    });
  }

  const proposalSeeds: Prisma.ProposalCreateManyInput[] = [
    {
      id: ID.proposalDevMarketing,
      projectId: ID.projectMarketing,
      freelancerId: userId('dev@folio.test'),
      coverLetter:
        'Hi Maya — I have built several marketing sites for developer-facing products, including one for a CLI startup where the main challenge was explaining the product without oversimplifying it. I would start by tightening the information architecture around three questions: what the product does, why it is different, and how quickly a team can try it. I can handle the React build, responsive polish, and handoff. I am comfortable coordinating with a designer if you already have one, or covering the interface design myself. I estimate three weeks for the first release.',
      bidAmountCents: 320000,
      estimatedDays: 21,
      status: 'PENDING',
      createdAt: daysFromNow(-2),
    },
    {
      id: ID.proposalLenaMarketing,
      projectId: ID.projectMarketing,
      freelancerId: userId('lena@folio.test'),
      coverLetter:
        'Hello Maya. Your brief suggests the site needs to earn trust with engineering leads while staying warm and human. I would focus the first week on message hierarchy and a small set of page prototypes, then build a clean component system that your team can extend. I have attached relevant dashboard and marketing work in my profile. I am happy to collaborate with a developer of your choice or bring in my regular React partner. The timeline below includes a review round after each major section.',
      bidAmountCents: 380000,
      estimatedDays: 28,
      status: 'PENDING',
      createdAt: daysFromNow(-1),
    },
    {
      id: ID.proposalLenaDashboard,
      projectId: ID.projectDashboard,
      freelancerId: userId('lena@folio.test'),
      coverLetter:
        'Jonas, I specialize in research and productivity tools where the information density is high but the interface needs to stay calm. I would audit the existing flows against your research, identify the three highest-friction mobile tasks, and prototype those before touching the rest of the dashboard. Deliverables would include a Figma prototype, a responsive component spec, and a short walkthrough for your engineers. I have included two dashboard case studies in my profile and can start next week.',
      bidAmountCents: 220000,
      estimatedDays: 24,
      status: 'PENDING',
      createdAt: daysFromNow(-3),
    },
    {
      id: ID.proposalSaraContent,
      projectId: ID.projectContent,
      freelancerId: userId('sara@folio.test'),
      coverLetter:
        'Hi Priya — webhooks are easy to describe and surprisingly hard to teach. I would structure the series around real integration decisions: receiving an event, verifying it, handling retries, testing locally, monitoring failures, and choosing an event strategy at scale. I would interview your engineers for the details, write and test the samples, and deliver each piece with a short editorial summary so your team can review quickly. I have written developer tutorials for API platforms and can share examples. I suggest a kickoff with your docs lead to align terminology.',
      bidAmountCents: 120000,
      estimatedDays: 30,
      status: 'PENDING',
      createdAt: daysFromNow(-1),
    },
    {
      id: ID.proposalDevData,
      projectId: ID.projectData,
      freelancerId: userId('dev@folio.test'),
      coverLetter:
        'Maya, I have built internal observability dashboards with React, TypeScript, and PostgreSQL, including one for a data ingestion team where freshness and incident context were the core needs. I would start with a short discovery session to map the pipeline model and the on-call decisions the dashboard supports. Then I would build the filters and anomaly views first, with realistic seeded data, before layering in runbook links. I can work within your existing metrics API and document the queries clearly. Happy to share a relevant architecture outline before we begin.',
      bidAmountCents: 560000,
      estimatedDays: 35,
      status: 'PENDING',
      createdAt: daysFromNow(-4),
    },
    {
      id: ID.proposalOmarOnboarding,
      projectId: ID.projectOnboarding,
      freelancerId: userId('omar@folio.test'),
      coverLetter:
        'Hi Jonas. I have shipped two onboarding flows in React and Next.js, including a guided setup for a fintech workspace that reduced time-to-first-action by roughly a third. I would begin by reading the approved Figma and tracing the existing API calls end to end. I like to instrument each step, test empty and error states, and keep the implementation small enough to review. I can start immediately and will flag any API gaps early rather than working around them silently. The estimate includes a week for QA and documentation.',
      bidAmountCents: 420000,
      estimatedDays: 26,
      status: 'ACCEPTED',
      createdAt: daysFromNow(-18),
    },
    {
      id: ID.proposalDevOnboarding,
      projectId: ID.projectOnboarding,
      freelancerId: userId('dev@folio.test'),
      coverLetter:
        'Jonas, I am interested in the onboarding rebuild. My experience with React and Node would let me handle the frontend and any small API adjustments without another handoff. I would work from the Figma, implement the flow incrementally, and add analytics and tests as I go. I have not worked in Next.js as heavily as React, but I am comfortable with the framework and can ramp up quickly. I would appreciate a short call to understand the current API constraints before finalizing the plan.',
      bidAmountCents: 460000,
      estimatedDays: 30,
      status: 'REJECTED',
      createdAt: daysFromNow(-17),
    },
    {
      id: ID.proposalLenaBrand,
      projectId: ID.projectBrand,
      freelancerId: userId('lena@folio.test'),
      coverLetter:
        'Priya, I would love to help with this refresh. Climate data is a category where credibility matters, and the visual language should come from the precision of your data rather than generic environmental imagery. I would run a short stakeholder workshop, build two restrained directions, and refine one into a full identity system with templates and a practical usage guide. I have completed several brand systems for technical teams and can provide editable source files at handoff. The timeline below includes one round of stakeholder review.',
      bidAmountCents: 390000,
      estimatedDays: 40,
      status: 'ACCEPTED',
      createdAt: daysFromNow(-70),
    },
  ];

  for (const proposal of proposalSeeds) {
    await prisma.proposal.upsert({
      where: { projectId_freelancerId: { projectId: proposal.projectId, freelancerId: proposal.freelancerId } },
      update: {},
      create: proposal,
    });
  }

  const notificationSeeds: Prisma.NotificationCreateManyInput[] = [
    {
      id: ID.notificationReceived,
      userId: userId('maya@folio.test'),
      type: 'PROPOSAL_RECEIVED',
      title: 'New proposal on your project',
      body: 'Dev Patel submitted a proposal for “Marketing site for a developer tools startup”.',
      link: `/projects/${ID.projectMarketing}`,
      projectId: ID.projectMarketing,
      createdAt: daysFromNow(-2),
    },
    {
      id: ID.notificationAccepted,
      userId: userId('omar@folio.test'),
      type: 'PROPOSAL_ACCEPTED',
      title: 'Your proposal was accepted',
      body: 'Jonas Reed accepted your proposal for “Build a new onboarding flow for Fieldnote”.',
      link: `/projects/${ID.projectOnboarding}`,
      projectId: ID.projectOnboarding,
      readAt: daysFromNow(-17),
      createdAt: daysFromNow(-18),
    },
    {
      id: ID.notificationRejected,
      userId: userId('dev@folio.test'),
      type: 'PROPOSAL_REJECTED',
      title: 'Proposal update',
      body: 'Another proposal was selected for “Build a new onboarding flow for Fieldnote”.',
      link: `/projects/${ID.projectOnboarding}`,
      projectId: ID.projectOnboarding,
      createdAt: daysFromNow(-17),
    },
    {
      id: ID.notificationCompleted,
      userId: userId('lena@folio.test'),
      type: 'PROJECT_COMPLETED',
      title: 'Project marked complete',
      body: 'Priya Nair marked “Brand identity refresh for a climate data startup” complete.',
      link: `/projects/${ID.projectBrand}`,
      projectId: ID.projectBrand,
      createdAt: daysFromNow(-10),
    },
  ];
  await prisma.notification.createMany({ data: notificationSeeds, skipDuplicates: true });

  await prisma.conversation.upsert({
    where: { id: ID.conversationDev },
    update: {},
    create: {
      id: ID.conversationDev,
      userId: userId('dev@folio.test'),
      title: 'Find React projects under $3,000',
    },
  });
  await prisma.message.createMany({
    data: [
      {
        id: '70000000-0000-4000-8000-000000000001',
        conversationId: ID.conversationDev,
        role: 'USER',
        content: 'Find React projects under $3,000',
        createdAt: daysFromNow(-1),
      },
      {
        id: '70000000-0000-4000-8000-000000000002',
        conversationId: ID.conversationDev,
        role: 'ASSISTANT',
        content:
          'There are no open React projects with a budget ceiling under $3,000 right now. The open projects under that ceiling are:\n\n• Mobile-first redesign for a research dashboard — $1,500–$2,500 (UI/UX Design)\n• Technical content series for an API platform — $800–$1,500 (Content & Writing)\n\nThe closest React project is “Marketing site for a developer tools startup” at $2,000–$4,000, whose ceiling is above your budget. Broaden the budget or skills filter for more options.',
        mode: 'LOCAL',
        createdAt: daysFromNow(-1),
      },
    ],
    skipDuplicates: true,
  });

  const counts = await Promise.all([
    prisma.user.count(),
    prisma.skill.count(),
    prisma.project.count(),
    prisma.proposal.count(),
    prisma.conversation.count(),
  ]);
  console.log(
    `Seed complete: ${counts[0]} users, ${counts[1]} skills, ${counts[2]} projects, ${counts[3]} proposals, ${counts[4]} conversations.`,
  );
  console.log('Demo accounts:');
  console.log('  Clients:    maya@folio.test, jonas@folio.test, priya@folio.test / Client123!');
  console.log('  Freelancers: dev@folio.test, lena@folio.test, omar@folio.test, sara@folio.test / Freelance123!');
  console.log('  Admin:      admin@folio.test / Admin123!');
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
