<<<<<<< HEAD
# Handshake

**Post Work. Find Work. Shake On It.**

Handshake is a secure full-stack freelance marketplace built from the design language recovered from the supplied archive. Clients publish scoped briefs, freelancers submit proposals, owners accept one proposal atomically, and admins moderate accounts and projects. A backend-only AI assistant searches real marketplace records and drafts project briefs, profile text, and proposals; it never publishes, applies, or saves anything on its own.

The visual identity uses the supplied handshake mark and wordmark, the tagline “Post Work. Find Work. Shake On It.”, the recovered navy/paper/teal palette, Sora + Inter typography, paper cards, pill buttons, and mobile bottom navigation.

---

## Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4, React Router 7, React Hook Form, Zod, Lucide |
| Backend | Node.js, Express 5, TypeScript (ESM, strict), Zod, Pino |
| Database | PostgreSQL 16, Prisma 6 |
| Auth | Opaque server-side sessions, HMAC-SHA256 hashes, bcryptjs passwords, HttpOnly cookies |
| AI | OpenAI-compatible chat completions with Zod-validated read-only tools; deterministic local fallback |
| Tests | Vitest, Supertest, Testing Library |

---

## Project structure

```text
freelance-marketplace/
├─ client/                 React SPA
│  ├─ public/brand/        Supplied logo + transparent crops
│  ├─ src/components/      UI primitives, layout, dialogs, assistant widget
│  ├─ src/context/         Auth and toast providers
│  ├─ src/lib/             API client, DTO types, validation, formatting
│  ├─ src/pages/           Public, authenticated, settings, assistant, admin pages
│  └─ src/test/            Component, form, and API-client tests
├─ server/                 Express API
│  ├─ prisma/              Schema, migration, seed
│  ├─ src/ai/              Prompt, tools, local fallback, provider, drafts
│  ├─ src/controllers/     HTTP handlers
│  ├─ src/services/        Business rules and ownership checks
│  ├─ src/routes/          Route composition and role middleware
│  ├─ src/validators/      Zod request schemas
│  └─ tests/               API integration and unit tests
├─ docs/                   PRD, TRD, flows, design brief, schema, plan
├─ docker/init/            Test-database bootstrap
├─ docker-compose.yml      PostgreSQL 16 on host port 5433
└─ .env.example            Environment template
```

Internal package names (`@folio/*`), the PostgreSQL database/user (`folio`), and demo emails (`@folio.test`) retain the original slug for continuity; all user-facing branding is Handshake.

---

## Requirements

- Node.js **20.19+** (built and verified on Node 24)
- Docker Desktop, or a PostgreSQL 16 instance
- npm 10+

---

## Quick start

```powershell
# 1. Install workspace dependencies
npm install

# 2. Start PostgreSQL (host port 5433 because 5432 was occupied)
docker compose up -d

# 3. Create the server environment
Copy-Item .env.example server/.env
#    Generate a real session secret:
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
#    Paste it into SESSION_SECRET in server/.env.

# 4. Create the isolated test environment (tests only)
Copy-Item server/.env.test.example server/.env.test

# 5. Generate Prisma Client and apply the migration
npm run db:generate
npm run db:deploy

# 6. Seed demo data (idempotent; safe to rerun)
npm run db:seed

# 7. Run API + Vite together
npm run dev
```

Open **http://localhost:5173**. The API runs on **http://localhost:4000** and Vite proxies `/api`.

The `docker/init/01-create-test-db.sql` script creates `folio_test` only when the PostgreSQL volume is first initialized. If you already have a volume without it:

```powershell
docker exec -it folio-db psql -U folio -d postgres -c "CREATE DATABASE folio_test;"
```

If port 5433 is also occupied, change the host port in `docker-compose.yml`, `DATABASE_URL`, and `server/.env.test`.

---

## Environment

All variables live in `server/.env`; the browser never receives server secrets.

| Variable | Purpose |
| --- | --- |
| `NODE_ENV` | `development`, `test`, or `production` |
| `PORT` | API port (default `4000`) |
| `DATABASE_URL` | PostgreSQL connection string |
| `TEST_DATABASE_URL` | Test database (documentation/template only; tests load `.env.test`) |
| `FRONTEND_ORIGIN` | Comma-separated allowed browser origins for credentialed CORS |
| `SESSION_SECRET` | 32+ character server pepper for session hashes |
| `SESSION_TTL_DAYS` | Session lifetime (1–30, default 7) |
| `COOKIE_SECURE` | `true` only when served over HTTPS |
| `TRUST_PROXY` | `true` only behind a trusted reverse proxy |
| `ALLOWED_HOSTS` | Optional comma-separated host allowlist |
| `AI_API_KEY` | Server-only provider key; blank enables local mode |
| `AI_BASE_URL` | OpenAI-compatible base URL |
| `AI_MODEL` | Provider model name |
| `AI_TIMEOUT_MS` | Provider request timeout |
| `AI_RATE_LIMIT_MAX` | Assistant replies per user per hour |
| `SEED_CLIENT_PASSWORD`, `SEED_FREELANCER_PASSWORD`, `SEED_ADMIN_PASSWORD` | Demo-only seed passwords |
| `ALLOW_SEED_IN_PRODUCTION` | Must be `true` to seed with `NODE_ENV=production` |

The server refuses to start with a placeholder or short `SESSION_SECRET`.

---

## Demo accounts

The seed creates eight accounts: three clients, four freelancers, and one admin. The development database also contains one additional client created during smoke testing. The three primary demo logins are:

| Role | Email | Password |
| --- | --- | --- |
| Client | `maya@folio.test` | `Client123!` |
| Freelancer | `dev@folio.test` | `Freelance123!` |
| Admin | `admin@folio.test` | `Admin123!` |

Additional seeded clients: `jonas@folio.test`, `priya@folio.test` (`Client123!`). Additional freelancers: `lena@folio.test`, `omar@folio.test`, `sara@folio.test` (`Freelance123!`).

The login page has “Use →” buttons that fill the form; it never submits automatically.

---

## Scripts

Run from the repository root:

| Command | Result |
| --- | --- |
| `npm run dev` | Express API (`:4000`) + Vite client (`:5173`) |
| `npm run build` | Client production build + server TypeScript build |
| `npm start` | Runs `server/dist/server.js` |
| `npm run typecheck` | Strict TypeScript check for both workspaces |
| `npm test` | Server integration/unit suite + client suite |
| `npm run db:generate` | Regenerate Prisma Client |
| `npm run db:migrate` | Create/apply a development migration |
| `npm run db:deploy` | Apply committed migrations |
| `npm run db:seed` | Idempotent demo seed |
| `npm run db:setup` | `docker compose up -d` + deploy + seed |

### Production-style single-origin run

```powershell
npm run build
$env:NODE_ENV = 'production'
# Optional for real HTTPS deployments:
# $env:COOKIE_SECURE = 'true'
npm start
```

With `NODE_ENV=production` and a built `client/dist`, Express serves the SPA and hashed assets, falls back to `index.html` for client routes, and keeps `/api` JSON 404s separate. Verified: `/api/health`, `/`, and `/projects` returned `200`; assets use immutable caching and the CSP allows same-origin scripts, styles, fonts, and images.

---

## AI assistant

The assistant is **backend-only**:

- Conversations and messages are stored in PostgreSQL and scoped to the authenticated owner.
- Tool arguments are validated with Zod; only allowlisted tools can run.
- Tools are read-only: `search_projects`, `get_project_details`, `get_user_profile`, `generate_profile_description`, `generate_project_brief`, and `generate_proposal_draft`.
- Search returns real open projects only; cancelled/completed projects and private fields are excluded.
- Drafts are returned to the UI for review. Nothing is auto-saved, published, or submitted.
- If `AI_API_KEY` is blank, `/api/ai/status` reports `local` and a deterministic fallback answers using the same read-only tools. This is the mode used for the delivered tests and smoke run.
- With a key, the provider path uses an OpenAI-compatible endpoint, bounded history, a three-round tool cap, timeout, and fallback to local mode on failure. The live provider path is implemented but was not exercised against an external account.

Suggested provider configuration:

```dotenv
AI_API_KEY=your_server_side_key
AI_BASE_URL=https://api.openai.com/v1
AI_MODEL=gpt-4o-mini
```

Never put the key in a `VITE_*` variable or any client file.

---

## Verification results (2026-12-03)

| Check | Result |
| --- | --- |
| Server tests | **39/39 passing** — 31 API integration + 8 unit, against `folio_test` |
| Client tests | **25/25 passing** — 4 files |
| Server typecheck/build | Pass |
| Client typecheck/build | Pass |
| Prisma migrate status | Clean, one migration applied |
| Seed idempotence | Ran twice without duplicates |
| Production static serving | `/api/health`, `/`, `/projects` return `200`; SPA fallback works |
| Real HTTP session cookie | Set with `HttpOnly`, `SameSite=Lax`; `document.cookie` is empty |
| Password change | Old sibling sessions revoked; current session replaced and remains valid |
| Browser smoke | Landing, registration validation + client signup, three role logins, project create/publish (with local AI brief), proposal submit, client acceptance dialog, notifications, assistant chat/history, admin overview/user suspension + restore, admin project moderation, settings profile draft, password change/restore |
| Responsive smoke | 390 px iframe: mobile bottom nav visible, no horizontal overflow on landing, discovery, or dashboard; spot screenshots confirmed the mobile header/nav and desktop hero |

The browser smoke discovered and fixed three real defects: duplicated profile-draft text, placeholder-heavy local project briefs, and unrendered Markdown in assistant replies. All suites were rerun after the fixes.

### Smoke-test data in the development database

The seed is additive and does not delete user-created records. The dev database currently contains the baseline seed plus smoke-test data:

- “Portfolio analytics dashboard for a design studio” — created and published by Maya, received Dev’s $5,000 / 90-day proposal, accepted, and now `IN_PROGRESS`.
- One extra registered client: **Nora Quinn** (`nora.quinn@example.test` / `StrongPass123!`).
- Additional assistant conversations from smoke testing.

The test database remains isolated and is truncated/rebuilt by the suite; the development database was never reset.

---

## Security summary

- Private endpoints require an opaque session cookie; no JWT or token is returned in JSON or stored in browser storage.
- Session tokens are random 32-byte values; only HMAC-SHA256 hashes are stored.
- Passwords use bcryptjs (12 rounds); login failures are generic; rate limiting covers login, registration, proposals, AI, and global traffic.
- Role middleware plus per-resource ownership checks protect projects, proposals, conversations, notifications, and profiles.
- Zod validates params, query strings, and bodies; Prisma parameterizes SQL.
- Helmet sets CSP, HSTS, frame denial, MIME sniffing protection, and a referrer policy; CORS is an explicit credentialed allowlist.
- Mutations require JSON and a trusted `Origin`; body size is capped at 1 MB.
- Public DTOs omit email, password hashes, sessions, and proposal lists; the AI tool layer uses its own whitelist.
- AI output is rendered as safe text/small Markdown subset, never raw HTML.
- Admin suspension deletes sessions; admin self-suspension is rejected.

### Dependency advisory

`npm audit` reports **4 high-severity advisories** in Prisma CLI build-time dependencies (`@prisma/config`, `deepmerge-ts`, `effect`, and the direct `prisma` devDependency). They are not in the runtime request path. npm’s suggested fix is a breaking Prisma downgrade to 6.12.0; applying it would risk migration/client drift, so it is documented rather than forced. Recheck after the next Prisma 6/7 release.

### Known limitations

- The external AI provider path is implemented but unverified against a live key; delivered behavior is local deterministic mode.
- No payments, contracts, user-to-user messaging, file uploads, email verification, or password reset; budgets/bids are informational.
- Rate limiting is in-memory and assumes one API instance.
- Exhaustive visual comparison across 360 px/1440 px breakpoints was not performed. Responsive verification used a 390 px iframe plus desktop spot checks and screenshots; it is not a claim of pixel-perfect review across every viewport.
- The production client bundle is a single ~632 kB minified chunk; route-level code splitting is a future optimization.
- The dev database contains the smoke-test records listed above. `npm run db:seed` does not remove them.
- Internal identifiers (`@folio/*`, `folio` database, `@folio.test` demo emails) retain the original slug even though the product brand is Handshake.

---

## Documentation

- [`docs/PRD.md`](docs/PRD.md) — product requirements and scope
- [`docs/TRD.md`](docs/TRD.md) — architecture, security, deployment
- [`docs/APP_FLOW.md`](docs/APP_FLOW.md) — end-to-end user and API flows
- [`docs/UI_UX_DESIGN_BRIEF.md`](docs/UI_UX_DESIGN_BRIEF.md) — visual system and Handshake identity
- [`docs/BACKEND_SCHEMA.md`](docs/BACKEND_SCHEMA.md) — models, endpoints, DTOs, rules
- [`docs/IMPLEMENTATION_PLAN.md`](docs/IMPLEMENTATION_PLAN.md) — milestones, verification, risks
- [`docs/PROJECT_INVENTORY.md`](docs/PROJECT_INVENTORY.md) — archive audit and rebuild decision

The original supplied archive was left untouched; the `NUL` payload and ZIP remain in their original location.
=======
# Handshake-Marketplace
>>>>>>> a033cf3a2f9e9430683517aa702b2eb1d00baa9a
