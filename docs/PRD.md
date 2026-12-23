# Handshake — Product Requirements Document (PRD)

**Version:** 1.0
**Status:** Implemented MVP
**Last updated:** 2026-12-03
**Owners:** Product & Engineering

---

## 1. Product overview

Handshake is a web-based freelance marketplace where clients publish scoped projects and independent professionals submit proposals. Handshake reduces the two hardest parts of freelance work — finding relevant opportunities and writing credible project material — through a constrained, marketplace-aware AI assistant.

The product is delivered as one secure full-stack application:

- React + TypeScript + Vite frontend
- Node.js + Express + TypeScript REST API
- PostgreSQL + Prisma relational persistence
- Session-cookie authentication with role-based authorization
- An AI assistant that can query live projects and draft marketplace content, but cannot publish, apply, accept, or modify records on the user's behalf

## 2. Product vision

> Make high-quality freelance work easier to find, easier to scope, and easier to start — without making users trust a black-box AI with their business.

Handshake is intentionally curated: fewer, better-described projects; clear budgets; transparent client profiles; and an assistant that cites real records rather than inventing them.

## 3. Problem statement

Clients struggle to write structured briefs, compare proposals, and choose a professional with credible information. Freelancers struggle to discover projects that match their skills, demonstrate fit, and repeatedly rewrite profiles and proposals. Generic AI tools can generate plausible text, but they do not know which projects actually exist and often fabricate budgets, deadlines, and client details.

Handshake solves this by combining a structured marketplace database with an assistant whose marketplace tools are read-only and whose generated drafts always require explicit human review.

## 4. Target users

| Role | Description | Primary need |
| --- | --- | --- |
| **Client** | Startup founder, small business owner, product lead, or agency buyer | Publish a credible brief and receive comparable proposals |
| **Freelancer** | Independent designer, developer, writer, marketer, or consultant | Find relevant paid work and submit a competitive proposal |
| **Administrator** | Handshake operator | Monitor platform health, review accounts, and remove abusive listings |

## 5. User personas

### 5.1 Maya — Client, seed-stage founder
- 32, building a B2B SaaS product; time-poor.
- Has a $2,000–$4,000 budget for a marketing site.
- Needs help turning rough notes into a clear brief and then comparing 3–5 proposals.
- Success: publishes a project in under 10 minutes and receives at least three credible proposals.

### 5.2 Dev — Freelancer, full-stack developer
- 27, 5 years of experience, React/Node specialist.
- Checks the marketplace during gaps between contracts.
- Wants to search "React dashboard work under $5k" and send a tailored proposal quickly.
- Success: finds a relevant open project and submits a proposal with a realistic bid and timeline.

### 5.3 Ana — Administrator
- Operates a small marketplace and handles trust and safety.
- Needs account counts, a searchable user list, and the ability to suspend bad actors and sessions immediately.
- Success: resolves an abuse report in under 5 minutes without touching the database manually.

## 6. User needs

- **Trust:** clear identities, public profiles, realistic budgets, no fabricated opportunities.
- **Speed:** filtered discovery, simple proposal forms, persisted AI chats and drafts.
- **Control:** every AI-generated profile, brief, or proposal is editable and explicitly saved by the user.
- **Safety:** private proposals and conversations are never exposed across accounts; sessions expire and can be revoked.
- **Clarity:** status-driven workflows (open → in progress → completed/cancelled) and visible next actions.

## 7. Product objectives

1. Enable a client to register, publish a project, review proposals, and start a project.
2. Enable a freelancer to register, complete a profile, discover projects, and submit a proposal.
3. Persist all marketplace state in PostgreSQL with referential integrity.
4. Provide a useful assistant grounded in live project data and user-owned profile data.
5. Enforce authorization at the API layer for every private resource.
6. Ship reproducible setup, migrations, seed data, and automated verification.

## 8. Functional requirements

### 8.1 Accounts and authentication
- FR-01: Register as Client or Freelancer with name, email, and password.
- FR-02: Log in with email/password; return a generic error for invalid credentials.
- FR-03: Keep the session in an HTTP-only, SameSite cookie; never expose the session token to JavaScript.
- FR-04: Log out and invalidate the server-side session.
- FR-05: Change password after verifying the current password; rotate all sessions.
- FR-06: Suspended accounts cannot authenticate or retain sessions.
- FR-07: Roles are assigned at registration and cannot be self-elevated.

### 8.2 Profiles
- FR-08: Freelancers have headline, bio, location, title, hourly rate, availability, experience years, portfolio URL, and skills.
- FR-09: Clients have company name, industry, website, headline, bio, and location.
- FR-10: Public freelancer and client profile pages expose only marketplace-appropriate fields (never email, password hash, or sessions).
- FR-11: Users can add/remove skills from a curated skill catalog.
- FR-12: Profile completeness is calculated and shown to freelancers.

### 8.3 Projects
- FR-13: Clients can create projects with title, description, category, skills, budget range, optional deadline.
- FR-14: Projects are public and browseable while open; completed/cancelled projects remain viewable but cannot receive proposals.
- FR-15: Browsing supports text search, category, skills, minimum/maximum budget, sort, and pagination.
- FR-16: Owners can edit open projects.
- FR-17: Owners can cancel open projects; admins can cancel any non-completed project.
- FR-18: Owners can mark an in-progress project complete.
- FR-19: Only the owning client can view the full proposal list for a project.

### 8.4 Proposals
- FR-20: Freelancers submit one proposal per project with cover letter, bid, and estimated days.
- FR-21: A freelancer cannot submit to their own project; clients and admins cannot submit proposals.
- FR-22: Pending proposals can be withdrawn by their author.
- FR-23: The project owner can accept or reject a pending proposal.
- FR-24: Accepting one proposal atomically accepts it, rejects all other pending proposals, assigns the freelancer, and moves the project to `IN_PROGRESS`.
- FR-25: Users cannot view, accept, or withdraw proposals they do not own.
- FR-26: Accepted proposals cannot be withdrawn; completed projects have no proposal actions.

### 8.5 Dashboards and notifications
- FR-27: `/dashboard` renders a role-specific overview.
- FR-28: Clients see project counts, proposals received, and recent projects.
- FR-29: Freelancers see proposal outcomes, active projects, recommended open projects, and profile completeness.
- FR-30: Admins see platform counts and moderation tools.
- FR-31: Proposal submission, acceptance, rejection, and completion create persisted notifications for the affected user.
- FR-32: Notifications can be marked read individually or all at once.
- FR-33: New notifications update the recipient’s unread badge and open notification list in real time.
- FR-42: Users can opt in to browser push notifications on subscribed devices.

### 8.6 AI Marketplace Assistant
- FR-33: Authenticated users can hold persisted conversations with the assistant.
- FR-34: The assistant can search real open projects and return real titles, budgets, and IDs.
- FR-35: The assistant can retrieve a public project's details but never its proposals or private client data.
- FR-36: The assistant can read only the current user's own profile.
- FR-37: The assistant can draft a profile description, project brief, or proposal; drafts are returned to the UI and never auto-saved or auto-submitted.
- FR-38: The assistant has no write tools. It cannot publish, apply, accept, reject, suspend, or modify records.
- FR-39: Conversations and messages belong to one user and are inaccessible to other users.
- FR-40: The app supports a deterministic local assistant when no AI provider key is configured, and an OpenAI-compatible provider when a key is present. In both modes, marketplace facts come from PostgreSQL tools.
- FR-41: AI usage is rate limited per user.

### 8.7 Administration
- FR-42: Admin-only overview counts.
- FR-43: Searchable, paginated user list.
- FR-44: Suspend/reactivate users; suspension deletes their active sessions and blocks login.
- FR-45: Admins cannot suspend themselves.
- FR-46: View all projects including cancelled/completed for moderation.

### 8.8 Brand and presentation
- FR-47: The product is named **Handshake** and uses the client-supplied handshake mark and wordmark as the site logo.
- FR-48: The supplied tagline “Post Work. Find Work. Shake On It.” appears on primary brand surfaces (landing hero, footer, and page metadata) without altering the logo artwork.
- FR-49: Logo assets are served locally, have an accessible name, and remain legible on both paper and navy surfaces.

## 9. Non-functional requirements

| Area | Requirement |
| --- | --- |
| Security | HTTP-only sessions, bcrypt password hashing, Zod validation on every input, Helmet headers, CORS allowlist, rate limits, origin checks on mutations, ownership checks, no stack traces in production |
| Privacy | Public DTOs exclude email/private data; AI provider receives only the context needed for the current request |
| Performance | API responses under 300 ms at p95 for seeded local datasets; indexed filters and pagination; bounded AI context and tool loops |
| Reliability | Acceptance flow uses a database transaction; migrations are versioned; seed is idempotent |
| Accessibility | WCAG 2.1 AA intent: labelled fields, visible focus, keyboard dialogs, semantic landmarks, contrast-aware colors |
| Responsiveness | Functional at 360 px, tablet, and desktop; bottom navigation on small screens |
| Maintainability | TypeScript strict mode, modular server layers, shared validation schemas, documented APIs |
| Compatibility | Latest stable Chrome, Edge, Firefox, Safari; Node.js ≥20.19 |
| Observability | Structured JSON logs, request IDs, health endpoint with database check |

## 10. Core marketplace features (MVP)

1. Email/password authentication with server-side sessions
2. Client and freelancer role-specific profiles and skill catalog
3. Project creation, editing, cancellation, completion, browsing, search, and filters
4. Proposal submission, withdrawal, owner review, acceptance, and rejection
5. Role-specific dashboards with real counts
6. Persisted notifications with unread state
7. Admin moderation (users, suspension, projects)
8. AI assistant with live marketplace tools and three draft helpers
9. Responsive, accessible design system preserving the recovered visual identity and the supplied Handshake brand assets

## 11. AI Marketplace Assistant features

| Capability | Behavior | Safety boundary |
| --- | --- | --- |
| Marketplace help | Answers how-tos using approved product guidance | No account actions |
| Project discovery | `search_projects` queries open projects with validated filters | Returns only real rows; no invented listings |
| Project details | `get_project_details` loads a public project | Proposals/private fields excluded |
| Profile assistant | `generate_profile_description` uses the caller's profile + supplied highlights | Draft only; user saves |
| Proposal assistant | `generate_proposal_draft` reads one open project and the caller's profile | Draft only; user submits |
| Brief assistant | `generate_project_brief` structures client notes | Draft only; user publishes |
| Conversation history | Messages persisted with ownership | Other users receive 404 |
| Provider failure | Falls back to deterministic local mode with an explicit mode indicator | No fabricated marketplace data |

The assistant never executes arbitrary SQL. Tool arguments are validated with Zod, tool permissions are checked in code, and the tool loop is capped.

## 12. User stories

### Client
- As a client, I can create an account and publish a project so freelancers can discover it.
- As a client, I can describe my project with a structured brief, budget, deadline, and skills.
- As a client, I can browse proposals and see each bid, timeline, and cover letter.
- As a client, I can accept one proposal and have the project move to in progress automatically.
- As a client, I can mark the work complete and see the updated status.
- As a client, I can ask the assistant to turn rough notes into a brief before publishing.

### Freelancer
- As a freelancer, I can build a profile with skills and rates so clients can evaluate me.
- As a freelancer, I can filter open projects by skill, category, and budget.
- As a freelancer, I can submit a proposal and track its status.
- As a freelancer, I can withdraw a pending proposal.
- As a freelancer, I can ask the assistant to find relevant projects and draft a proposal.
- As a freelancer, I can generate a profile description and edit it before saving.

### Administrator
- As an admin, I can see platform counts so I understand marketplace health.
- As an admin, I can find and suspend an abusive user; their sessions end immediately.
- As an admin, I can remove an inappropriate open project from discovery.

### Security
- As a user, I cannot read another user's proposals or AI conversations.
- As a freelancer, I cannot create or edit client projects.
- As a client, I cannot submit proposals.
- As any user, I cannot change my role through profile updates.

## 13. Acceptance criteria

| ID | Criterion | Verification |
| --- | --- | --- |
| AC-01 | Registration creates the correct role and profile shell, and sets an HTTP-only cookie | API integration test |
| AC-02 | Invalid login returns 401 with a generic message; valid login returns the user | API integration test |
| AC-03 | Freelancer project creation returns 403; client proposal submission returns 403 | API integration test |
| AC-04 | A project listing appears in search and detail endpoints with its skills and client display name | API integration test |
| AC-05 | A non-owner client cannot edit another client's project | API integration test |
| AC-06 | Accepting a proposal sets it `ACCEPTED`, rejects siblings, sets `assignedFreelancerId`, and status `IN_PROGRESS` | API integration test |
| AC-07 | A non-owner cannot read a project's proposal list | API integration test |
| AC-08 | A user cannot access another user's conversation (404) | API integration test |
| AC-09 | Assistant tool search returns only projects present in PostgreSQL and only `OPEN` projects | Integration + unit test |
| AC-10 | Admin endpoints reject non-admins; suspending a user invalidates sessions | API integration test |
| AC-11 | Production build of client and server succeeds | Build command |
| AC-12 | Public DTOs never include `passwordHash` or `email` for other users | Serializer review + tests |
| AC-13 | The UI works at mobile and desktop widths with keyboard-accessible forms | Browser smoke test |
| AC-14 | Health endpoint confirms database connectivity | API test |
| AC-15 | The Handshake lockup loads from local brand assets on light and navy surfaces; the tagline appears in the landing hero, footer, and document title | Browser smoke + build |

## 14. Product constraints

- **Recovered archive limitation:** no source survived; this is a rebuild using recovered design tokens, not a restoration.
- **Assumption:** English-only, remote-first marketplace. Razorpay payment orders currently support INR projects only; other currencies are not converted.
- **Assumption:** Server-side Razorpay order, signature verification, payment-status, and webhook APIs are implemented. Checkout UI and freelancer payouts remain outside this release.
- **Assumption:** no user-to-user messaging in MVP; the only conversational UI is with the assistant.
- **Technical:** AI provider is optional; without credentials the assistant runs in deterministic local mode. A provider key is required for free-form LLM responses.
- **Deployment:** PostgreSQL must be reachable; single Node process is sufficient for MVP scale.
- **Legal:** users are responsible for contracts, taxes, and identity verification; Handshake stores no payment data.

## 15. Out-of-scope features

- Payments, escrow, invoicing, subscriptions, and payouts
- Contracts, e-signatures, milestones, time tracking
- Reviews/ratings and reputation scoring
- File uploads, portfolios, attachments, avatars hosted by the platform
- Real-time chat between users and email notifications
- OAuth/social login, MFA, password reset email delivery
- Multi-currency, localization, tax handling
- Native mobile apps, video calls, dispute resolution
- AI write actions (auto-apply, auto-publish, auto-accept)
- Vector search, embeddings, or RAG over external documents

## 16. Success metrics

| Metric | MVP target |
| --- | --- |
| Time to publish first project | < 10 minutes |
| Time to submit first proposal | < 6 minutes |
| Proposal completion rate (started → submitted) | > 70% |
| AI draft acceptance into form (user keeps draft) | > 40% |
| AI tool factuality (returned projects exist & are open) | 100% by construction |
| Unauthorized cross-account data access in test suite | 0 |
| API validation coverage for mutating routes | 100% |
| Auth session exposure in client storage | 0 |
| Build/test pipeline success | Required for completion |

## 17. Future enhancements

1. Stripe Connect escrow, milestones, and payouts
2. In-app client↔freelancer messaging with moderation
3. Reviews, verified identity, and reputation
4. Email verification and password reset via transactional email
5. OAuth and MFA
6. Embedding-based project matching with explainability
7. Saved searches and notification preferences
8. Multi-currency and localization
9. Rich portfolio media with virus scanning and signed storage URLs
10. Admin audit log and abuse reporting queue

---

## Assumptions & pending decisions

- **A-01:** Brand name “Handshake”, the handshake mark/wordmark, and the tagline “Post Work. Find Work. Shake On It.” were supplied by the client for the rebuild; the archive contained no surviving brand text or logo asset.
- **A-02:** The recovered CSS is the only visual source; tokens were extracted exactly and CTA teal was darkened one step (`teal-600`) for WCAG contrast.
- **PD-01:** Payment-provider expansion, Checkout UI, freelancer payouts, and user messaging remain deferred until product validation.
- **PD-02:** AI provider choice is configuration-driven; no vendor lock-in beyond the OpenAI-compatible chat format.
