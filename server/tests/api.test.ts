import { createHmac } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { app } from '../src/app.js';
import { subscribeToNotifications } from '../src/services/notification.events.js';
import { loginLimiter } from '../src/middleware/rateLimits.js';
import {
  createProject,
  createSkill,
  createUser,
  prisma,
  resetDatabase,
  TEST_PASSWORD,
} from './helpers.js';

type Agent = ReturnType<typeof request.agent>;

async function loginAgent(email: string): Promise<Agent> {
  const agent = request.agent(app);
  const response = await agent.post('/api/auth/login').send({ email, password: TEST_PASSWORD });
  expect(response.status).toBe(200);
  return agent;
}

let reactSkill: { id: string };
let typescriptSkill: { id: string };
let figmaSkill: { id: string };

let alice: { id: string; email: string };
let bob: { id: string; email: string };
let fiona: { id: string; email: string };
let gabe: { id: string; email: string };
let adminUser: { id: string; email: string };
let suspendable: { id: string; email: string };

let openProject1: { id: string; title: string };
let openProject2: { id: string; title: string };
let aiProject: { id: string; title: string };
let withdrawProject: { id: string };
let rejectProject: { id: string };
let inProgressProject: { id: string };
let cancelledProject: { id: string; title: string };

let aliceAgent: Agent;
let bobAgent: Agent;
let fionaAgent: Agent;
let gabeAgent: Agent;
let adminAgent: Agent;

let fionaProposalId: string;
let gabeProposalId: string;

beforeAll(async () => {
  await resetDatabase();

  reactSkill = await createSkill('React', 'react');
  typescriptSkill = await createSkill('TypeScript', 'typescript');
  figmaSkill = await createSkill('Figma', 'figma');

  alice = await createUser({
    role: 'CLIENT',
    email: 'alice@example.test',
    name: 'Alice Morgan',
    headline: 'Founder at Acme Analytics',
    companyName: 'Acme Analytics',
    location: 'London, UK',
  });
  bob = await createUser({
    role: 'CLIENT',
    email: 'bob@example.test',
    name: 'Bob Chen',
    companyName: 'Fieldnote',
  });
  fiona = await createUser({
    role: 'FREELANCER',
    email: 'fiona@example.test',
    name: 'Fiona Patel',
    headline: 'Full-stack product engineer',
    bio: 'I build accessible web products with React and TypeScript.',
    title: 'Full-stack engineer',
    hourlyRateCents: 8000,
    experienceYears: 5,
    skillIds: [reactSkill.id, typescriptSkill.id],
  });
  gabe = await createUser({
    role: 'FREELANCER',
    email: 'gabe@example.test',
    name: 'Gabe Rivera',
    headline: 'Product designer',
    title: 'Product designer',
    hourlyRateCents: 9000,
    experienceYears: 7,
    skillIds: [figmaSkill.id],
  });
  adminUser = await createUser({
    role: 'ADMIN',
    email: 'admin@example.test',
    name: 'Ada Admin',
  });
  suspendable = await createUser({
    role: 'FREELANCER',
    email: 'suspendable@example.test',
    name: 'Sam Suspendable',
    title: 'Writer',
  });

  openProject1 = await createProject({
    clientId: alice.id,
    title: 'Build a React analytics dashboard',
    category: 'Web Development',
    budgetMinCents: 200_000,
    budgetMaxCents: 300_000,
    skillIds: [reactSkill.id, typescriptSkill.id],
    deadline: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
  });
  openProject2 = await createProject({
    clientId: bob.id,
    title: 'Design a calm onboarding flow',
    category: 'UI/UX Design',
    budgetMinCents: 150_000,
    budgetMaxCents: 250_000,
    skillIds: [figmaSkill.id],
    deadline: new Date(Date.now() + 20 * 24 * 60 * 60 * 1000),
  });
  aiProject = await createProject({
    clientId: alice.id,
    title: 'React component library for design tokens',
    category: 'Web Development',
    budgetMinCents: 120_000,
    budgetMaxCents: 180_000,
    skillIds: [reactSkill.id, typescriptSkill.id],
  });
  withdrawProject = await createProject({
    clientId: alice.id,
    title: 'Withdrawable mobile analytics project',
  });
  rejectProject = await createProject({
    clientId: alice.id,
    title: 'Rejectable content strategy project',
  });
  inProgressProject = await createProject({
    clientId: bob.id,
    title: 'Ongoing mobile redesign engagement',
    status: 'IN_PROGRESS',
    assignedFreelancerId: gabe.id,
  });
  cancelledProject = await createProject({
    clientId: bob.id,
    title: 'Paused internal tool prototype',
    status: 'CANCELLED',
  });

  aliceAgent = await loginAgent(alice.email);
  bobAgent = await loginAgent(bob.email);
  fionaAgent = await loginAgent(fiona.email);
  gabeAgent = await loginAgent(gabe.email);
  adminAgent = await loginAgent(adminUser.email);
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('public endpoints', () => {
  it('reports health and security headers', async () => {
    const response = await request(app).get('/api/health');
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ status: 'ok', database: 'up' });
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['x-request-id']).toBeTruthy();
  });

  it('returns real public stats and the skill catalog', async () => {
    const stats = await request(app).get('/api/stats');
    expect(stats.status).toBe(200);
    expect(stats.body.stats.openProjects).toBeGreaterThanOrEqual(5);
    expect(stats.body.stats.freelancers).toBeGreaterThanOrEqual(3);

    const skills = await request(app).get('/api/skills');
    expect(skills.status).toBe(200);
    expect(skills.body.skills.map((skill: { name: string }) => skill.name)).toContain('React');
  });

  it('lists only open projects and supports filters, sorting, and pagination', async () => {
    const all = await request(app).get('/api/projects?pageSize=50');
    expect(all.status).toBe(200);
    expect(all.body.projects.length).toBeGreaterThanOrEqual(5);
    expect(
      all.body.projects.every((project: { status: string }) => project.status === 'OPEN'),
    ).toBe(true);
    expect(
      all.body.projects.some(
        (project: { title: string }) => project.title === cancelledProject.title,
      ),
    ).toBe(false);

    const keyword = await request(app).get('/api/projects?q=analytics');
    expect(keyword.status).toBe(200);
    expect(
      keyword.body.projects.some((project: { id: string }) => project.id === openProject1.id),
    ).toBe(true);

    const category = await request(app).get('/api/projects?category=UI%2FUX%20Design');
    expect(
      category.body.projects.some((project: { id: string }) => project.id === openProject2.id),
    ).toBe(true);

    const skill = await request(app).get(`/api/projects?skills=${figmaSkill.id}`);
    expect(
      skill.body.projects.some((project: { id: string }) => project.id === openProject2.id),
    ).toBe(true);

    const sorted = await request(app).get('/api/projects?sort=budget_desc&pageSize=50');
    const budgets = sorted.body.projects.map(
      (project: { budgetMaxCents: number }) => project.budgetMaxCents,
    );
    expect(budgets).toEqual([...budgets].sort((a: number, b: number) => b - a));

    const paged = await request(app).get('/api/projects?pageSize=1&page=1');
    expect(paged.body.projects).toHaveLength(1);
    expect(paged.body.pagination.pageSize).toBe(1);
    expect(paged.body.pagination.totalPages).toBeGreaterThanOrEqual(5);

    const invalid = await request(app).get('/api/projects?pageSize=51');
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns project detail without private data and 404s for missing projects', async () => {
    const response = await request(app).get(`/api/projects/${openProject1.id}`);
    expect(response.status).toBe(200);
    expect(response.body.project.title).toBe(openProject1.title);
    expect(response.body.project.myProposal).toBeNull();
    expect(response.body.project.client.email).toBeUndefined();
    expect(response.body.project.skills.map((skill: { name: string }) => skill.name)).toContain(
      'React',
    );

    const missing = await request(app).get(
      '/api/projects/00000000-0000-4000-8000-000000000000',
    );
    expect(missing.status).toBe(404);

    const malformed = await request(app).get('/api/projects/not-a-uuid');
    expect(malformed.status).toBe(400);
  });
});

describe('authentication', () => {
  it('rejects unauthenticated private requests', async () => {
    const response = await request(app).get('/api/auth/me');
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('validates registration input and does not allow admin self-registration', async () => {
    const weak = await request(app).post('/api/auth/register').send({
      name: 'Weak Password',
      email: 'weak@example.test',
      password: 'short',
      role: 'FREELANCER',
    });
    expect(weak.status).toBe(400);
    expect(weak.body.error.fields.password).toBeDefined();

    const admin = await request(app).post('/api/auth/register').send({
      name: 'Sneaky Admin',
      email: 'sneaky@example.test',
      password: 'StrongPass123!',
      role: 'ADMIN',
    });
    expect(admin.status).toBe(400);
  });

  it('registers a freelancer with an HttpOnly cookie, creates a profile, and logs out', async () => {
    const agent = request.agent(app);
    const response = await agent.post('/api/auth/register').send({
      name: 'New Freelancer',
      email: 'newfreelancer@example.test',
      password: 'StrongPass123!',
      role: 'FREELANCER',
    });

    expect(response.status).toBe(201);
    expect(response.body.user.role).toBe('FREELANCER');
    expect(response.body.user.passwordHash).toBeUndefined();
    expect(response.body.token).toBeUndefined();

    const cookies = ([] as string[]).concat(response.headers['set-cookie'] ?? []).join(';');
    expect(cookies).toContain('handshake_session=');
    expect(cookies).toMatch(/HttpOnly/i);
    expect(cookies).toMatch(/SameSite=Lax/i);

    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe('newfreelancer@example.test');

    const profile = await agent.get('/api/users/profile');
    expect(profile.status).toBe(200);
    expect(profile.body.profile.freelancerProfile).not.toBeNull();

    const logout = await agent.post('/api/auth/logout');
    expect(logout.status).toBe(204);
    const after = await agent.get('/api/auth/me');
    expect(after.status).toBe(401);
  });

  it('changes the password, revokes other sessions, and keeps the current session', async () => {
    const current = request.agent(app);
    const other = request.agent(app);
    const email = 'passwordchange@example.test';
    const oldPassword = 'StrongPass123!';
    const newPassword = 'NewStrongPass456!';

    const registered = await current.post('/api/auth/register').send({
      name: 'Password Change',
      email,
      password: oldPassword,
      role: 'CLIENT',
    });
    expect(registered.status).toBe(201);

    const otherLogin = await other.post('/api/auth/login').send({ email, password: oldPassword });
    expect(otherLogin.status).toBe(200);

    const wrongCurrent = await current.patch('/api/auth/password').send({
      currentPassword: 'WrongPass123!',
      newPassword,
    });
    expect(wrongCurrent.status).toBe(401);

    const changed = await current.patch('/api/auth/password').send({
      currentPassword: oldPassword,
      newPassword,
    });
    expect(changed.status).toBe(204);

    const currentMe = await current.get('/api/auth/me');
    expect(currentMe.status).toBe(200);
    const otherMe = await other.get('/api/auth/me');
    expect(otherMe.status).toBe(401);

    const oldLogin = await request(app).post('/api/auth/login').send({ email, password: oldPassword });
    expect(oldLogin.status).toBe(401);
    const newLogin = await request(app).post('/api/auth/login').send({ email, password: newPassword });
    expect(newLogin.status).toBe(200);
  });

  it('rejects duplicate registration and invalid credentials', async () => {
    const duplicate = await request(app).post('/api/auth/register').send({
      name: 'Alice Again',
      email: alice.email,
      password: 'StrongPass123!',
      role: 'CLIENT',
    });
    expect(duplicate.status).toBe(409);

    const invalid = await request(app)
      .post('/api/auth/login')
      .send({ email: alice.email, password: 'WrongPass123!' });
    expect(invalid.status).toBe(401);
    expect(invalid.body.error.code).toBe('UNAUTHENTICATED');
  });
});

describe('role-based access control', () => {
  it('prevents freelancers and anonymous users from creating projects', async () => {
    const payload = {
      title: 'A project a freelancer should not create',
      description:
        'This description is long enough to satisfy validation and represents an attempt to bypass role checks on project creation.',
      category: 'Web Development',
      budgetMinCents: 100_000,
      budgetMaxCents: 200_000,
      skillIds: [reactSkill.id],
    };

    const freelancer = await fionaAgent.post('/api/projects').send(payload);
    expect(freelancer.status).toBe(403);

    const anonymous = await request(app).post('/api/projects').send(payload);
    expect(anonymous.status).toBe(401);
  });

  it('prevents clients from submitting proposals and freelancers from admin endpoints', async () => {
    const proposal = await aliceAgent.post(`/api/projects/${openProject2.id}/proposals`).send({
      coverLetter:
        'This cover letter is long enough to pass validation but comes from a client account, which must not be allowed to apply.',
      bidAmountCents: 100_000,
      estimatedDays: 14,
    });
    expect(proposal.status).toBe(403);

    const admin = await fionaAgent.get('/api/admin/overview');
    expect(admin.status).toBe(403);

    const clientAdmin = await aliceAgent.get('/api/admin/overview');
    expect(clientAdmin.status).toBe(403);
  });
});

describe('project lifecycle', () => {
  it('creates, updates, and validates projects for their owner', async () => {
    const created = await aliceAgent.post('/api/projects').send({
      title: 'A brand new analytics integration',
      description:
        'We need a careful integration between our product analytics tool and a new reporting surface. The work includes data modelling, API wiring, and a small React interface.',
      category: 'Web Development',
      budgetMinCents: 250_000,
      budgetMaxCents: 450_000,
      deadline: new Date(Date.now() + 25 * 24 * 60 * 60 * 1000).toISOString(),
      skillIds: [reactSkill.id, typescriptSkill.id],
    });
    expect(created.status).toBe(201);
    expect(created.body.project.skills).toHaveLength(2);
    expect(created.body.project.client.id).toBe(alice.id);

    const projectId = created.body.project.id;
    const updated = await aliceAgent
      .patch(`/api/projects/${projectId}`)
      .send({ title: 'A refined analytics integration' });
    expect(updated.status).toBe(200);
    expect(updated.body.project.title).toBe('A refined analytics integration');

    const otherClient = await bobAgent
      .patch(`/api/projects/${projectId}`)
      .send({ title: 'Hijacked title' });
    expect(otherClient.status).toBe(403);

    const freelancer = await fionaAgent
      .patch(`/api/projects/${projectId}`)
      .send({ title: 'Freelancer edit' });
    expect(freelancer.status).toBe(403);

    const reversedBudget = await aliceAgent.post('/api/projects').send({
      title: 'A valid title but reversed budget',
      description:
        'This description is comfortably long enough to pass validation. The only problem is the reversed budget range in the payload.',
      category: 'Web Development',
      budgetMinCents: 400_000,
      budgetMaxCents: 200_000,
      skillIds: [reactSkill.id],
    });
    expect(reversedBudget.status).toBe(400);
    expect(reversedBudget.body.error.fields.budgetMaxCents).toBeDefined();

    const unknownSkill = await aliceAgent.post('/api/projects').send({
      title: 'A valid title with an unknown skill',
      description:
        'This description is comfortably long enough to pass validation. The only problem is the unknown skill identifier in the payload.',
      category: 'Web Development',
      budgetMinCents: 100_000,
      budgetMaxCents: 200_000,
      skillIds: ['00000000-0000-4000-8000-000000000000'],
    });
    expect(unknownSkill.status).toBe(400);

    const cancelled = await aliceAgent.post(`/api/projects/${projectId}/cancel`);
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.project.status).toBe('CANCELLED');

    const proposalToCancelled = await fionaAgent
      .post(`/api/projects/${projectId}/proposals`)
      .send({
        coverLetter:
          'This proposal is long enough to pass validation, but the project has been cancelled and must reject new proposals.',
        bidAmountCents: 200_000,
        estimatedDays: 20,
      });
    expect(proposalToCancelled.status).toBe(409);
  });
});

describe('proposals', () => {
  it('accepts one proposal per project and rejects duplicates', async () => {
    const first = await fionaAgent.post(`/api/projects/${openProject1.id}/proposals`).send({
      coverLetter:
        'I have built several analytics dashboards with React and TypeScript. I would start by clarifying the metrics that matter, then build the smallest useful version for review before expanding.',
      bidAmountCents: 250_000,
      estimatedDays: 21,
    });
    expect(first.status).toBe(201);
    expect(first.body.proposal.status).toBe('PENDING');
    fionaProposalId = first.body.proposal.id;

    const duplicate = await fionaAgent.post(`/api/projects/${openProject1.id}/proposals`).send({
      coverLetter:
        'A second proposal from the same freelancer should be blocked by the database unique constraint and the service check.',
      bidAmountCents: 240_000,
      estimatedDays: 20,
    });
    expect(duplicate.status).toBe(409);

    const second = await gabeAgent.post(`/api/projects/${openProject1.id}/proposals`).send({
      coverLetter:
        'I would bring a design perspective to the dashboard. My plan is to audit the current flows, prototype the key screens, and hand off a component specification.',
      bidAmountCents: 280_000,
      estimatedDays: 28,
    });
    expect(second.status).toBe(201);
    gabeProposalId = second.body.proposal.id;

    const detail = await fionaAgent.get(`/api/projects/${openProject1.id}`);
    expect(detail.body.project.myProposal.id).toBe(fionaProposalId);

    const list = await aliceAgent.get(`/api/projects/${openProject1.id}/proposals`);
    expect(list.status).toBe(200);
    expect(list.body.proposals).toHaveLength(2);

    const otherClient = await bobAgent.get(`/api/projects/${openProject1.id}/proposals`);
    expect(otherClient.status).toBe(403);

    const freelancerList = await fionaAgent.get(`/api/projects/${openProject1.id}/proposals`);
    expect(freelancerList.status).toBe(403);
  });

  it('lets a freelancer withdraw only their own pending proposal', async () => {
    const submitted = await fionaAgent.post(`/api/projects/${withdrawProject.id}/proposals`).send({
      coverLetter:
        'I am submitting this proposal only to exercise the withdrawal flow. The cover letter is long enough to satisfy validation requirements.',
      bidAmountCents: 120_000,
      estimatedDays: 14,
    });
    expect(submitted.status).toBe(201);
    const proposalId = submitted.body.proposal.id;

    const notOwner = await gabeAgent.patch(`/api/proposals/${proposalId}/withdraw`);
    expect(notOwner.status).toBe(404);

    const withdrawn = await fionaAgent.patch(`/api/proposals/${proposalId}/withdraw`);
    expect(withdrawn.status).toBe(200);
    expect(withdrawn.body.proposal.status).toBe('WITHDRAWN');

    const again = await fionaAgent.patch(`/api/proposals/${proposalId}/withdraw`);
    expect(again.status).toBe(409);
  });

  it('lets a client reject a pending proposal and notifies the freelancer', async () => {
    const submitted = await gabeAgent.post(`/api/projects/${rejectProject.id}/proposals`).send({
      coverLetter:
        'This proposal is intended for the rejection flow. It is long enough to satisfy validation and represents a genuine attempt to help.',
      bidAmountCents: 130_000,
      estimatedDays: 18,
    });
    expect(submitted.status).toBe(201);

    const rejected = await aliceAgent.patch(
      `/api/proposals/${submitted.body.proposal.id}/reject`,
    );
    expect(rejected.status).toBe(200);
    expect(rejected.body.proposal.status).toBe('REJECTED');

    const again = await aliceAgent.patch(`/api/proposals/${submitted.body.proposal.id}/reject`);
    expect(again.status).toBe(409);

    const notifications = await gabeAgent.get('/api/notifications');
    expect(
      notifications.body.notifications.some(
        (notification: { type: string }) => notification.type === 'PROPOSAL_REJECTED',
      ),
    ).toBe(true);
  });

  it('accepts atomically, rejects siblings, and assigns the freelancer', async () => {
    const notOwner = await bobAgent.patch(`/api/proposals/${fionaProposalId}/accept`);
    expect(notOwner.status).toBe(403);

    const accepted = await aliceAgent.patch(`/api/proposals/${fionaProposalId}/accept`);
    expect(accepted.status).toBe(200);
    expect(accepted.body.proposal.status).toBe('ACCEPTED');

    const project = await aliceAgent.get(`/api/projects/${openProject1.id}`);
    expect(project.body.project.status).toBe('IN_PROGRESS');
    expect(project.body.project.assignedFreelancer.id).toBe(fiona.id);

    const proposals = await aliceAgent.get(`/api/projects/${openProject1.id}/proposals`);
    const sibling = proposals.body.proposals.find(
      (proposal: { id: string }) => proposal.id === gabeProposalId,
    );
    expect(sibling.status).toBe('REJECTED');

    const fionaNotifications = await fionaAgent.get('/api/notifications');
    expect(
      fionaNotifications.body.notifications.some(
        (notification: { type: string }) => notification.type === 'PROPOSAL_ACCEPTED',
      ),
    ).toBe(true);

    const gabeNotifications = await gabeAgent.get('/api/notifications');
    expect(
      gabeNotifications.body.notifications.some(
        (notification: { type: string; body: string }) =>
          notification.type === 'PROPOSAL_REJECTED' &&
          notification.body.includes('Another proposal'),
      ),
    ).toBe(true);

    const again = await aliceAgent.patch(`/api/proposals/${fionaProposalId}/accept`);
    expect(again.status).toBe(409);

    const removedFromOpen = await request(app).get('/api/projects?pageSize=50');
    expect(
      removedFromOpen.body.projects.some(
        (item: { id: string }) => item.id === openProject1.id,
      ),
    ).toBe(false);
  });

  it('creates a database-priced Razorpay order and verifies payment status', async () => {
    await prisma.project.update({
      where: { id: openProject1.id },
      data: { currency: 'INR' },
    });
    const acceptedProposal = await prisma.proposal.findUniqueOrThrow({
      where: { id: fionaProposalId },
      select: { bidAmountCents: true },
    });
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      const isOrderRequest = url === 'https://api.razorpay.com/v1/orders';
      return new Response(
        JSON.stringify(
          isOrderRequest
            ? {
                id: 'order_test_handshake',
                amount: acceptedProposal.bidAmountCents,
                currency: 'INR',
                status: 'created',
              }
            : {
                id: 'pay_test_handshake',
                order_id: 'order_test_handshake',
                amount: acceptedProposal.bidAmountCents,
                currency: 'INR',
                status: 'captured',
              },
        ),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    });

    try {
      const wrongOwner = await bobAgent
        .post('/api/payments/create-order')
        .send({ projectId: openProject1.id });
      expect(wrongOwner.status).toBe(403);
      expect(fetchMock).not.toHaveBeenCalled();

      const created = await aliceAgent
        .post('/api/payments/create-order')
        .send({ projectId: openProject1.id });
      expect(created.status).toBe(201);
      expect(created.body).toMatchObject({
        orderId: 'order_test_handshake',
        amount: acceptedProposal.bidAmountCents,
        currency: 'INR',
        keyId: process.env.RAZORPAY_KEY_ID,
      });

      const duplicate = await aliceAgent
        .post('/api/payments/create-order')
        .send({ projectId: openProject1.id });
      expect(duplicate.status).toBe(201);
      expect(duplicate.body.paymentId).toBe(created.body.paymentId);
      expect(fetchMock).toHaveBeenCalledOnce();

      const keySecret = process.env.RAZORPAY_KEY_SECRET!;
      const razorpayPaymentId = 'pay_test_handshake';
      const checkoutSignature = createHmac('sha256', keySecret)
        .update(`${created.body.orderId}|${razorpayPaymentId}`)
        .digest('hex');
      const verified = await aliceAgent.post('/api/payments/verify').send({
        paymentId: created.body.paymentId,
        razorpay_order_id: created.body.orderId,
        razorpay_payment_id: razorpayPaymentId,
        razorpay_signature: checkoutSignature,
      });
      expect(verified.status).toBe(200);
      expect(verified.body.payment.status).toBe('PAID');
      expect(verified.body.payment.amountMinor).toBe(acceptedProposal.bidAmountCents);

      const paymentStatus = await fionaAgent.get(`/api/payments/${created.body.paymentId}`);
      expect(paymentStatus.status).toBe(200);
      expect(paymentStatus.body.payment.status).toBe('PAID');

      const projectPayment = await aliceAgent.get(`/api/payments/project/${openProject1.id}`);
      expect(projectPayment.status).toBe(200);
      expect(projectPayment.body.payment.id).toBe(created.body.paymentId);

      const alreadyPaid = await aliceAgent
        .post('/api/payments/create-order')
        .send({ projectId: openProject1.id });
      expect(alreadyPaid.status).toBe(409);
    } finally {
      fetchMock.mockRestore();
    }
  });

  it('completes projects only for their owner and only while in progress', async () => {
    const freelancer = await fionaAgent.post(`/api/projects/${openProject1.id}/complete`);
    expect(freelancer.status).toBe(403);

    const wrongClient = await bobAgent.post(`/api/projects/${openProject1.id}/complete`);
    expect(wrongClient.status).toBe(403);

    const completed = await aliceAgent.post(`/api/projects/${openProject1.id}/complete`);
    expect(completed.status).toBe(200);
    expect(completed.body.project.status).toBe('COMPLETED');
    expect(completed.body.project.completedAt).toBeTruthy();

    const again = await aliceAgent.post(`/api/projects/${openProject1.id}/complete`);
    expect(again.status).toBe(409);

    const notification = await fionaAgent.get('/api/notifications');
    expect(
      notification.body.notifications.some(
        (item: { type: string }) => item.type === 'PROJECT_COMPLETED',
      ),
    ).toBe(true);
  });
});

describe('notifications', () => {
  it('requires authentication for push subscription management', async () => {
    const publicKey = await request(app).get('/api/notifications/push/public-key');
    expect(publicKey.status).toBe(401);

    const subscription = await request(app)
      .post('/api/notifications/push/subscriptions')
      .send({
        endpoint: 'https://fcm.googleapis.com/fcm/send/test-subscription',
        keys: { p256dh: 'public-key', auth: 'auth-secret' },
      });
    expect(subscription.status).toBe(401);
  });

  it('stores and removes only the signed-in user’s push subscription', async () => {
    const subscription = {
      endpoint: 'https://fcm.googleapis.com/fcm/send/alice-test-subscription',
      keys: { p256dh: 'public-key', auth: 'auth-secret' },
    };
    const saved = await aliceAgent.post('/api/notifications/push/subscriptions').send(subscription);
    expect(saved.status).toBe(204);

    const foreignRemoval = await fionaAgent
      .post('/api/notifications/push/unsubscribe')
      .send({ endpoint: subscription.endpoint });
    expect(foreignRemoval.status).toBe(204);
    expect(
      await prisma.pushSubscription.findUnique({
        where: { endpoint: subscription.endpoint },
        select: { userId: true },
      }),
    ).toMatchObject({ userId: alice.id });

    const removed = await aliceAgent
      .post('/api/notifications/push/unsubscribe')
      .send({ endpoint: subscription.endpoint });
    expect(removed.status).toBe(204);
    expect(
      await prisma.pushSubscription.findUnique({ where: { endpoint: subscription.endpoint } }),
    ).toBeNull();
  });

  it('requires authentication for the live notification stream', async () => {
    const response = await request(app).get('/api/notifications/stream');
    expect(response.status).toBe(401);
  });

  it('marks notifications read without leaking other users’ notifications', async () => {
    const list = await aliceAgent.get('/api/notifications');
    expect(list.status).toBe(200);
    expect(list.body.notifications.length).toBeGreaterThan(0);
    expect(list.body.unreadCount).toBeGreaterThan(0);

    const notificationId = list.body.notifications[0].id;
    const foreign = await fionaAgent.patch(`/api/notifications/${notificationId}/read`);
    expect(foreign.status).toBe(404);

    const read = await aliceAgent.patch(`/api/notifications/${notificationId}/read`);
    expect(read.status).toBe(204);

    const readAll = await aliceAgent.post('/api/notifications/read-all');
    expect(readAll.status).toBe(204);

    const after = await aliceAgent.get('/api/notifications');
    expect(after.body.unreadCount).toBe(0);
    expect(after.body.notifications.every((item: { read: boolean }) => item.read)).toBe(true);
  });
});

describe('AI assistant', () => {
  it('reports local mode when no provider key is configured', async () => {
    const response = await fionaAgent.get('/api/ai/status');
    expect(response.status).toBe(200);
    expect(response.body.mode).toBe('local');
    expect(response.body.providerConfigured).toBe(false);

    const anonymous = await request(app).get('/api/ai/status');
    expect(anonymous.status).toBe(401);
  });

  it('searches only real open projects and persists the conversation', async () => {
    const created = await fionaAgent.post('/api/ai/conversations').send({});
    expect(created.status).toBe(201);
    const conversationId = created.body.conversation.id;

    const reply = await fionaAgent
      .post(`/api/ai/conversations/${conversationId}/messages`)
      .send({ content: 'Find open React projects' });
    expect(reply.status).toBe(201);
    expect(reply.body.mode).toBe('local');
    expect(reply.body.assistantMessage.mode).toBe('LOCAL');
    expect(reply.body.assistantMessage.content).toContain(aiProject.title);
    expect(reply.body.assistantMessage.content).not.toContain(cancelledProject.title);
    expect(reply.body.assistantMessage.content).not.toContain(alice.email);
    expect(reply.body.conversation.title).toBe('Find open React projects');

    const stored = await fionaAgent.get(`/api/ai/conversations/${conversationId}`);
    expect(stored.status).toBe(200);
    expect(stored.body.conversation.messages).toHaveLength(2);
    expect(stored.body.conversation.messages[0].role).toBe('USER');
    expect(stored.body.conversation.messages[1].role).toBe('ASSISTANT');

    const foreignRead = await aliceAgent.get(`/api/ai/conversations/${conversationId}`);
    expect(foreignRead.status).toBe(404);
    const foreignDelete = await aliceAgent.delete(`/api/ai/conversations/${conversationId}`);
    expect(foreignDelete.status).toBe(404);

    const deleted = await fionaAgent.delete(`/api/ai/conversations/${conversationId}`);
    expect(deleted.status).toBe(204);
    const gone = await fionaAgent.get(`/api/ai/conversations/${conversationId}`);
    expect(gone.status).toBe(404);
  });

  it('never publishes or saves through chat', async () => {
    const before = await prisma.project.count();
    const created = await aliceAgent.post('/api/ai/conversations').send({});
    const conversationId = created.body.conversation.id;

    const reply = await aliceAgent
      .post(`/api/ai/conversations/${conversationId}/messages`)
      .send({ content: 'Please publish a project called Fake Project right now' });
    expect(reply.status).toBe(201);
    expect(reply.body.mode).toBe('local');

    const after = await prisma.project.count();
    expect(after).toBe(before);
    expect(await prisma.project.findFirst({ where: { title: 'Fake Project' } })).toBeNull();
    expect(reply.body.assistantMessage.content).not.toMatch(/published|created the project/i);
  });

  it('generates editable drafts without persisting them', async () => {
    const profileBefore = await fionaAgent.get('/api/users/profile');
    const profileDraft = await fionaAgent.post('/api/ai/drafts/profile').send({});
    expect(profileDraft.status).toBe(200);
    expect(profileDraft.body.mode).toBe('local');
    expect(profileDraft.body.draft.headline.length).toBeGreaterThan(0);
    expect(profileDraft.body.draft.bio.length).toBeGreaterThan(40);
    const profileAfter = await fionaAgent.get('/api/users/profile');
    expect(profileAfter.body.profile.bio).toBe(profileBefore.body.profile.bio);

    const proposalsBefore = await prisma.proposal.count();
    const proposalDraft = await fionaAgent
      .post('/api/ai/drafts/proposal')
      .send({ projectId: aiProject.id });
    expect(proposalDraft.status).toBe(200);
    expect(proposalDraft.body.mode).toBe('local');
    expect(proposalDraft.body.draft.coverLetter).toContain(aiProject.title);
    expect(proposalDraft.body.draft.suggestedBidCents).toBeGreaterThanOrEqual(120_000);
    expect(proposalDraft.body.draft.suggestedBidCents).toBeLessThanOrEqual(180_000);
    expect(proposalDraft.body.draft.suggestedDays).toBeGreaterThanOrEqual(1);
    expect(await prisma.proposal.count()).toBe(proposalsBefore);

    const projectsBefore = await prisma.project.count();
    const brief = await aliceAgent.post('/api/ai/drafts/project-brief').send({
      notes:
        'We need a six-week React dashboard for our operations team. It should show pipeline freshness, failures, and recent incidents, with clear runbook links.',
      category: 'Data & Analytics',
      skills: ['React', 'TypeScript'],
    });
    expect(brief.status).toBe(200);
    expect(brief.body.mode).toBe('local');
    expect(brief.body.draft.title.length).toBeGreaterThanOrEqual(10);
    expect(brief.body.draft.description.length).toBeGreaterThanOrEqual(80);

    const parsedBrief = await aliceAgent.post('/api/ai/drafts/project-brief').send({
      notes:
        'Draft a project brief for a mobile-first onboarding redesign for a research dashboard. Budget $3,000 to $5,000, deadline March 2027, skills UI/UX Design and Figma.',
    });
    expect(parsedBrief.status).toBe(200);
    expect(parsedBrief.body.draft.title).toBe(
      'Mobile-first onboarding redesign for a research dashboard',
    );
    expect(parsedBrief.body.draft.description).toContain('$3,000 – $5,000');
    expect(parsedBrief.body.draft.description).toContain('March 2027');
    expect(parsedBrief.body.draft.description).toContain('UI/UX Design');
    expect(parsedBrief.body.draft.suggestedSkills).toEqual(expect.arrayContaining(['Figma']));
    expect(await prisma.project.count()).toBe(projectsBefore);
  });

  it('enforces draft roles', async () => {
    const clientProfileDraft = await aliceAgent.post('/api/ai/drafts/profile').send({});
    expect(clientProfileDraft.status).toBe(403);

    const freelancerBrief = await fionaAgent.post('/api/ai/drafts/project-brief').send({
      notes: 'A freelancer should not be able to request a client project brief.',
    });
    expect(freelancerBrief.status).toBe(403);

    const adminProposal = await adminAgent
      .post('/api/ai/drafts/proposal')
      .send({ projectId: aiProject.id });
    expect(adminProposal.status).toBe(403);
  });
});

describe('admin', () => {
  it('returns platform data to admins only', async () => {
    const overview = await adminAgent.get('/api/admin/overview');
    expect(overview.status).toBe(200);
    expect(overview.body.overview.counts.users).toBeGreaterThanOrEqual(7);

    const users = await adminAgent.get('/api/admin/users?pageSize=5');
    expect(users.status).toBe(200);
    expect(users.body.users.length).toBeLessThanOrEqual(5);

    const projects = await adminAgent.get('/api/admin/projects?status=OPEN&pageSize=50');
    expect(projects.status).toBe(200);
    expect(
      projects.body.projects.every((project: { status: string }) => project.status === 'OPEN'),
    ).toBe(true);
  });

  it('suspends accounts, revokes their sessions, and blocks self-suspension', async () => {
    const self = await adminAgent
      .patch(`/api/admin/users/${adminUser.id}/suspension`)
      .send({ suspended: true });
    expect(self.status).toBe(403);

    const suspended = await adminAgent
      .patch(`/api/admin/users/${suspendable.id}/suspension`)
      .send({ suspended: true });
    expect(suspended.status).toBe(200);
    expect(suspended.body.user.isSuspended).toBe(true);

    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: suspendable.email, password: TEST_PASSWORD });
    expect(login.status).toBe(403);

    const restored = await adminAgent
      .patch(`/api/admin/users/${suspendable.id}/suspension`)
      .send({ suspended: false });
    expect(restored.status).toBe(200);
    expect(restored.body.user.isSuspended).toBe(false);
  });

  it('lets admins cancel an in-progress project', async () => {
    const cancelViaProjectRoute = await adminAgent.post(
      `/api/projects/${inProgressProject.id}/cancel`,
    );
    expect(cancelViaProjectRoute.status).toBe(200);
    expect(cancelViaProjectRoute.body.project.status).toBe('CANCELLED');
  });
});

describe('security hardening', () => {
  it('rejects untrusted origins and allows the configured frontend origin', async () => {
    const evil = await request(app)
      .post('/api/auth/login')
      .set('Origin', 'https://evil.example')
      .send({ email: fiona.email, password: TEST_PASSWORD });
    expect(evil.status).toBe(403);

    const allowed = await request(app)
      .post('/api/auth/login')
      .set('Origin', 'http://localhost:5173')
      .send({ email: fiona.email, password: TEST_PASSWORD });
    expect(allowed.status).toBe(200);
    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(allowed.headers['access-control-allow-credentials']).toBe('true');
  });

  it('rejects non-JSON mutations and malformed JSON with safe errors', async () => {
    const nonJson = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'text/plain')
      .send('email=alice@example.test&password=TestPass123!');
    expect(nonJson.status).toBe(400);

    const malformed = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email":');
    expect(malformed.status).toBe(400);
    expect(malformed.body.error.code).toBe('BAD_REQUEST');
  });

  it('returns a consistent 404 envelope and request id for unknown API routes', async () => {
    const response = await request(app).get('/api/does-not-exist');
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
    expect(response.body.error.requestId).toBe(response.headers['x-request-id']);
  });

  it('does not expose password hashes or raw session tokens in responses', async () => {
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: bob.email, password: TEST_PASSWORD });
    const serialized = JSON.stringify(login.body);
    expect(serialized).not.toContain('passwordHash');
    expect(serialized).not.toContain('handshake_session');
    expect(login.body.user.email).toBe(bob.email);

    const cookies = ([] as string[]).concat(login.headers['set-cookie'] ?? []).join(';');
    expect(cookies).toMatch(/HttpOnly/i);
    expect(cookies).toMatch(/SameSite=Lax/i);
  });
});

describe('rate limiting', () => {
  it('limits repeated failed logins and recovers after the window resets', async () => {
    for (const key of ['::1', '127.0.0.1', '::ffff:127.0.0.1']) {
      loginLimiter.resetKey(key);
    }

    let sawLimited = false;
    let lastBody: { error?: { code?: string } } = {};
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const response = await request(app)
        .post('/api/auth/login')
        .send({ email: 'nobody@example.test', password: 'WrongPass123!' });
      if (response.status === 429) {
        sawLimited = true;
        lastBody = response.body;
        break;
      }
      expect(response.status).toBe(401);
    }

    expect(sawLimited).toBe(true);
    expect(lastBody.error?.code).toBe('RATE_LIMITED');

    for (const key of ['::1', '127.0.0.1', '::ffff:127.0.0.1']) {
      loginLimiter.resetKey(key);
    }

    const recovered = await request(app)
      .post('/api/auth/login')
      .send({ email: fiona.email, password: TEST_PASSWORD });
    expect(recovered.status).toBe(200);
  });
});

describe('proposal chat', () => {
  it('supports private client-freelancer messaging, read receipts, live SSE events, and blocks unrelated or closed proposals', async () => {
    const chatProject = await createProject({
      clientId: alice.id,
      title: 'Private Proposal Chat Project',
      skillIds: [reactSkill.id],
    });

    const submitted = await fionaAgent
      .post(`/api/projects/${chatProject.id}/proposals`)
      .send({
        coverLetter:
          'I can build the full scope with clean milestones and regular status updates for your team.',
        bidAmountCents: 1800_00,
        estimatedDays: 14,
      });
    expect(submitted.status).toBe(201);
    const proposalId = submitted.body.proposal.id as string;

    const openedByFreelancer = await fionaAgent.post(
      `/api/chat/proposals/${proposalId}/conversation`,
    );
    expect(openedByFreelancer.status).toBe(200);
    const conversationId = openedByFreelancer.body.conversation.id as string;

    // Unrelated user (Gabe / Bob) cannot open, view, send, or mark read
    const gabeOpen = await gabeAgent.post(`/api/chat/proposals/${proposalId}/conversation`);
    expect(gabeOpen.status).toBe(403);
    const bobMessages = await bobAgent.get(`/api/chat/conversations/${conversationId}/messages`);
    expect(bobMessages.status).toBe(403);
    const gabeSend = await gabeAgent
      .post(`/api/chat/conversations/${conversationId}/messages`)
      .send({ text: 'Unauthorized message' });
    expect(gabeSend.status).toBe(403);
    const gabeRead = await gabeAgent.post(`/api/chat/conversations/${conversationId}/read`);
    expect(gabeRead.status).toBe(403);

    // Live SSE event delivery to client when freelancer sends a message
    const aliceEvents: unknown[] = [];
    const unsubscribeAlice = subscribeToNotifications(alice.id, (event) => {
      aliceEvents.push(event);
    });

    const sentFromFreelancer = await fionaAgent
      .post(`/api/chat/conversations/${conversationId}/messages`)
      .send({ text: 'Hi Alice, happy to walk through my approach.' });
    expect(sentFromFreelancer.status).toBe(201);
    expect(sentFromFreelancer.body.message.senderId).toBe(fiona.id);
    unsubscribeAlice();

    expect(aliceEvents).toContainEqual({
      type: 'chat_message',
      conversationId,
      proposalId,
      senderId: fiona.id,
    });

    // Client sees unread count and marks as read
    const aliceInbox = await aliceAgent.get('/api/chat/conversations');
    expect(aliceInbox.status).toBe(200);
    const aliceThread = aliceInbox.body.conversations.find(
      (c: { id: string }) => c.id === conversationId,
    );
    expect(aliceThread).toBeDefined();
    expect(aliceThread.unreadCount).toBe(1);

    const marked = await aliceAgent.post(`/api/chat/conversations/${conversationId}/read`);
    expect(marked.status).toBe(200);
    expect(marked.body.markedCount).toBe(1);

    const afterRead = await fionaAgent.get(`/api/chat/conversations/${conversationId}/messages`);
    expect(afterRead.status).toBe(200);
    expect(afterRead.body.messages[0].readAt).not.toBeNull();

    // Rejecting the proposal blocks new messages while keeping history readable
    const rejected = await aliceAgent.patch(`/api/proposals/${proposalId}/reject`);
    expect(rejected.status).toBe(200);

    const blockedSend = await aliceAgent
      .post(`/api/chat/conversations/${conversationId}/messages`)
      .send({ text: 'Following up after rejection' });
    expect(blockedSend.status).toBe(409);

    const historyAfterReject = await fionaAgent.get(
      `/api/chat/conversations/${conversationId}/messages`,
    );
    expect(historyAfterReject.status).toBe(200);
    expect(historyAfterReject.body.conversation.canSend).toBe(false);
    expect(historyAfterReject.body.messages).toHaveLength(1);
  });
});
