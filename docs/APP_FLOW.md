# Handshake — Application Flow

**Version:** 1.0
**Last updated:** 2026-12-03

This document describes how users move through the SPA, which API calls each action triggers, and how failures are recovered. API paths are relative to `/api`.

---

## 1. Application entry point

```mermaid
flowchart TD
    A[Browser loads SPA] --> B[main.tsx: mount React + ToastProvider]
    B --> C[AuthProvider: GET /auth/me]
    C -->|200 user| D[Render AppShell + routes]
    C -->|401| E[Render as guest]
    D --> F{Path}
    E --> F
    F -->|/| G[Landing: GET /stats + /projects?limit=3]
    F -->|/projects| H[Discovery]
    F -->|/dashboard| I{Authenticated?}
    I -->|no| J[Redirect /login with return path]
    I -->|client| K[Client dashboard]
    I -->|freelancer| L[Freelancer dashboard]
    I -->|admin| M[Admin dashboard]
    F -->|unknown| N[Not found]
```

The boot request is the only global loading gate. A failed `/auth/me` does not block public pages. The API `401` handler clears the auth context and sends protected screens to login.

### Shared shell

- **Desktop header:** logo, Browse projects, Assistant, role-aware dashboard link, notification bell, account menu.
- **Mobile:** compact header plus fixed bottom navigation (Home, Projects, Assistant, Dashboard, Menu). Content has bottom padding and `safe-area-inset-bottom`.
- **Footer:** product, marketplace, and security links.
- Toasts announce success and failure; inline errors remain attached to forms.

---

## 2. User registration flow

```mermaid
sequenceDiagram
    actor U as Visitor
    participant R as /register
    participant API as POST /auth/register
    participant DB as PostgreSQL
    U->>R: Choose Client or Freelancer, enter name/email/password
    R->>R: Client-side Zod validation
    R->>API: JSON {name,email,password,role}
    API->>API: Rate limit + validate + normalize email
    API->>DB: Transaction: create User + role profile
    API->>DB: Create session row (hashed token)
    API-->>R: 201 user + Set-Cookie (HttpOnly)
    R->>R: Update AuthProvider, toast success
    R->>API: GET /users/overview
    R-->>U: Redirect /dashboard
```

**Failure paths**
- 400 validation → field-level messages.
- 409 email exists → inline email error and link to login.
- 429 → “Too many attempts” toast; form stays filled.
- Network failure → form-level error with retry; no data is cleared.

**Edge cases**
- `ADMIN` role is rejected by the server; only client/freelancer can self-register.
- If session creation fails, the user/profile transaction is not presented as a successful login; the user is asked to log in.

---

## 3. Login flow

```mermaid
flowchart TD
    A[/login] --> B[Enter email + password]
    B --> C[POST /auth/login]
    C --> D{Valid, active account?}
    D -->|yes| E[Set session cookie + return self DTO]
    E --> F[Refresh auth context]
    F --> G{Return path?}
    G -->|protected target| H[Navigate target]
    G -->|none| I[Navigate /dashboard]
    D -->|no| J[Generic 401: Invalid email or password]
    J --> B
    D -->|suspended| K[403: Account unavailable]
    K --> B
    C -->|429| L[Rate limit message]
    L --> B
```

Login never reveals whether an email exists. Successful logins are not counted by the failure limiter. A user with an already-valid session visiting `/login` is redirected to `/dashboard` by the guest guard.

---

## 4. Logout flow

1. Account menu → **Log out**.
2. `POST /auth/logout` with the session cookie.
3. Server deletes the session row, clears the cookie, returns `204`.
4. Auth context is reset and local page state is discarded.
5. Navigate to `/`; a toast confirms logout.

If the network call fails, the client still clears local state and the cookie remains until expiry; the user can retry. The server-side session deletion is authoritative when it succeeds.

---

## 5. Client onboarding

```mermaid
flowchart LR
    A[Register as Client] --> B[Empty ClientProfile created]
    B --> C[/dashboard]
    C --> D[Prompt: complete profile]
    D --> E[/settings]
    E --> F[Company, industry, website, headline, bio, location]
    F --> G[PUT /users/profile]
    G --> H[Profile saved]
    H --> I[Prompt: create first project]
    I --> J[/dashboard/projects/new]
```

The client dashboard shows a checklist until the first project is published. Company name is optional but visible on project cards when present. Profile photo URLs are optional; invalid or unsafe URLs are rejected by validation and the avatar falls back to initials.

---

## 6. Freelancer onboarding

1. Register as Freelancer → empty `FreelancerProfile` record.
2. Redirect to `/settings` if profile completeness is below 50%.
3. Add headline, bio, title, hourly rate, availability, experience, portfolio URL, and skills.
4. Save via `PUT /users/profile` (transactional user + profile + skill replacement).
5. Dashboard computes completeness from required fields and skills.
6. Recommended projects use the freelancer’s selected skills as a filter.

A freelancer can browse and apply before reaching 100% completeness, but the UI warns that a stronger profile improves client trust.

---

## 7. Client dashboard flow

**Endpoint:** `GET /users/overview` and `GET /users/projects`

```mermaid
flowchart TD
    A[/dashboard as Client] --> B[GET /users/overview]
    B --> C[Counts: open, in progress, completed, proposals received]
    B --> D[Recent projects with proposal counts]
    D --> E{Project row action}
    E -->|View| F[/projects/:id]
    E -->|Edit if OPEN| G[/dashboard/projects/:id/edit]
    E -->|Proposals if OPEN/IN_PROGRESS| F
    C --> H[CTA: Post a project]
    H --> I[/dashboard/projects/new]
```

Owner actions on a project detail page:
- **View proposals** loads `GET /projects/:id/proposals` only for the owner/admin.
- **Accept** calls `PATCH /proposals/:id/accept` after a confirmation dialog.
- **Reject** calls `PATCH /proposals/:id/reject` after confirmation.
- **Mark complete** appears for `IN_PROGRESS` and calls `POST /projects/:id/complete`.
- **Cancel project** appears for `OPEN` and calls `POST /projects/:id/cancel`.

After mutations, the project detail and dashboard query are refreshed; a toast shows the result.

---

## 8. Freelancer dashboard flow

**Endpoint:** `GET /users/overview`, `GET /users/proposals`, `GET /projects?skills=…`

```mermaid
flowchart TD
    A[/dashboard as Freelancer] --> B[GET /users/overview]
    B --> C[Counts: pending, accepted, active, open marketplace]
    B --> D[Profile completeness meter]
    B --> E[Recommended projects based on skills]
    B --> F[Recent proposals]
    E --> G[/projects/:id]
    F --> H[/dashboard/proposals]
    D --> I[/settings]
    G --> J{Open and not already applied?}
    J -->|yes| K[Proposal form]
    J -->|no| L[Status / disabled explanation]
```

---

## 9. Project creation flow

```mermaid
sequenceDiagram
    actor C as Client
    participant F as Project form
    participant AI as Assistant (optional)
    participant API as POST /projects
    participant DB as PostgreSQL
    C->>F: Title, category, description, skills, budget, deadline
    opt Needs help with the brief
      C->>AI: POST /ai/drafts/project-brief {notes}
      AI-->>F: Editable title/description/suggested skills
      C->>F: Review and insert draft
    end
    F->>F: Zod validation: title 10–140, description 80–8000, budget range
    F->>API: JSON payload
    API->>API: Auth + role CLIENT + validation
    API->>DB: Create Project + ProjectSkill rows in transaction
    API-->>F: 201 project
    F-->>C: Navigate /projects/:id with success toast
```

Rules:
- Client role required; admin cannot create as a client.
- Budgets are converted from USD inputs to integer cents before sending.
- Deadline must not be in the past.
- Skills are selected from the catalog, max 10.
- AI drafts never auto-publish; the user must submit the form.

Edit flow uses the same page at `/dashboard/projects/:id/edit`; only the owning client can edit and only while `OPEN`. Save uses `PATCH /projects/:id`.

---

## 10. Project discovery flow

```mermaid
flowchart TD
    A[/projects] --> B[Parse URL query: q, category, skills, budgetMin, budgetMax, sort, page]
    B --> C[GET /projects + GET /skills]
    C --> D[Render filter bar + project cards]
    D --> E[User changes filter]
    E --> F[Update URLSearchParams + refetch]
    D --> G[Click card]
    G --> H[/projects/:id]
    H --> I[GET /projects/:id]
    I --> J{Viewer}
    J -->|Guest| K[Public detail + login CTA]
    J -->|Freelancer| L[Proposal action or existing proposal status]
    J -->|Owning client| M[Proposal list + management]
    J -->|Admin| N[Moderation controls]
```

Discovery returns only public fields. Cancelled/completed projects are excluded from the open listing by default; direct links still render their final state. Empty results show a reset-filters action. Pagination preserves filters.

---

## 11. Project application / proposal submission flow

> “Application” and “proposal” refer to the same domain object in Handshake. The API and UI consistently use **Proposal**.

```mermaid
sequenceDiagram
    actor F as Freelancer
    participant P as Project detail
    participant API as POST /projects/:id/proposals
    participant DB as PostgreSQL
    F->>P: Click Apply
    P->>P: Require auth + freelancer role
    F->>P: Cover letter, bid, estimated days
    opt Improve draft
      F->>API: POST /ai/drafts/proposal {projectId, highlights}
      API-->>F: Editable cover letter draft
      F->>P: Review and edit
    end
    P->>API: JSON {coverLetter, bidAmount, estimatedDays}
    API->>API: Validate + check role + not owner + project OPEN
    API->>DB: Check no existing proposal; create PENDING proposal
    API->>DB: Create notification for project owner
    API-->>P: 201 proposal
    P-->>F: Status card + success toast
```

Blocking conditions:
- Project not `OPEN` → 409.
- Already proposed → 409 with a link to the existing status.
- Client/admin → 403.
- Bid/day limits violated → 400 with field errors.
- Rate limit exceeded → 429.

---

## 12. Proposal management flow

```mermaid
stateDiagram-v2
    [*] --> PENDING: Freelancer submits
    PENDING --> WITHDRAWN: Freelancer withdraws
    PENDING --> ACCEPTED: Client accepts
    PENDING --> REJECTED: Client rejects
    PENDING --> REJECTED: Another proposal accepted
    ACCEPTED --> [*]
    REJECTED --> [*]
    WITHDRAWN --> [*]
```

### Accept proposal (atomic)

1. Client confirms in a dialog.
2. `PATCH /proposals/:id/accept`.
3. Service verifies: caller owns project, project is `OPEN`, proposal is `PENDING`.
4. Transaction:
   - proposal → `ACCEPTED`
   - all other `PENDING` proposals → `REJECTED`
   - project → `IN_PROGRESS`, `assignedFreelancerId` set
   - notifications for accepted and rejected freelancers
5. UI refreshes project, proposal list, and notifications.

### Withdraw / reject
- Withdraw checks proposal author and `PENDING` status.
- Reject checks project owner and `PENDING` status.
- Accepted proposals cannot be withdrawn; completed/cancelled projects cannot change proposals.

### Complete project
- Owner + `IN_PROGRESS` only; `POST /projects/:id/complete`.
- Sets status `COMPLETED`, `completedAt`, and notifies the assigned freelancer.

### Cancel project
- Owner + `OPEN` (or admin + non-completed): `POST /projects/:id/cancel`.
- Pending proposals become `WITHDRAWN`? No — they remain `PENDING` for historical fidelity but the project is no longer actionable; the UI disables actions. Accepted projects (in progress) cannot be cancelled by a client in MVP; admins may cancel for moderation.

---

## 13. User profile management flow

```mermaid
flowchart TD
    A[/settings] --> B[GET /users/profile]
    B --> C[Profile tab: common + role fields + skills]
    C --> D{Save}
    D --> E[PUT /users/profile]
    E --> F{role-specific validation}
    F -->|ok| G[Transaction: update user, upsert profile, replace skills]
    G --> H[Return updated self profile]
    F -->|invalid| I[Inline errors]
    C --> J[AI: Draft description]
    J --> K[POST /ai/drafts/profile]
    K --> L[Editable draft in bio field]
    L --> D
    B --> M[Security tab]
    M --> N[PATCH /auth/password]
    N --> O[Verify current password, rotate sessions, set new cookie]
```

Public profile access:
- `/freelancers/:id` → `GET /freelancers/:id`
- `/clients/:id` → `GET /clients/:id` plus open projects
- Only public fields are shown; email is never rendered.
- Owners see an “Edit profile” shortcut.

Edge cases: duplicate skill ids are deduplicated, max 20 skills, URL fields require http(s), and hourly rate is limited to a sane range.

---

## 14. AI chatbot interaction flow

```mermaid
sequenceDiagram
    actor U as User
    participant W as Assistant UI
    participant API as AI routes
    participant ORCH as Orchestrator
    participant T as Tools
    participant DB as PostgreSQL
    participant LLM as Provider (optional)
    U->>W: Open assistant
    W->>API: GET /ai/status
    W->>API: GET /ai/conversations
    API-->>W: Owned conversations
    U->>W: "Find React projects under $3,000"
    W->>API: POST /ai/conversations/:id/messages
    API->>API: Auth + ownership + rate limit + length check
    API->>DB: Store USER message
    API->>ORCH: history + user context
    alt provider configured
      ORCH->>LLM: system + history + tool schema
      LLM-->>ORCH: tool_call search_projects
      ORCH->>T: validate args
      T->>DB: open projects matching filters
      DB-->>T: rows
      T-->>ORCH: bounded JSON
      ORCH->>LLM: tool result
      LLM-->>ORCH: grounded answer
    else local mode
      ORCH->>T: deterministic search intent
      T->>DB: same query
      ORCH->>ORCH: format real results
    end
    ORCH->>DB: Store ASSISTANT message + mode
    ORCH-->>API: message
    API-->>W: assistant message + mode
    W-->>U: Plain-text answer, project links/IDs
```

UI capabilities:
- New conversation, conversation list, delete conversation.
- Suggested prompts on an empty conversation.
- Sending indicator; input disabled while a reply is pending.
- Plain-text rendering (no Markdown HTML injection).
- Provider mode notice: “Local assistant — add an AI key for free-form answers.”
- Project results include a link to `/projects/:id`.

Failure handling:
- 404 conversation → clear selection, create/select another.
- 429 → cooldown notice, input preserved.
- Provider timeout → server local fallback; UI still receives an answer and displays actual mode.
- Message too long → client prevents over 4,000 characters; server enforces.

---

## 15. Conversation history flow

1. `/assistant` loads `GET /ai/conversations` (newest first, max 50).
2. Selecting a conversation calls `GET /ai/conversations/:id` which includes ordered messages.
3. The first user message auto-titles the conversation (truncated).
4. Conversation list updates after each reply.
5. Delete calls `DELETE /ai/conversations/:id`, then selects the next conversation or a blank state.
6. All reads/writes verify `conversation.userId === session.user.id`; otherwise `404` (not `403`) to avoid revealing existence.
7. Floating assistant widget uses the same endpoints and selects the most recently updated conversation.

Retention: messages persist until the user deletes the conversation. There is no automatic provider-side retention; Handshake only sends bounded context.

---

## 16. Error and recovery flows

```mermaid
flowchart TD
    A[API call] --> B{Response}
    B -->|2xx| C[Render data / success toast]
    B -->|400 validation| D[Inline field errors + focused first invalid field]
    B -->|401| E[Clear auth; toast session expired; redirect /login?next=...]
    B -->|403| F[Forbidden state with explanatory copy]
    B -->|404| G[Not found state with back link]
    B -->|409| H[Business conflict toast + refresh stale data]
    B -->|429| I[Rate limit message with retry later]
    B -->|5xx| J[Generic error panel with Retry]
    B -->|network| K[Offline/error panel with Retry; preserve form values]
```

- Errors never display stack traces or database details.
- Forms retain values after failures.
- Retry buttons refetch only the failed resource.
- Session expiry is handled centrally by the API client event (`handshake:session-expired`).
- Deleting the active conversation while a message is sending is prevented by disabling actions during send.
- Optimistic updates are avoided for sensitive actions; the server response is authoritative.

---

## 17. Administrator workflows

```mermaid
flowchart TD
    A[/dashboard as Admin] --> B[GET /admin/overview]
    B --> C[Tabs: Overview / Users / Projects]
    C --> D[Users: GET /admin/users?q=&page=]
    D --> E{Action}
    E -->|Suspend| F[PATCH /admin/users/:id/suspension {suspended:true}]
    E -->|Reactivate| G[PATCH ... {suspended:false}]
    F --> H[Sessions deleted; user blocked]
    C --> I[Projects: GET /admin/projects]
    I --> J{Cancel inappropriate project}
    J --> K[POST /projects/:id/cancel]
    K --> L[Status CANCELLED, removed from discovery]
```

Admin constraints:
- All admin routes require the `ADMIN` role server-side.
- Self-suspension is rejected.
- Suspension invalidates all of the target user’s sessions immediately.
- Admins cannot accept proposals on behalf of clients or create proposals.
- Completed projects cannot be cancelled.

---

## 18. Cross-flow conventions

| Convention | Behavior |
| --- | --- |
| Return paths | Login redirects back to the originally requested path only if it is an internal path (`/...`) |
| Status colors | Open = teal, In progress = navy, Completed = green/teal, Cancelled = muted/rose, Pending = amber |
| Money | USD inputs in the UI, integer cents in the API; formatted with `Intl.NumberFormat` |
| Dates | Stored UTC, displayed in the user’s locale with a stable format |
| Notifications | Bell polls on mount and after mutations; unread count is bounded display (`9+`) |
| Accessibility | Dialogs trap focus, Escape closes, forms use labels and `aria-describedby` errors |
| Mobile | Bottom nav is fixed; main content has `padding-bottom`; assistant input avoids the iOS safe area |
