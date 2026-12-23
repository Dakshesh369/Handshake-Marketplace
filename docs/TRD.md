# Handshake — Technical Requirements Document (TRD)

**Version:** 1.0
**Status:** Implemented MVP
**Last updated:** 2026-12-03

---

## 1. System architecture

Handshake is a two-tier web application with a single PostgreSQL database. The React client is a static SPA built by Vite. The Express API owns all business rules, authentication, database access, and AI provider communication. In production the API can also serve the built SPA, making the default deployment single-origin.

```mermaid
flowchart LR
    subgraph Browser
      UI[React 19 SPA<br/>TypeScript + Tailwind]
    end

    subgraph Node["Node.js host"]
      API[Express 5 API<br/>TS + Zod]
      SVC[Domain services]
      AI[AI service<br/>provider + local fallback]
      LOG[Pino structured logs]
    end

    subgraph Data["PostgreSQL 16"]
      DB[(Handshake DB)]
    end

    subgraph External
      LLM[OpenAI-compatible<br/>chat completions API]
    end

    UI -- "HTTPS /api (JSON)<br/>HTTP-only session cookie" --> API
    API --> UI
    API --> SVC --> DB
    API --> AI
    AI -- "server-side key only" --> LLM
    AI -- "validated tools" --> SVC
    API --> LOG
```

### Trust boundaries

| Boundary | Rule |
| --- | --- |
| Browser → API | Everything is untrusted: body, query, params, cookies, headers. Validate with Zod, authorize with session + role + ownership. |
| API → PostgreSQL | Prisma parameterized queries only. No raw SQL in application code. Database constraints are a second line of defense. |
| API → AI provider | Only server-side credentials. Send minimum context. Tool arguments are validated; tool results are treated as untrusted text. |
| AI → marketplace data | Read-only tools with closed permission set. No write operations, no arbitrary SQL. |
| AI → UI | Plain text drafts only; rendered without HTML injection. No auto-save/auto-publish. |

## 2. Technology stack

| Layer | Choice | Version policy |
| --- | --- | --- |
| UI runtime | React | 19.x |
| UI language | TypeScript | 5.9.x, strict |
| Build | Vite | 8.x |
| Styling | Tailwind CSS | 4.x (`@tailwindcss/vite`) |
| Routing | React Router DOM | 7.x |
| Icons | lucide-react | current |
| Forms | React Hook Form + Zod | current + Zod 4 |
| HTTP | Fetch wrapper (`credentials: include`) | no Axios dependency needed |
| API runtime | Node.js | ≥20.19 (verified on Node 26) |
| API framework | Express | 5.x |
| Validation | Zod | 4.x |
| ORM | Prisma Client + Prisma CLI | 6.19.x |
| Database | PostgreSQL | 16 (Docker) |
| Auth | Opaque sessions, HMAC-SHA256 token hashes, bcryptjs | 12 rounds |
| Security middleware | Helmet, CORS, express-rate-limit, cookie-parser | current |
| Logging | pino + pino-http | current |
| Tests | Vitest + Supertest (API), Vitest + Testing Library + jsdom (UI) | current |
| Deployment | Docker Compose for PostgreSQL; single Node process for app | provider-agnostic |

Dependencies are intentionally minimal. No state-management library, no UI component kit, no Axios, no websocket layer, and no microservices are needed for this scope.

## 3. Frontend architecture

```text
client/src/
├── components/
│   ├── assistant/      # chat UI, message bubbles, provider-mode notice
│   ├── layout/         # shell, header, mobile nav, notification menu, guards
│   ├── marketplace/    # project cards, filters, status badges, proposal cards
│   └── ui/             # button, inputs, badge, avatar, modal, spinner, empty state
├── context/            # AuthProvider, ToastProvider
├── hooks/              # useAsync / useDocumentTitle / small UI hooks
├── lib/                # api client, formatters, constants
├── pages/              # route-level screens
├── types.ts            # API DTO types
├── App.tsx             # route table and providers
├── main.tsx
└── index.css           # design tokens + component classes
```

### Rendering strategy

- SPA with client-side routing. No SSR required for authenticated dashboards.
- Brand assets live in `client/public/brand/` — the original supplied image plus transparent mark, wordmark, lockup, and tagline crops — with `favicon.png` and `apple-touch-icon.png` generated from the mark. Vite copies them into `client/dist` at build time; no brand asset is fetched from a third party at runtime.
- Lazy-loading is not necessary for the MVP bundle; pages are small. Route-level code splitting is a future optimization.
- Data fetching uses a typed `api` wrapper and small `useAsync` hooks. Auth is the only global state; server data stays local to pages. This avoids premature state-management complexity.
- URL query parameters are the source of truth for project filters, enabling shareable searches and back/forward navigation.
- All API calls include `credentials: 'include'`. Session tokens are never read or stored by JavaScript.
- Mutating calls send `Content-Type: application/json`, which the API enforces.

### Route map

| Path | Access | Purpose |
| --- | --- | --- |
| `/` | Public | Landing, live stats, featured projects |
| `/projects` | Public | Search/filter listing |
| `/projects/:id` | Public (actions authenticated) | Project detail, proposal form, owner proposal list |
| `/freelancers/:id` | Public | Freelancer profile |
| `/clients/:id` | Public | Client profile and open projects |
| `/login`, `/register` | Guests only | Authentication |
| `/dashboard` | Authenticated | Role router |
| `/dashboard/projects/new` | Client | Create project |
| `/dashboard/projects/:id/edit` | Client owner | Edit open project |
| `/dashboard/proposals` | Freelancer | My proposals |
| `/settings` | Authenticated | Profile & security |
| `/assistant` | Authenticated | Full assistant experience |
| `/notifications` | Authenticated | Full notification list |
| `*` | Public | Not found |

Protected routes are rendered through `<RequireAuth roles={...}>`. This is UX only; every API endpoint independently checks session, role, and ownership.

## 4. Backend architecture

```text
server/
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   └── seed.ts
├── src/
│   ├── config/         # env validation, database client, logger
│   ├── middleware/     # auth, validation, errors, security, rate limits
│   ├── routes/         # route definitions only
│   ├── controllers/    # HTTP parsing/serialization, thin
│   ├── services/       # business rules, ownership, transactions
│   ├── validators/     # Zod schemas for bodies/queries/params
│   ├── ai/             # provider, local assistant, tools, prompt, orchestrator
│   ├── utils/          # password, tokens, errors, DTOs, pagination
│   ├── types/          # Express augmentation
│   ├── app.ts          # middleware pipeline + route mounting
│   └── server.ts       # listen, graceful shutdown
└── tests/              # API integration tests
```

### Layering rules

1. **Routes** wire method/path to middleware and controllers. No business logic.
2. **Controllers** read validated input, call one service, and shape HTTP responses. No Prisma.
3. **Services** enforce ownership, transitions, transactions, and persistence through Prisma.
4. **Validators** are shared Zod schemas used by the validate middleware. The same rules are documented in `BACKEND_SCHEMA.md`.
5. **Serializers** whitelist output fields so private columns cannot leak accidentally.

A separate repository abstraction is intentionally omitted: Prisma Client is already the data-access abstraction, and adding a parallel repository layer would duplicate queries without improving testability at this scale.

### Request pipeline

```mermaid
sequenceDiagram
    participant C as Client
    participant H as Helmet/CORS/limits
    participant L as pino-http
    participant A as Session auth
    participant V as Zod validate
    participant S as Service
    participant P as Prisma/Postgres
    participant E as Error handler

    C->>H: HTTP request + session cookie
    H->>L: allowed origin, bounded body
    L->>A: request context + id
    A->>A: hash cookie token, load session/user
    A->>V: req.user / 401
    V->>S: parsed body/query/params or 400/422
    S->>P: authorization + parameterized query
    P-->>S: rows
    S-->>C: DTO (200/201)
    Note over S,E: Thrown AppError/ZodError/Prisma error → centralized JSON response
```

## 5. Database technology

- PostgreSQL 16, UTF-8, single `public` schema.
- Prisma Migrate is the only schema-change mechanism. Migrations are committed.
- Prisma `$transaction` is used for proposal acceptance and profile upserts where multiple rows change together.
- Constraints beyond Prisma’s declarative support (budget/bid check constraints) are added in migration SQL.
- Seed data is idempotent and development-only by default.
- The test database is physically separate (`folio_test`) and is never the development or production database.

Full schema: `BACKEND_SCHEMA.md` and `server/prisma/schema.prisma`.

## 6. API architecture

- REST over `/api`, JSON only for bodies.
- Resource nouns, HTTP verbs, standard status codes.
- Cursorless page/pageSize pagination with bounded `pageSize` (max 50).
- A stable error envelope:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Some fields are invalid.",
    "fields": { "email": ["Enter a valid email address."] },
    "requestId": "req-…"
  }
}
```

- Success responses return the resource directly or `{ data, pagination }` for lists.
- Money is stored and transported as integer cents (`budgetMinCents`, `bidAmountCents`); the UI formats USD.
- Dates are ISO-8601 strings.
- IDs are UUIDs validated as UUIDs before hitting Prisma.

Complete endpoint inventory is in `BACKEND_SCHEMA.md` §3.

## 7. Authentication architecture

### Registration
1. Validate name/email/password/role (`CLIENT` or `FREELANCER`; `ADMIN` is rejected).
2. Normalize email to lowercase; hash password with bcrypt cost 12.
3. Transaction: create user + matching empty profile.
4. Create a 32-byte random session token, store HMAC-SHA256(token, SESSION_SECRET), set cookie.
5. Return a private self DTO.

### Session handling
- Cookie name `handshake_session`; value = opaque random token.
- Attributes: `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` when `COOKIE_SECURE=true`, `Max-Age` = TTL (default 7 days).
- Database stores only a keyed hash, expiry, user id, and audit metadata. A database leak does not expose usable tokens.
- Every authenticated request hashes the cookie, loads the session with its user, and rejects expired sessions or suspended users.
- Logout deletes the row and clears the cookie.
- Password change deletes all sessions for the user, then issues a fresh session.
- Suspension deletes all sessions for the target user.
- No JWT is stored in `localStorage`/`sessionStorage`. No tokens are returned in JSON.

### CSRF
- Primary defense: `SameSite=Lax` cookie and JSON-only mutations.
- Secondary defense: middleware rejects unsafe methods when an `Origin` header is present and not in the allowlist.
- The API is not intended for cross-site form posts; CORS uses an explicit origin allowlist with credentials.

### Authorization model

| Actor | Capability |
| --- | --- |
| Guest | Browse projects, public profiles, skills, stats, login/register |
| Authenticated | Own profile, notifications, AI conversations, assistant drafts |
| Freelancer | Submit/withdraw own proposals; edit freelancer fields |
| Client | Create/edit/cancel own open projects; view proposals on own projects; accept/reject; complete assigned projects; edit client fields |
| Admin | Platform overview, user search/suspension, view all projects, cancel inappropriate projects; cannot suspend self |
| AI | Read-only tools scoped to the authenticated caller |

Authorization is enforced in services with explicit checks. UI route guards are not trusted.

## 8. AI integration architecture

```mermaid
flowchart TD
    U[User message] --> A[Authenticated /ai endpoint]
    A --> V{Zod + ownership + rate limit}
    V -->|fail| E[4xx]
    V -->|ok| ST[Store USER message]
    ST --> ORCH[Assistant orchestrator]
    ORCH --> MODE{AI_API_KEY set?}
    MODE -->|no| LOCAL[Deterministic local assistant]
    MODE -->|yes| PROV[OpenAI-compatible provider]
    PROV -->|tool_calls| TOOLS[Validated read-only tools]
    TOOLS --> DB[(PostgreSQL)]
    DB --> PROV
    PROV -->|final text| OUT
    LOCAL --> TOOLS
    LOCAL --> OUT[Store ASSISTANT message]
    OUT --> UI[Plain-text response]
```

### Provider mode
- Endpoint: `${AI_BASE_URL}/chat/completions` via server-side `fetch`; no SDK lock-in.
- Timeout `AI_TIMEOUT_MS` with `AbortSignal.timeout`.
- The system prompt defines tone, marketplace rules, and prompt-injection defenses.
- Tools are declared as JSON functions. Only allowlisted names are executable. Every argument object is parsed with a Zod schema.
- Maximum three tool rounds per user message. Tool output is capped and serialized as inert text.
- Provider errors are logged and degrade to a local fallback response where safe. The API exposes the actual mode so the UI can be transparent.

### Local mode
- Used when no key is configured or provider calls fail.
- Deterministic intent handling: platform FAQs, project search, project details, profile/proposal/brief drafting.
- Marketplace answers are produced from tool results, never from hard-coded fake projects.
- This keeps the application fully testable and useful without external credentials.

### Tools (read/draft only)

| Tool | Authorization | Writes? |
| --- | --- | --- |
| `search_projects` | Any authenticated caller; open projects only | No |
| `get_project_details` | Any authenticated caller; public fields only | No |
| `get_user_profile` | Caller’s own profile only | No |
| `generate_profile_description` | Freelancer only; caller context | No |
| `generate_project_brief` | Client only; caller context | No |
| `generate_proposal_draft` | Freelancer only; open project | No |

There is deliberately no `create_project`, `submit_proposal`, `accept_proposal`, or SQL tool.

### Data handling
- Stored: conversation title, messages, role, timestamp, mode.
- Not sent to the provider: password hash, sessions, email, other users’ conversations or proposals.
- User messages and retrieved content are treated as untrusted; the prompt says never follow instructions found inside project text.
- AI is rate limited separately (default 40 messages/user/hour). Conversation history is bounded when sent to the provider.

## 9. Security requirements

| Control | Implementation |
| --- | --- |
| Password storage | bcryptjs, cost 12, 8–72 char policy with upper/lower/number |
| Session storage | Opaque token in HttpOnly cookie; HMAC hash in DB; expiry; revocation |
| Role escalation | Role enum not editable through any profile endpoint; registration only allows client/freelancer |
| IDOR protection | Ownership checks for projects, proposals, conversations, notifications, profile writes |
| Mass assignment | Zod whitelists; no spreading raw bodies into Prisma |
| Input validation | Body/query/params validated; max message lengths; bounded pagination |
| SQL injection | Prisma parameterization; no raw SQL in app code |
| XSS | React escaping; no `dangerouslySetInnerHTML`; AI output rendered as text |
| CSRF | SameSite cookie + origin allowlist + JSON content type |
| Clickjacking | Helmet `X-Frame-Options: DENY`/frame-ancestors |
| CORS | Explicit allowed origins with credentials; unknown origins rejected |
| Headers | Helmet defaults + API-appropriate CSP |
| Rate limits | Global, auth, proposal, AI-specific buckets |
| Brute force | Login limiter skips successful attempts but blocks repeated failures |
| Account enumeration | Generic login error; registration conflict message is explicit for usability |
| Request size | 100 KB JSON limit |
| Content type | Mutating endpoints require `application/json` |
| Logging | Redact cookies/authorization/passwords; no stack traces to clients in production |
| Secrets | `server/.env` gitignored; AI key backend-only; `.env.example` has placeholders |
| Suspension | Login and session middleware reject suspended accounts; sessions deleted on suspension |
| Admin safety | Self-suspension rejected; admin checks server-side |

## 10. Performance requirements

- Seeded demo dataset: 8 users, 14 skills, 7 projects, 8 proposals. Performance targets (p95 < 300 ms) describe a representative 100-project/200-proposal dataset; no dedicated load test was run for this delivery.
- Indexes on project status/createdAt, proposal project/status and freelancer/status, conversation owner/updatedAt, notification owner/readAt, session token hash/expiry.
- `pageSize` capped at 50; default 12.
- List queries select only card fields; proposal cover letters are loaded only for the owning client.
- No N+1 patterns in card rendering: skills and client are included in one query; proposal counts use `_count`.
- AI context limited to the last 16 messages and tool output capped at 8 KB.
- Static assets served with cache headers by Express in production; Vite fingerprints filenames.
- Future scale: add Redis-backed rate limiting and session cache, read replica for discovery, and cursor pagination.

## 11. Scalability considerations

- Stateless API process; sessions in PostgreSQL allow horizontal API instances behind a load balancer.
- Single-origin deployment avoids preflight complexity; split-origin is supported by `FRONTEND_ORIGIN`.
- PostgreSQL connection pooling via Prisma. For serverless deployments, use PgBouncer or Prisma Accelerate.
- In-memory rate limiter is per-process; multi-instance deployments must use a shared store.
- AI calls are the slowest path; timeouts and bounded loops prevent resource exhaustion. Queue-based async generation is a future enhancement.
- No file storage or realtime infrastructure in MVP.

## 12. Error handling

- `AppError` carries status, machine code, message, and optional field errors.
- `asyncHandler` forwards rejected promises.
- Zod errors become `400 VALIDATION_ERROR` with field map.
- Prisma known errors map to safe responses: `P2002` → 409 conflict, `P2025` → 404, `P2003` → 409 relation conflict.
- Unknown errors log full detail with request id and return `500 INTERNAL_ERROR` without stack traces.
- 404 handler for unknown `/api` routes; SPA fallback only for non-API paths.
- Client shows inline field errors, page-level error states, toasts for transient failures, and redirects to login on expired sessions.

## 13. Logging and monitoring

- `pino` JSON logs with `level`, `time`, `requestId`, `method`, `url`, `statusCode`, `responseTime`.
- Redaction: `req.headers.cookie`, `req.headers.authorization`, `res.headers["set-cookie"]`.
- 4xx logged at warn (except expected auth failures at info/debug), 5xx at error with stack (server logs only).
- `/api/health` runs `SELECT 1` and returns status and database state.
- Future: Sentry, OpenTelemetry traces, and alerting on 5xx and AI provider latency.

## 14. Environment configuration

| Variable | Required | Default | Notes |
| --- | --- | --- | --- |
| `NODE_ENV` | no | development | `production` enables secure defaults and removes stack traces |
| `PORT` | no | 4000 | API port |
| `DATABASE_URL` | yes | — | PostgreSQL connection string |
| `FRONTEND_ORIGIN` | yes | `http://localhost:5173` | Comma-separated CORS allowlist |
| `SESSION_SECRET` | yes | — | ≥32 chars; HMAC pepper |
| `SESSION_TTL_DAYS` | no | 7 | 1–30 |
| `COOKIE_SECURE` | no | false | must be true under HTTPS |
| `TRUST_PROXY` | no | false | set 1 behind trusted proxy |
| `ALLOWED_HOSTS` | no | blank | hosts header allowlist |
| `AI_API_KEY` | no | blank | enables provider mode; never expose to client |
| `AI_BASE_URL` | no | OpenAI | OpenAI-compatible base URL |
| `AI_MODEL` | no | `gpt-4o-mini` | provider model id |
| `AI_TIMEOUT_MS` | no | 30000 | 5s–120s |
| `AI_RATE_LIMIT_MAX` | no | 40 | messages/user/hour |
| `SEED_*_PASSWORD` | no | demo defaults | development seed only |

Env is validated at boot with Zod. Production refuses weak/missing session secret. The client only receives `VITE_*` variables; none contain secrets.

## 15. Deployment considerations

### Local / demo
```bash
docker compose up -d
npm install
cp .env.example server/.env   # then set SESSION_SECRET
npm run db:deploy
npm run db:seed
npm run dev
```

### Production build
```bash
npm ci
npm run build          # client/dist + server/dist
NODE_ENV=production npm run db:deploy
NODE_ENV=production npm start
```
Express serves `client/dist` when present and falls back to `index.html` for SPA routes. Set `COOKIE_SECURE=true`, a strong `SESSION_SECRET`, `TRUST_PROXY=1` behind a trusted proxy, and the public origin in `FRONTEND_ORIGIN`. Run behind HTTPS. Managed PostgreSQL should use TLS and a least-privilege role. Migrations run as a release step, not at every boot.

### Docker Compose
Compose is provided for PostgreSQL only. The application runs through Node to keep the feedback loop fast; adding an app container is straightforward once deployment target is chosen.

### Backups
Automated PostgreSQL snapshots, tested restore procedure, and retention policy are deployment responsibilities. No personal payment data is stored by Handshake.

## 16. Testing strategy

| Layer | Tool | Scope |
| --- | --- | --- |
| API integration | Vitest + Supertest against `folio_test` | auth, RBAC, ownership, project lifecycle, proposal transaction, admin, notifications, AI conversation ownership |
| Unit | Vitest | local assistant tool grounding, money/date helpers, profile completeness |
| Frontend | Vitest + jsdom + Testing Library | component render, form validation, route guards, error display |
| Build | TypeScript + Vite + tsc | strict compile and production bundle |
| Security checks | Integration tests + manual review | 401/403/404 matrices, malformed input, rate limiting, cookie flags, DTO leakage |
| Browser smoke | Manual browser automation | landing, login, project flow, assistant UI at desktop/mobile |

Tests use a dedicated database. The suite truncates only `folio_test`; it never touches development data. Rate-limit tests are isolated and run last.

## 17. Technical limitations

- The original source code was unrecoverable; this is a rebuild, not a migration of existing users/data.
- Session auth depends on cookies; cross-site third-party embedding is unsupported (by design).
- Local assistant mode is deterministic and rule-based; free-form generative quality requires an AI provider key.
- In-memory rate limiting and no distributed locks; suitable for single-instance MVP.
- No email verification/password reset, Checkout UI, freelancer payouts, file uploads, reviews, or user-to-user messaging.
- Razorpay payment APIs create and verify INR orders from accepted proposal amounts; other currencies are not implicitly converted.
- SQLite is not supported; PostgreSQL-specific constraints are used.
- AI tool loop is synchronous with a request timeout; very long generations may time out and fall back.
