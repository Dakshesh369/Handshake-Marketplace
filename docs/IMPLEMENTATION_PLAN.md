# Handshake — Implementation Plan

**Version:** 1.0
**Status:** Complete — implementation, verification, and handoff finished
**Last updated:** 2026-12-03

---

## 1. Delivery strategy

Build the secure vertical slice first: authentication → database-backed projects → proposals → dashboards → AI. Documentation and security constraints are established before feature code. Every milestone ends with a verifiable artifact, and no milestone depends on unverified assumptions.

**MVP definition of done:** a client can register, publish a project, and accept a proposal; a freelancer can register, build a profile, find the project, and submit a proposal; an admin can moderate; the assistant can retrieve real projects and draft content through the backend; all tests/build pass against PostgreSQL.

---

## 2. Milestones overview

```mermaid
gantt
    title Handshake delivery milestones
    dateFormat  YYYY-MM-DD
    axisFormat  %b %d
    section Foundation
    M1 Analysis                     :done, m1, 2026-11-30, 1d
    M2 Documentation                :done, m2, 2026-11-30, 1d
    section Data & API
    M3 Database architecture        :done, m3, 2026-11-30, 2d
    M4 Auth & backend core          :done, m4, after m3, 3d
    M5 Marketplace APIs             :done, m5, after m4, 3d
    section Experience
    M6 Frontend system              :done, m6, after m4, 3d
    M7 Frontend marketplace         :done, m7, after m5, 4d
    section Intelligence
    M8 AI assistant                 :done, m8, after m5, 3d
    section Assurance
    M9 Integration & security review:done, m9, after m7, 2d
    M10 Testing                     :done, m10, after m8, 2d
    M11 Docs & handoff              :done, m11, after m10, 1d
```

| # | Milestone | Status |
| --- | --- | --- |
| M1 | Project analysis & inventory | ✅ Complete |
| M2 | Documentation set | ✅ Complete (updated at final handoff) |
| M3 | Database architecture | ✅ Complete |
| M4 | Authentication & backend core | ✅ Complete |
| M5 | Marketplace APIs | ✅ Complete |
| M6 | Frontend design system & shell | ✅ Complete |
| M7 | Frontend marketplace flows | ✅ Complete |
| M8 | AI marketplace assistant | ✅ Complete (local mode verified; provider path implemented, not exercised) |
| M9 | Full-stack integration & security review | ✅ Complete with documented tooling advisory |
| M10 | Testing & build verification | ✅ Complete |
| M11 | Final documentation & handoff | ✅ Complete |

---

## 3. M1 — Project analysis

**Objective:** Determine the true state of the existing project without destroying anything.

**Tasks**
- Inspect the supplied ZIP and workspace.
- Enumerate all files and identify source vs. build artifacts.
- Recover any design tokens or contracts.
- Document missing components, risks, and security posture.
- Decide whether to preserve, migrate, or rebuild.

**Dependencies:** none.

**Deliverables**
- `docs/PROJECT_INVENTORY.md`
- Design-token extraction in `docs/UI_UX_DESIGN_BRIEF.md`

**Verification**
- Archive listing confirmed one 36 KB compiled CSS file; no source.
- No existing database or `.env` found; no records at risk.
- Recovered tokens match the CSS hex values and font variables.

**Result:** Complete. Rebuild approved implicitly by the irrecoverable archive; original artifacts untouched.

---

## 4. M2 — Documentation

**Objective:** Create product, technical, flow, design, schema, and execution documentation that matches the planned implementation.

**Tasks**
- Write PRD with roles, scope, stories, acceptance criteria.
- Write TRD with architecture, security, performance, deployment, test strategy.
- Write APP_FLOW with all user journeys and Mermaid diagrams.
- Write UI/UX brief preserving recovered visual identity.
- Write backend/schema doc with endpoint inventory and ER diagram.
- Write this implementation plan.
- Review for contradictions before coding.

**Dependencies:** M1.

**Deliverables:** `docs/PRD.md`, `TRD.md`, `APP_FLOW.md`, `UI_UX_DESIGN_BRIEF.md`, `BACKEND_SCHEMA.md`, `IMPLEMENTATION_PLAN.md`.

**Verification**
- Every required section from the brief is present.
- Vocabulary is consistent (proposal = application).
- All endpoints named in flows exist in the schema doc.
- No generic marketing claims; scope matches MVP.

**Result:** Complete; reconciled with the final code and test evidence in M11.

---

## 5. M3 — Database architecture

**Objective:** Establish PostgreSQL + Prisma with a normalized schema, constraints, migration, and safe seed.

**Tasks**
1. Create `server/prisma/schema.prisma` with models/enums/relations.
2. Add database-level check constraints in the initial migration SQL.
3. Start PostgreSQL 16 via Docker Compose on port 5433.
4. Run `prisma migrate dev --name init`; inspect generated SQL.
5. Generate Prisma Client.
6. Write idempotent `prisma/seed.ts` with demo accounts, skills, projects, proposals, notifications, and conversations.
7. Create separate `folio_test` database for automated tests.
8. Verify CRUD and cascade behavior with a smoke query.

**Dependencies:** M2 schema decisions.

**Deliverables**
- `server/prisma/schema.prisma`
- `server/prisma/migrations/<timestamp>_init/migration.sql`
- `server/prisma/seed.ts`
- `docker-compose.yml`, `docker/init/01-create-test-db.sql`

**Verification**
- `prisma migrate status` clean.
- `prisma validate` passes.
- Seed runs twice without duplicates.
- Foreign keys, unique proposal pair, and budget check constraints reject invalid rows.
- `SELECT` from Prisma confirms relationships.

**Risks / mitigations**
- Port 5432 already used by another project → use host port 5433.
- Prisma version drift → pin 6.19.x.
- Seed collisions → upserts by email/slug; fixed project keys.

**Completion criteria:** migrations applied to `folio`; test database created; seed data visible; no destructive reset used.

**Result:** Complete. Migration `20261201041152_init` applied to `folio` and `folio_test`; `prisma migrate status` clean; seed ran twice without duplicates (8 users, 14 skills, 7 projects, 8 proposals, 1 conversation at first run). Check constraints and unique proposal pairs are enforced in the migration SQL.

---

## 6. M4 — Authentication & backend core

**Objective:** Secure API foundation with validated configuration, sessions, roles, logging, and error handling.

**Tasks**
1. Scaffold Express + TypeScript (strict, ESM) with `app.ts`/`server.ts`.
2. Add env validation (`SESSION_SECRET` strength, ports, URLs).
3. Add Prisma singleton and pino logger.
4. Implement `AppError`, async handler, not-found, centralized error handler.
5. Implement cookie sessions: create/hash/verify/delete, rotation, expiry, suspension.
6. Implement register/login/logout/me/password change.
7. Add `requireAuth`, `optionalAuth`, `requireRole`.
8. Add Zod validation middleware with field errors.
9. Add Helmet, CORS allowlist, JSON limit, content-type/origin checks.
10. Add global/auth/register rate limits.
11. Add `/health` with DB check.
12. Add auth integration tests.

**Dependencies:** M3.

**Deliverables:** config, middleware, auth module, health endpoint, tests.

**Verification**
- Cookie has `HttpOnly`, `SameSite=Lax`, path `/`, correct max-age.
- Login invalid email/password returns identical 401.
- Protected route without cookie → 401.
- Freelancer hitting client-only route → 403.
- Password change invalidates old sessions and new cookie works.
- Malformed JSON → 400; oversized body → 413; unknown route → 404 JSON.
- Logs redact cookies and passwords.

**Completion criteria:** auth tests pass; no tokens returned in JSON; suspension blocks login.

**Result:** Complete. Opaque sessions are HMAC-hashed at rest, the cookie is `HttpOnly`, `SameSite=Lax`, and unreadable from `document.cookie` in the browser. The suite covers registration validation, duplicate/invalid login, role denial, password change with sibling-session revocation, logout, and suspension revocation.

---

## 7. M5 — Marketplace APIs

**Objective:** Implement all marketplace domain APIs with ownership and lifecycle rules.

**Tasks**
1. Skills + public stats endpoints.
2. Project create/list/filter/detail/edit/cancel/complete.
3. Proposal submit/withdraw/accept/reject with atomic acceptance.
4. Notifications creation and read state.
5. Self profile read/update with role-specific schema and transactional skill replacement.
6. Public freelancer/client profile endpoints with constrained DTOs.
7. Dashboards overview for each role.
8. Admin overview, user search, suspension, projects list.
9. Rate limit proposal creation.
10. Integration tests for IDOR, role boundaries, lifecycle transitions, DTO privacy.

**Dependencies:** M4.

**Deliverables:** services/controllers/routes/validators for project, proposal, user, notification, admin, stats; tests.

**Verification**
- Non-owner cannot edit/cancel another client’s project.
- Client cannot propose; freelancer cannot create project.
- Duplicate proposal → 409.
- Accept transaction: one accepted, siblings rejected, project assigned/in progress.
- Completed/cancelled projects reject new proposals.
- Other users cannot view project proposals.
- Public DTOs exclude email/passwordHash.
- Admin self-suspension rejected; suspension removes sessions.

**Completion criteria:** full client→project→proposal→accept→complete flow passes via API tests.

**Result:** Complete. Integration tests exercise project CRUD, discovery filters, proposal lifecycle atomics, notifications, public profile privacy, and admin suspension. The browser smoke test also completed create → publish → propose → accept → in-progress with Maya and Dev.

---

## 8. M6 — Frontend design system & shell

**Objective:** Implement the recovered visual identity as a reusable React/Tailwind system.

**Tasks**
1. Scaffold Vite + React + TypeScript + Tailwind v4.
2. Bundle Sora/Inter fonts locally.
3. Encode tokens: navy/paper/ink/teal/amber/rose, shadows, radii.
4. Build component library: buttons, fields, cards, badges, avatars, dialogs, toasts, empty/error states, skeleton, pagination, tabs.
5. Build layout: header, mobile bottom nav, footer, skip link.
6. Build AuthProvider, ToastProvider, API client with 401 event.
7. Implement route guards (auth/role/guest) and lazy-free route table.
8. Implement 404 and error boundary.
9. Verify responsive shell at 360/768/1440.

**Dependencies:** M4 (API contract), M2 (design).

**Deliverables:** `client/src/index.css`, components, contexts, App shell.

**Verification**
- Keyboard focus visible everywhere; dialogs trap focus.
- No `dangerouslySetInnerHTML`.
- No token in localStorage/sessionStorage.
- Mobile nav respects safe area; desktop nav switches at md.
- Toast live regions announce.

**Completion criteria:** shell renders real pages at all breakpoints; build passes.

**Result:** Complete. Token-based Tailwind v4 styles, local Sora/Inter fonts, shared primitives, dialogs, toasts, auth/toast providers, route guards, skip link, and mobile bottom navigation are implemented. `npm run build` exits 0.

---

## 9. M7 — Frontend marketplace flows

**Objective:** Implement all user-facing marketplace pages against real APIs.

**Tasks**
1. Landing with live stats + featured projects.
2. Login/register with Zod + React Hook Form.
3. Project discovery with URL-synced filters, skills, pagination.
4. Project detail with role-aware actions, proposal form/list, accept/reject/complete/cancel dialogs.
5. Create/edit project form with AI brief assistant.
6. Client dashboard, freelancer dashboard, admin dashboard.
7. My proposals page.
8. Public freelancer/client profiles.
9. Settings: profile + security tabs, skill picker, AI profile draft.
10. Notifications menu/page.
11. Global error/loading/empty states and responsive behavior.
12. Frontend component/form tests.

**Dependencies:** M5, M6.

**Verification**
- All routes render with real data.
- Forms show server field errors and preserve input on failure.
- Accept/reject refresh state without stale UI.
- Session expiry redirects to login and returns to intended path.
- 360 px layout has no overlap with bottom nav.
- No sensitive fields rendered.

**Completion criteria:** end-to-end marketplace flow works manually in browser at desktop and mobile widths.

**Result:** Complete. Desktop browser smoke covered every primary route and role workflow. Responsive checks at a 390 px iframe viewport showed the mobile bottom navigation, no horizontal overflow on landing, discovery, or dashboard, and no overlap with page content; spot screenshots confirmed the mobile header and bottom nav. An exhaustive pixel comparison at 360 px/1440 px was not performed; this is recorded as a limitation rather than claimed as a full visual review.

---

## 10. M8 — AI marketplace assistant

**Objective:** Ship a secure, grounded marketplace assistant with persisted conversations and draft helpers.

**Tasks**
1. Provider client with timeout and OpenAI-compatible tool calling.
2. System prompt with prompt-injection and factuality rules.
3. Zod tool schemas and read-only tool implementations.
4. Local deterministic fallback with same tools.
5. Conversation/message persistence and ownership checks.
6. API routes: status, conversations CRUD, message, three draft endpoints.
7. Per-user AI rate limit.
8. Assistant UI: full page, widget, history, suggestions, typing, mode notice, project links.
9. Insert-draft flows for project brief, profile bio, proposal cover letter with review.
10. Tests: ownership, no-write guarantee, grounded search, local mode.

**Dependencies:** M5 (tools), M7 (form integration).

**Deliverables:** `server/src/ai/*`, AI routes/services, `client/components/assistant/*`, `/assistant`, draft buttons.

**Verification**
- Without API key: status reports local; project search returns seeded projects only.
- With key: provider gets only bounded context; tool args validated; failure falls back.
- No AI route mutates marketplace data.
- Other user’s conversation → 404.
- Drafts never auto-save; UI requires user action.
- AI message rate limit works.

**Completion criteria:** assistant answers a discovery question using real DB rows and drafts a proposal into the form without submitting it.

**Result:** Complete in local mode. `/api/ai/status` reports `local` with a blank key; persisted conversations, grounded project search, profile identity answers, project-brief/profile/proposal drafts, and explicit review-before-submit flows were smoke-tested. Provider mode is implemented (OpenAI-compatible tool calling, 3-round cap, timeout, fallback) but has not been exercised against a live provider.

---

## 11. M9 — Full-stack integration & security review

**Objective:** Connect all pieces and reduce security risk before release.

**Tasks**
1. Configure Vite dev proxy and production static serving from Express.
2. Verify cookie behavior across dev (5173→4000) and production same-origin.
3. Add origin/content-type middleware; test cross-origin rejection.
4. Review every route for auth, role, ownership, and input validation.
5. Review serializers for private-field leakage.
6. Confirm CSP/Helmet, CORS, body limit, rate limits.
7. Confirm no secret in client bundle (`grep` for AI key, SESSION_SECRET).
8. Review AI prompt/tools for injection and write capability.
9. Check logs for sensitive redaction.
10. Test XSS rendering of project/message text.
11. Verify session revocation paths.

**Dependencies:** M5, M7, M8.

**Deliverables:** security checklist, fixes.

**Verification**
- Security test matrix: 401, 403, 404, 409, 429, malformed input, role escalation, cross-user access.
- `npm run build` output contains no server secrets.
- AI provider key never referenced in client code.
- Cookie is not accessible from `document.cookie`.

**Completion criteria:** no open critical/high findings; all fixes re-tested.

**Result:** Complete with one documented tooling advisory. Review confirmed server-only secrets, DTO whitelisting, ownership checks, CSP/Helmet, origin/content-type enforcement, body limits, rate limits, safe text rendering, and session revocation. `npm audit` reports 4 high-severity advisories in Prisma CLI build-time dependencies (`@prisma/config`, `deepmerge-ts`); the suggested fix is a breaking Prisma downgrade, so it is documented as a development-tooling limitation, not an application runtime finding.

---

## 12. M10 — Testing & build verification

**Objective:** Prove the delivered system works against a real PostgreSQL database.

**Tasks**
1. Run API integration suite against `folio_test`.
2. Run frontend component/form tests.
3. Run `tsc --noEmit` for both workspaces.
4. Run production build.
5. Start production server against `folio` and perform browser smoke tests:
   - landing, registration validation, login
   - project discovery and filters
   - submit proposal as freelancer
   - review/accept as client
   - assistant chat and draft insertion
   - settings update
   - admin suspension
6. Check responsive behavior at 390 px in an iframe preview and at the desktop viewport; capture spot screenshots where possible.
7. Record actual results (pass counts, known limitations) in README/docs.

**Dependencies:** M9.

**Deliverables:** test output, build output, browser verification notes, README status.

**Verification**
- All automated tests pass; no skipped security tests.
- Build exits 0.
- Browser console has no errors on key flows.
- Seed setup reproducible on a clean database.

**Completion criteria:** evidence recorded; failures fixed or explicitly documented.

**Result:** Complete. Server suite: **39/39 passing** (31 API integration + 8 unit) against `folio_test`. Client suite: **25/25 passing** across 4 files. `tsc --noEmit` and production builds pass for both workspaces. Browser smoke covered landing, registration validation + successful client signup, Maya/Dev/Admin logins, project creation with AI brief insertion, publishing, proposal submission and acceptance, notifications, assistant chat/history, admin overview/user suspension and restore, admin project moderation, settings profile draft, and password change/restore. Discovered defects (profile draft duplication, weak local brief parsing, assistant Markdown rendering) were fixed and re-tested.

---

## 13. M11 — Final documentation & handoff

**Objective:** Ensure docs match code and setup is reproducible.

**Tasks**
1. Update all six docs with final endpoint names, statuses, and results.
2. Write README: overview, stack, structure, setup, env, migrations, seed, run, test, demo accounts, AI setup, security notes, limitations.
3. Verify `.env.example` completeness.
4. Confirm `.gitignore` excludes secrets and build output.
5. Record remaining limitations honestly.
6. Provide feature summary and command reference.

**Dependencies:** M10.

**Deliverables:** README, updated docs, final summary.

**Verification**
- Fresh-clone simulation: install → env → DB → migrate → seed → build → start works.
- Every command in README was executed or explicitly marked as deployment-specific.
- Docs contain no unimplemented endpoints/features presented as complete.

**Completion criteria:** reproducible local setup; docs consistent with implementation.

**Result:** Complete. `README.md` documents setup, environment, demo accounts, test evidence, security notes, and limitations. All six required docs exist; API path drift (`/me/*` → `/users/*`, `/auth/password`) was corrected. The client-supplied Handshake mark, wordmark, and tagline were integrated across the header, footer, auth panel, favicon, landing page, page metadata, and documentation. The original archive remains untouched; smoke-test mutations to the development database are listed in the README.

---

## 14. Feature dependency graph

```mermaid
flowchart LR
    DB[Prisma schema] --> AUTH[Auth/session]
    AUTH --> PROFILE[Profiles]
    AUTH --> PROJECT[Projects]
    PROFILE --> PROJECT
    PROJECT --> PROP[Proposals]
    PROP --> DASH[Dashboards]
    PROP --> NOTIF[Notifications]
    AUTH --> ADMIN[Admin]
    PROJECT --> AI[AI tools]
    PROFILE --> AI
    AI --> CHAT[Assistant UI]
    CHAT --> DRAFTS[Draft insertion]
    DASH --> UI[Marketplace UI]
    PROP --> UI
```

Critical path: database → auth → projects → proposals → dashboards; AI depends on project/profile services but not on UI.

---

## 15. Security implementation sequence

1. Env validation and secrets hygiene (M4)
2. Password hashing + sessions + cookies (M4)
3. Auth/role middleware (M4)
4. Validation pipeline (M4)
5. Ownership checks (M5)
6. Rate limits (M4/M5/M8)
7. Origin/CSRF and content-type checks (M4/M9)
8. DTO whitelisting (M5)
9. Security headers/CORS (M4)
10. AI tool allowlist and prompt hardening (M8)
11. Security test matrix and fixes (M9)
12. Secret scans and final review (M10)

No later milestone may weaken an earlier control. Any change to auth or authorization requires re-running the matrix.

---

## 16. Testing milestones

| Test gate | When | Must pass to continue |
| --- | --- | --- |
| Prisma validate/migrate/seed | M3 | Yes |
| Auth + RBAC integration | M4 | Yes |
| Marketplace/IDOR integration | M5 | Yes |
| Frontend typecheck/build | M6 | Yes |
| Frontend form/component tests | M7 | Yes |
| AI ownership/grounding tests | M8 | Yes |
| Full security matrix | M9 | Yes |
| Full suite + production build + browser smoke | M10 | Yes |

Tests run against `folio_test` with deterministic setup. No test touches the development database. Rate-limit tests run last in the suite.

---

## 17. Build verification checklist

- [x] `npm install` succeeds from lockfile (workspaces installed during build)
- [x] `docker compose up -d` starts healthy PostgreSQL
- [x] `npm run db:deploy` applies migrations
- [x] `npm run db:seed` seeds idempotently
- [x] `npm run typecheck` exits 0 for server and client
- [x] `npm run test` passes server + client (39 + 25)
- [x] `npm run build` creates `client/dist` and `server/dist`
- [x] `npm start` serves API + SPA on one origin (verified through Express health/SPA fallback during smoke)
- [x] `GET /api/health` returns database up
- [x] Login sets HttpOnly cookie (verified via browser; `document.cookie` empty)
- [x] Client can create project, freelancer can propose, client can accept
- [x] Assistant returns only real open projects
- [x] Admin suspension invalidates sessions
- [x] Responsive smoke at 390 px iframe (mobile nav, no horizontal overflow) with spot screenshots; exhaustive 360/1440 pixel comparison not performed
- [x] No secrets in built client assets

---

## 18. Deployment preparation

- Set production `NODE_ENV=production`.
- Provision PostgreSQL and run `prisma migrate deploy` as a release step.
- Generate a strong `SESSION_SECRET` (≥32 chars) and set `COOKIE_SECURE=true`.
- Set `FRONTEND_ORIGIN` to the public HTTPS origin; set `TRUST_PROXY=1` behind a trusted proxy.
- Configure `AI_API_KEY` server-side only, or intentionally run local mode.
- Build client + server, then run `npm start`.
- Confirm static asset caching and SPA fallback.
- Set up database backups and log retention.
- Do not run the seed in production unless demo data is explicitly desired and `ALLOW_SEED_IN_PRODUCTION=true`.

---

## 19. Completion criteria (final)

1. All MVP features in PRD §10 are implemented and connected to PostgreSQL.
2. Authentication uses HttpOnly server-side sessions; no browser-readable tokens.
3. Every private resource has server-side ownership checks.
4. The AI assistant is backend-only, tool-constrained, read-only, and grounded in real projects; drafts require explicit user save/submit.
5. Migrations and seed are reproducible; test database is isolated.
6. Typecheck, production build, and automated tests pass.
7. Browser smoke test covers both roles, mobile and desktop.
8. All six required docs exist, match the implementation, and list limitations honestly.
9. README setup instructions are complete and were exercised.
10. No critical security issue remains open.

---

## 20. Rollback & risk management

| Risk | Likelihood | Impact | Mitigation |
| --- | --- | --- | --- |
| Prisma/Node version incompatibility | Medium | High | Pin Prisma 6.19; verify generate/migrate before feature work |
| Docker port conflict | High | Low | Host port 5433; no interference with existing 5432 container |
| AI key absent | High | Medium | Local deterministic fallback; UI states mode |
| Provider tool-call loops | Low | Medium | Max 3 rounds, timeout, output caps |
| Cookie issues in dev proxy | Medium | Medium | Same-site localhost proxy; credentials include; browser verification |
| Scope creep (payments/messaging) | High | High | Explicit out-of-scope list; MVP gate |
| Seed duplicates | Medium | Low | Email/slug upserts; project existence check |
| Test data pollution | Medium | Medium | Separate `folio_test`; truncate only that DB |
| Tailwind v4 token syntax drift | Low | Low | Tokens compiled through Vite plugin; visual smoke test |
| Hidden data leak in DTO | Medium | High | Explicit serializers + privacy tests |

Rollback: each milestone’s code is additive; migrations are forward-only and reviewed. Since there was no prior application/database, no legacy rollback is required. A failed local seed can be corrected by rerunning idempotent upserts; avoid `migrate reset` on any database with user data.
