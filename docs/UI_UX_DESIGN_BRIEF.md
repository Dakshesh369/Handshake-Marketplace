# Handshake — UI/UX Design Brief

**Version:** 1.0
**Last updated:** 2026-12-03
**Design source:** recovered compiled Tailwind stylesheet from the supplied archive (see `PROJECT_INVENTORY.md`)

---

## 1. Product design goals

1. **Credible, not corporate.** Handshake should feel like a well-edited professional publication: warm paper, deep navy, calm teal, confident typography.
2. **Action clarity.** Every screen answers “what can I do next?” through one primary action and visible status.
3. **Trust through restraint.** Real data, clear identities, and no dark-pattern urgency. AI is an assistant, visibly bounded and never the decision-maker.
4. **Fast scanning.** Project cards and proposal rows prioritize title, budget, skills, and status over decoration.
5. **Inclusive by default.** Keyboard-friendly forms, readable contrast, touch targets, and safe mobile navigation.

## 2. Target audience

- **Clients (28–50):** founders, operators, marketing/product leads; often on desktop during work hours, mobile for quick review.
- **Freelancers (22–45):** designers, developers, writers, marketers; mobile-heavy discovery, desktop proposal writing.
- **Admins:** operations staff on desktop, handling moderation in short bursts.

The interface avoids jargon, gamification, and hype. It uses plain language (“Post a project”, “Send proposal”, “Mark complete”).

## 3. Design principles

| Principle | Application |
| --- | --- |
| **Paper, not glass** | Warm `paper` backgrounds and solid white cards; blur only on the sticky header and overlays. |
| **One clear primary action** | Navy for account/marketplace primary; teal for positive/assistant actions; ghost for secondary. |
| **Show the real thing** | Budget, timeline, skills, and status are always visible; no fake testimonials or invented counts. |
| **Progressive disclosure** | Filters collapse on mobile; advanced proposal management appears only for the owner. |
| **Human review** | AI drafts land in editable fields with an explicit “Review before saving” note. |
| **Quiet confidence** | Thin borders, generous spacing, subtle shadows, no loud gradients. |

## 4. Visual identity

The recovered stylesheet defined a distinctive “editorial paper” marketplace. The rebuild preserves:

- deep navy (`#0F1E33`) as the anchor
- warm paper (`#FAF8F4`) instead of pure white for page surfaces
- teal (`#149E82`) as the optimistic accent
- Sora display type + Inter UI type
- pill buttons (`border-radius: 9999px`)
- 16 px card radius with 1 px warm borders and soft navy-tinted shadows
- mobile bottom navigation with safe-area padding

**Brand mark:** the supplied Handshake identity — two figures shaking hands inside a rounded navy tile, with a white-to-green figure pair. The wordmark is “Handshake” in a bold geometric sans with a green dot, and the supplied tagline is “Post Work. Find Work. Shake On It.”

The original image is stored at `client/public/brand/handshake-logo.jpg`. Transparent crops live beside it:

| Asset | Use |
| --- | --- |
| `handshake-mark.png` | Square mark; source for the favicon and touch icon |
| `handshake-wordmark.png` | Wordmark only |
| `handshake-lockup.png` | Header, footer, auth panel, and other light surfaces |
| `handshake-lockup-tagline.png` | Original tagline lockup, retained as a brand reference |

On paper surfaces the lockup sits directly on the background. On navy surfaces it sits on a `paper-50` plate so the navy wordmark keeps its contrast. The tagline is rendered as live text in the footer, landing hero, page title, and documentation rather than as an image, so it stays selectable and accessible.

**Voice:** direct, warm, specific. Avoid “revolutionize”, “unleash”, “supercharge”. Use “Post work. Find work. Shake on it.”, “Write a clear brief”, “Send a proposal”.

## 5. Color system

| Token | Hex | Usage |
| --- | --- | --- |
| `navy-900` | `#0F1E33` | Primary buttons, headings, dark panels |
| `navy-800` | `#152A45` | Hover, dark-panel surfaces |
| `navy-700` | `#1E3A5C` | Focus rings on dark, decorative |
| `paper-50` | `#FAF8F4` | Page background |
| `paper-100` | `#F3EFE6` | Muted sections, table headers, dividers |
| `paper-200` | `#E8E1D2` | Borders, inputs, card outlines |
| `ink-900` | `#16202E` | Primary text |
| `ink-700` | `#3A4453` | Body text |
| `ink-600` | `#4F5A6A` | Secondary text (accessibility-adjusted addition) |
| `ink-500` | `#6B7585` | Meta text, placeholders |
| `teal-400` | `#2BBFA0` | Accent on navy, chart highlights |
| `teal-500` | `#149E82` | Brand accent, icons, borders |
| `teal-600` | `#0E8069` | Accessible CTA background, text links |
| `teal-700` | `#0B6955` | Hover/active, strong text |
| `amber-500` | `#CC9126` | Pending/warning accent |
| `amber-700` | `#8A5A0B` | Warning text for contrast |
| `rose-500` | `#D14E59` | Error accent |
| `rose-600` | `#B83C47` | Error text, destructive actions |

**Contrast decisions**
- White text on `teal-600` (not `teal-500`) for buttons to reach AA for normal text.
- `ink-600` introduced for secondary copy on paper where `ink-500` is borderline.
- Status is never conveyed by color alone; every badge includes text.

## 6. Typography

| Role | Family | Size / line-height | Weight |
| --- | --- | --- | --- |
| Display XL (landing) | Sora | 44/48 → 64/64 responsive | 600 |
| H1 page | Sora | 32/38 | 600 |
| H2 section | Sora | 24/32 | 600 |
| H3 card | Sora | 18/26 | 600 |
| Body | Inter | 16/26 | 400 |
| UI / button | Inter | 14/20 | 500–600 |
| Meta | Inter | 12/18 | 500 |
| Mono (amounts/tabular) | system mono | 14 | 500 |

Rules:
- Headings use tight tracking (`-0.02em` display, `-0.01em` page).
- Body copy max width 65–72 characters.
- Amounts use tabular numerals (`font-variant-numeric: tabular-nums`).
- No more than two weights per block.

Fonts are bundled locally with `@fontsource` packages so the app does not depend on Google Fonts at runtime.

## 7. Spacing system

Base unit: **4 px** (Tailwind `--spacing: 0.25rem`).

| Token | Rem | Common use |
| --- | --- | --- |
| 1 | 0.25rem | Icon gaps |
| 2 | 0.5rem | Inline chips, badge gaps |
| 3 | 0.75rem | Input inner spacing |
| 4 | 1rem | Card padding (compact) |
| 5 | 1.25rem | Button horizontal |
| 6 | 1.5rem | Card padding, form gaps |
| 8 | 2rem | Section gaps |
| 12 | 3rem | Major section spacing |
| 16 | 4rem | Landing section rhythm |

Page container: `max-width: 72rem` (1152 px), horizontal padding 20 px mobile / 32 px tablet / 24 px desktop within the centered container. Vertical section rhythm 64–96 px desktop, 40–56 px mobile.

## 8. Layout system

- **12-column conceptual grid**, implemented with CSS grid utilities.
- **Desktop:** sticky 64 px header; two-column split for detail pages (`2fr content / 1fr sticky sidebar`); 3-column project grid.
- **Tablet:** 2-column project grid; sidebar stacks below content.
- **Mobile:** single column; horizontal filter chips; fixed 64 px bottom nav; content padding bottom 96 px + safe area.
- **Auth:** split panel — navy editorial panel on the left (40–45%), form card on the right; single column on mobile.
- **Dashboards:** 4-up stat cards desktop, 2-up tablet, 2-up mobile compact; recent activity in cards; no dense data tables on mobile — use stacked rows.
- **Admin:** responsive tables become cards below 768 px, or use horizontal scroll with a clear affordance.

## 9. Navigation design

### Desktop header
Left: brand mark + wordmark. Center-left: Browse projects, Assistant, role dashboard. Right: notification bell (unread dot + count), account menu (avatar, name, role), primary CTA for guests (`Log in`, `Join Handshake`).
Sticky, 1 px paper border, semi-opaque paper background with 12 px backdrop blur. Active link has a subtle paper-100 pill and navy text.

### Mobile navigation
Fixed bottom bar with 4 items: Home, Projects, Assistant, Dashboard (Log in for guests). Each has icon + 10 px label; min 44×44 px target. The active item gets a soft teal pill behind its icon. `padding-bottom: env(safe-area-inset-bottom)`.

### In-page navigation
Tabs for Settings (Profile / Security) and Admin (Overview / Users / Projects). Use `aria-current="page"` or `aria-selected`. Back links on detail pages.

### Route guards
- Guests hitting protected routes: redirect to `/login?next=<path>`.
- Wrong role: redirect to own dashboard with a toast, never a dead end.

## 10. Component design

| Component | Specification |
| --- | --- |
| **Button primary** | Navy bg, white text, pill, 14 px semibold, px-5 py-2.5, hover navy-800, focus ring teal-400/40, disabled 50% + no pointer |
| **Button teal** | Teal-600 bg, white text; used for positive/assistant primary actions |
| **Button ghost** | White bg, paper-200 border, ink-700 text, hover navy border |
| **Button danger** | Rose-600 text/border, hover rose-600 bg + white text for destructive confirmation |
| **Card** | White, paper-200 border, radius 16 px, `shadow-card`; hoverable cards lift to `shadow-cardHover` with 150 ms transition |
| **Chip/tag** | Paper-100 bg, ink-700 text, 12 px medium, pill; skill chips can be selectable with teal border/bg |
| **Badge** | 12 px semibold, pill, 10% tinted bg: teal open, navy in progress, amber pending, rose cancelled, muted completed? (completed uses teal-100) |
| **Avatar** | Circular, initials on navy/teal pastel; 24/32/40/48 sizes; image `object-cover`, fallback on error |
| **Input** | White, paper-200 border, radius 12 px, px-3.5 py-2.5, 14 px text; focus border teal-500 + 3 px teal/20 ring; error rose-500 border + message |
| **Textarea** | Same as input, min 120 px, resizable vertical, 8000 char counter when near limit |
| **Select** | Native select styled consistently for accessibility/mobile |
| **Dialog** | Centered card, paper overlay 40%, max-w-lg, focus trap, Esc closes, aria-modal + labelled title; mobile bottom sheet variant |
| **Toast** | Bottom-right desktop, above nav mobile; success teal icon, error rose, 4 s auto-dismiss with manual close |
| **Stat card** | Paper-50 or white, small uppercase label, 32 px Sora number, icon in tinted circle |
| **Empty state** | Icon in paper-100 circle, short headline, guidance, one CTA |
| **Skeleton** | Paper-100 pulse blocks matching final card geometry; no spinner-only full pages |
| **Table** | Paper header, divide paper-100, 14 px, right-aligned numeric columns, hover row paper-50 |
| **Pagination** | Previous/Next + “Page X of Y”; disabled states; preserve filters |
| **Assistant bubble** | User: navy-900 bg/white text, bottom-right radius 16/16/4/16. Assistant: white/paper border, bottom-left radius. Max width 80%. Metadata 11 px ink-500. |
| **Assistant composer** | Rounded 16 px, textarea auto-grow 1–5 rows, send button teal; Enter sends, Shift+Enter newline; hint text |

## 11. Form design

- Labels above inputs, always visible (no placeholder-only labels).
- Required fields marked with a small “Required” text or asterisk plus `aria-required`.
- Two-column layouts only for short paired fields (budget min/max, first/last style); all fields stack on mobile.
- Inline error text directly below the field, rose-600, with icon; `aria-describedby` wired.
- Submit button full-width on mobile; form-level error summary appears at top after failed submission and receives focus.
- Autosave is not used for profiles; the AI draft helper explicitly says “Review before saving”.
- Money inputs: numeric, `$` prefix, formatted hint under field; API stores cents.
- Date input: minimum today for project deadlines; optional with clear label.
- Password: show/hide toggle accessible button; policy hint; no strength meter theatrics.
- Skill picker: searchable chips grouped by category, selected chips removable with keyboard.
- Destructive confirmations use explicit verbs (“Cancel project”, not “OK”).
- Proposal accept uses a dialog summarizing the freelancer, bid, and timeline.

## 12. Dashboard design

### Client
- Greeting + `Post a project` primary CTA.
- Four stat cards: Open projects, In progress, Completed, Proposals received.
- “Your projects” list rows: title, status, budget, proposals count, updated date; actions View/Edit.
- Empty state: “Your next great hire starts with a clear brief” + create CTA.
- Profile completion nudge if company/name missing.

### Freelancer
- Greeting + `Find work` primary CTA.
- Four stats: Pending proposals, Accepted, Active projects, Open marketplace.
- Profile completeness meter (segmented or progress bar) with missing items and Settings link.
- Recommended projects based on skills.
- “Your proposals” mini-table with status badges and links.

### Admin
- Four stats: Users, Freelancers, Open projects, Proposals.
- Tabs for Users and Projects, search inputs, suspend/reactivate controls with confirmation.
- Suspended rows visually muted and labelled.

No charts in MVP; numbers and statuses are enough. Avoid decorative dashboards that obscure action.

## 13. Responsive design

| Breakpoint | Width | Behavior |
| --- | --- | --- |
| Base | < 640 px | Single column, bottom nav visible, condensed header, filters in collapsible panel, full-width buttons |
| `sm` | ≥ 640 px | Two-column stat/grid where useful, buttons auto-width |
| `md` | ≥ 768 px | Hide bottom nav, desktop header appears, two-column project grid |
| `lg` | ≥ 1024 px | Three-column project grid, sticky detail sidebar, auth split panel |
| `xl` | ≥ 1280 px | Wider landing hero, max 1152 px content stays centered |

Rules:
- No horizontal scrolling except intentional filter chip rows and admin tables.
- Text never below 12 px; body 16 px on mobile.
- Touch targets ≥ 44×44 px.
- Assistant composer stays above the on-screen keyboard; chat container uses `100dvh` minus header/composer, not `100vh`.
- Test viewports: 360×800, 390×844, 768×1024, 1440×900.

## 14. Accessibility requirements

Target **WCAG 2.1 AA**.

- Semantic landmarks: `header`, `nav`, `main`, `footer`; one `h1` per page; logical heading order.
- Skip-to-content link as the first focusable element.
- Visible focus: 2 px teal ring with sufficient offset on light and dark surfaces.
- Form labels, fieldset/legend for grouped choices, `aria-invalid`, `aria-describedby`, error text.
- Dialog: focus trap, initial focus on title or first field, Esc to close, return focus to trigger.
- Mobile nav uses `aria-current="page"` and accessible names.
- Live regions for toasts (`role="status"` for success, `role="alert"` for errors).
- Loading states use `aria-busy` and polished text; avoid infinite spinner as the only status.
- Icon-only buttons require `aria-label` and tooltip on hover where helpful.
- Images have alt text; decorative marks `aria-hidden`.
- Color is never the sole carrier of meaning.
- Respect `prefers-reduced-motion`: disable card lift/rotate/transition beyond color changes.
- Keyboard: all actions reachable; focus order follows visual order; no keyboard traps.
- Screen-reader consideration for chat: message list `role="log"` + `aria-live="polite"`; each message labelled “You” or “Handshake Assistant”.

## 15. Interaction states

| Element | Default | Hover | Focus | Active | Disabled |
| --- | --- | --- | --- | --- | --- |
| Primary button | navy | navy-800 | teal ring | scale 0.99 | 50% opacity |
| Teal button | teal-600 | teal-700 | teal ring | scale 0.99 | 50% opacity |
| Ghost button | white/border | stronger border | teal ring | paper-100 bg | 50% |
| Card link | card | shadow-cardHover + border-navy/20 | ring | — | — |
| Input | paper border | navy/30 border | teal border + ring | — | paper-100 bg |
| Nav link | ink-600 | navy | ring | paper-100 pill | — |
| Chip selectable | paper-100 | border-teal | ring | teal-50 bg + teal border | 50% |
| Destructive | rose text | rose-600 bg/white | rose ring | scale | 50% |

Transitions: 150 ms ease for color/border/shadow; 200 ms for dialogs; no bouncy animation.

## 16. Loading states

- **Initial auth gate:** centered brand mark + subtle spinner and “Loading your workspace…”.
- **Page data:** skeleton cards with correct dimensions (title bar, two text lines, chip row, footer), not a blank page.
- **Buttons:** spinner replaces icon, label changes (“Sending proposal…”), button disabled; no layout shift.
- **Filters:** retain previous results while fetching; show a small top progress bar or dim list to avoid flicker.
- **Assistant:** three-dot typing indicator in an assistant bubble + “Handshake is checking the marketplace…”. Composer disabled.
- **Infinite/empty transitions:** never show “No results” until the request resolves.
- **Global:** no full-screen spinner for background refetches.

## 17. Empty states

| Context | Headline | Supporting copy | Action |
| --- | --- | --- | --- |
| Project search | “No projects match those filters” | Suggest removing a skill or widening budget | Clear filters |
| Client projects | “Your first brief starts here” | “Post a project and start receiving proposals.” | Post a project |
| Proposals (freelancer) | “No proposals yet” | “Find a project that fits your skills.” | Browse projects |
| Project proposals (client) | “No proposals yet” | “Share your project or check back soon.” | Copy link / Edit project |
| Notifications | “You’re all caught up” | Activity will appear here. | Browse projects |
| Conversations | “Ask about the marketplace” | Try finding work or drafting a brief. | Suggested prompts |
| Skills search | “No skills found” | Try a different term. | Clear search |
| Admin users | “No users match” | Adjust the search. | Clear search |

Empty states are never used to mask errors; errors get their own state with Retry.

## 18. Error states

- **Field errors:** rose text below input, icon, red border, focus first invalid field.
- **Form summary:** top alert for multiple/global errors; `role="alert"`.
- **Page-level:** card with icon, short plain-language message, request ID in small mono text for support, Retry button.
- **Session expired:** toast “Your session expired. Please log in again.”; redirect preserves intended path.
- **Forbidden:** explain the role requirement and link to the correct dashboard.
- **Not found:** friendly headline, back to projects.
- **Rate limited:** clear cooldown language; no countdown theatrics.
- **AI failure:** “The assistant couldn’t complete that request. It fell back to local mode.” Show the reply if available.
- Error copy example: “We couldn’t load this project. Check your connection and try again.” Avoid “Something went wrong” alone.

## 19. AI chatbot interface

### Full page (`/assistant`)
- Three-region desktop layout: conversation sidebar (280 px), chat main, optional context/help rail (not required in MVP).
- Sidebar: `New conversation` teal-ghost button, list of recent chats (title + relative time), active state; delete icon appears on hover/focus with confirmation.
- Chat header: “Handshake Assistant”, subtitle “Marketplace help, grounded in live projects”, mode badge (`Live AI` teal or `Local mode` amber), new-chat button on mobile.
- Empty chat: brand mark, headline “What are you working on?”, four suggestion cards:
  - “Find projects for my skills”
  - “Draft my profile summary”
  - “Help me write a project brief”
  - “How do proposals work?”
- Messages: user navy bubbles; assistant paper/white bubbles; plain text wraps; project results formatted as a compact list with title, budget, skills, and a View project link; never render raw HTML.
- Composer sticky at bottom, char limit 4,000 with counter near limit, Send button with icon, hint “Enter to send · Shift+Enter for a new line”.
- Disclaimer under composer: “Handshake can make mistakes. Always review drafts before saving or submitting.”
- Draft actions: generated covers/profile text includes “Insert into form” and “Copy”; user can edit in place.
- No auto-scroll hijack if the user has scrolled up; show “New message” jump button.

### Floating widget (desktop and large tablet)
- Teal circular button, 56 px, bottom-right, assistant icon; `aria-label="Open Handshake Assistant"`.
- Opens a 380×560 panel with header, compact message list, suggestions, composer. Esc closes; focus returns to trigger.
- Hidden while the full assistant page is open; on small screens replaced by the bottom-nav Assistant tab.

### Tone and content
- Concise, specific, no fabricated opportunities.
- When presenting projects: “I found 2 open projects matching ‘React’ under $3,000. Here’s what’s live:” followed by real records.
- When nothing matches: say so and offer to broaden filters.
- Drafts begin with a short note: “Draft — review and edit before saving.”

## 20. Mobile experience

- **Landing:** headline 36–40 px, full-width CTAs stacked, hero visual simplified to one project card + assistant chip; sections 40 px apart.
- **Projects:** search visible first, filter button opens a bottom sheet; selected filter count badge; cards full-width; load-more/pagination at bottom above nav.
- **Project detail:** content then a sticky bottom action bar for Apply (freelancer) or Manage (owner), respecting safe area. Proposal form opens a full-screen sheet.
- **Auth:** single column, brand mark at top, form card with no decorative left panel; inputs 16 px to avoid iOS zoom.
- **Dashboard:** 2×2 stat cards, stacked lists, floating create button if appropriate.
- **Assistant:** full-height chat, no floating widget; conversation list in a slide-over sheet; composer fixed above bottom nav only on the assistant page (assistant page hides global bottom nav to maximize space, with a back button).
- **Settings:** tabs become a segmented control; save button sticky above bottom nav; long forms break into “Public profile”, “Work details”, “Skills”.
- **Notifications:** full page list; dropdown becomes a sheet.
- **Performance:** avoid heavy hero images; use CSS typography and lightweight SVG. Tap targets 44 px; no hover-only actions.

---

## Component inventory to implement

`Button`, `IconButton`, `Input`, `Textarea`, `Select`, `FormField`, `Checkbox`, `Badge`, `Chip`, `Avatar`, `Card`, `StatCard`, `Dialog`, `Toast`, `Spinner`, `Skeleton`, `EmptyState`, `ErrorState`, `Pagination`, `Tabs`, `Progress`, `PageHeader`, `SectionHeading`, `ProjectCard`, `ProjectFilters`, `StatusBadge`, `ProposalCard`, `SkillPicker`, `ProfileHeader`, `NotificationMenu`, `AssistantChat`, `AssistantWidget`, `Footer`, `Header`, `MobileNav`, `RequireAuth`.
