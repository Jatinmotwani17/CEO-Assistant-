# Aravali CEO Assistant — Frontend

A working desk for the MD & CEO of **Aravali Forge & Precision Ltd.**, a fictional Indian forging and auto-components company. It brings priority mail, calendar briefings, commitments, SOP guidance, competitor samples and evidence search into one responsive workspace, backed by a FastAPI + PostgreSQL API.

> **Status: visual revamp Steps 1–3 complete (Dashboard, Calendar, Tasks) and backend connected.**
> Dashboard (`/`) has the company-wide operating view; Calendar (`/calendar`) has Month/Week/Day views with an event side panel, written/quick summaries and source-linked client history; Tasks (`/tasks`) has a drag-and-drop board, workload chart, due-date view and a task detail drawer. Competitors remains on the previous screen until its revamp step. Global search (`Ctrl/Cmd+K`), source-chip links, evidence drawers and SOP viewer remain wired across the app. Login (`/login`) uses the single CEO account served by the backend.

Everything is synthetic sample data. Approvals, reply edits, task creation and status changes are saved to the local demo PostgreSQL database through the backend; nothing is sent, approved for real, or saved to any external service. `python -m app.cli reset` restores the demo state.

## Setup

Requirements: **Node.js 22+**, npm, **Python 3.12+** (tested on 3.14), Docker Desktop. The backend (FastAPI, PostgreSQL with pgvector, Alembic) and its Windows setup steps are documented in [`../backend/README.md`](../backend/README.md).

Start the backend first (from `backend/`): copy `.env.example` to `.env`, run `docker compose up -d`, create `.venv` and install `requirements-dev.txt`, run `alembic upgrade head`, `python -m app.cli import-data`, `python -m app.cli seed-user`, then `uvicorn app.main:app --port 8000`.

Then run the frontend:

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000` and sign in at `/login` with `CEO_EMAIL` / `CEO_PASSWORD` from `backend/.env`.

Production preview (Next rewrites `/api/v1/*` to `BACKEND_URL`, default `http://127.0.0.1:8000`; set `BACKEND_URL` **before** `npm run build` if the API runs elsewhere):

```powershell
npm run build
npx next start -p 4311
```

If port 3000 is already used in development, run `npx next dev --port 4310` and open `http://localhost:4310`.

| Script | Purpose |
| --- | --- |
| `npm run dev` | Start the local development server |
| `npm run build` | Create the production build |
| `npm run start` | Serve the production build |
| `npm run lint` | Run ESLint (Next.js core-web-vitals) |
| `npm run check:data` | Validate curated data: exclusions, private terms, references, tasks, SOPs, initiatives and sample labels |
| `npm run check:dashboard` | Assert-based check of Dashboard derived metrics, open-task counts and Sample labels |
| `npm run check:calendar` | Assert-based check of month grid, overlap layout, strict client history and 30 Nov cutoff |
| `npm run check:tasks` | Assert-based check of board columns, open-task workload, due-date buckets, filters and TK101 counts |

## Stack

- **Next.js 16.5.3** App Router + **React 19.3.1**
- **JavaScript only** (`.js` / `.jsx`) — no TypeScript files
- **Tailwind CSS 4.3.3** with CSS-first design tokens in `src/app/globals.css`
- **lucide-react 1.96.0** (Lucide line icons, one size and stroke)
- **recharts 3.11.3** for Dashboard charts; no other chart, state or component library
- **IBM Plex Sans** + **IBM Plex Mono** via `next/font/google`
- **Backend:** Python, FastAPI, Pydantic, SQLAlchemy 2, Alembic, PostgreSQL 17 + `pgvector` (extension enabled, no embeddings), Argon2 password hashing, HTTP-only session cookie + CSRF token

## Design direction

Forge-planning office: graphite steel, warm drawing paper, hairlines and one furnace-ember accent. The sidebar is a plain wordmark on graphite; page shading stays quiet. The selected record header carries the graphite shift docket (paper for the competitor profile), while the Dashboard takes its chart colours from the same CSS tokens. A short ember datum tick on a hairline is the signature detail. Metadata and source IDs use mono; counts are quiet figures; status labels pair a tone dot with text instead of filled pills. No gradients, glows, sparkles, icon tiles or imagery.

## Demo date and conventions

- **Demo "today" is fixed at `2026-11-30` (IST)**. The runtime source is `DEMO_TODAY` in `backend/.env`; `/api/v1/bootstrap` returns it as `meta.demo_today`, and the frontend applies it through `configureRuntime()` in `src/lib/constants.js`. The matching fallback constant there exists only so Node self-check scripts can run without a server. No component reads the system clock (`Date.now()` / bare `new Date()` for current time).
- All date comparisons (Due today, Overdue, week view, deadlines) use `DEMO_TODAY` and IST helpers in `src/lib/dates.js`.
- Money uses INR lakh/crore and Indian digit grouping.
- Every AI block is labelled **Sample AI briefing / Sample AI analysis / Sample AI summary / Sample AI suggested reply**, and claims carry source chips or a visible **Sample** chip.
- Competitor content is fictional **Sample** data only. Facts say **"From sample source"**; AI analysis is separated and labelled **Sample AI analysis**; source links open local pages under `public/competitor-sources/`.

## Routes

| Route | Screen | Key capabilities |
| --- | --- | --- |
| `/login` | Sign in | Single CEO account login form; Argon2-verified password from `backend/.env`; HTTP-only session cookie; shows session-expired message when redirected after expiry; no business data rendered without login |
| `/` | Dashboard | Company KPIs (Q2 FY27 revenue, EBITDA, H1 revenue); Needs you today strip above KPIs; Production plan vs actual with visible Plan/Actual bars and legend, line health, daily OEE/downtime/rejection trend with plant filter; receivables ageing with 27 Nov Vajra payment note, steel price trend with December offers, schedule vs dispatched; maintenance donut and die-life bars (25 Nov snapshot, withdrawn die status; mobile top 3 + Show all); projects with Sample ERP progress (mobile collapsed cards); recent achievements |
| `/mail` | Mail | All/Inbox/Sent, priority/label filters, sort, URL state; thread detail with emails, Sample AI summary, business impact, action required, related SOP, editable suggested reply saved to the API, approve-in-demo persisted across refresh, create task persisted with confirmation, Related rail; linked task buttons open `/tasks?task=…` |
| `/calendar` | Calendar & Meetings | Month (default), Week and Day views with `?view=&date=&event=` URL state; keyboard event side panel with details, written Sample briefing or in-code “Quick summary (from records)”, collapsed Linked sources, and client history timeline (open tasks, commitments, mails, past meetings up to 30 Nov) with strict single-client attribution; internal events use linked records only and show “No external client linked” / “No records linked” where applicable; Sample `C036` is labelled wherever shown |
| `/tasks` | Tasks & Commitments | Board (Not started, In progress, Blocked, Done) with native drag-and-drop and per-card status menus for keyboard/touch; Done always asks for confirmation and no task auto-completes; workload chart by owner (open tasks only) with click-to-filter owner; Due-date view (Overdue, Today, This week, Later, No date); My tasks / Team commitments tabs, priority and owner filters, and `?view=&tab=&priority=&owner=&task=` URL state; task side drawer with details, sources, SOP warnings and Related links; `TK002`/`TK005` Done clears pending decision and reopening restores it; mail-created `TK101+` tasks appear on the board; old `/tasks?task=…` links open the drawer |
| `/competitors` | Competitors | Three sample profile cards, profile detail, updates newest first, `?competitor=&update=`; source-backed facts vs Sample AI analysis; local sample source links |
| Search dialog | Global search | `Ctrl/Cmd+K` or top-bar button; groups Mail, Calendar, Tasks, Competitors, Chats & SMS, SOPs; 6-per-group cap with total and Show more; arrow/Enter/Esc; CEO-only badges; searches API-hydrated data |
| Sign out | Sidebar (desktop and mobile nav drawer) | Calls `POST /api/v1/auth/logout` with CSRF, clears the session cookie and redirects to `/login`; protected routes redirect back to login afterwards |
| Evidence drawer | Global overlay | Business-only chats and SMS, SOP viewer, plant/risk/deadline records; opened from source chips and search results |

## Structure

```text
frontend/
├── public/competitor-sources/       cu01.html–cu05.html local Sample source pages
├── scripts/check-data.mjs           Curated-data guard (`npm run check:data`)
├── scripts/check-dashboard.mjs      Dashboard derived-metrics self-check (`npm run check:dashboard`)
├── scripts/check-calendar.mjs       Calendar grid, overlap and client-history self-check (`npm run check:calendar`)
├── scripts/check-tasks.mjs          Task board, workload and due-date self-check (`npm run check:tasks`)
├── src/
│   ├── app/
│   │   ├── layout.js                IBM Plex Sans/Mono fonts, ToastProvider, WorkspaceProvider
│   │   ├── globals.css              Design tokens, focus-visible, reduced motion
│   │   ├── icon.svg                 App icon
│   │   ├── page.js                  Dashboard route
│   │   ├── login/page.js            Login route
│   │   ├── mail/page.js             Mail route (Suspense)
│   │   ├── calendar/page.js         Calendar route
│   │   ├── tasks/page.js            Tasks route
│   │   ├── competitors/page.js      Competitors route
│   │   ├── loading.jsx, error.jsx   Route loading skeleton / error boundary
│   ├── components/ui/               Shared UI library (AppShell, Sidebar, TopBar,
│   │                                PageHeader, SectionCard, StatCard, DataList,
│   │                                DetailPanel, RelatedPanel, SourceChip, CitedText,
│   │                                AiBlock, WarningNote, CeoOnlyBadge, EvidenceDrawer,
│   │                                Dialog, badges, controls, Toast, Loading/Empty/Error)
│   ├── features/
│   │   ├── workspace/WorkspaceProvider.jsx  API hydration/auth gate, saved-action calls, derived decisions, evidence overlay
│   │   ├── auth/LoginScreen.jsx                 Single-account sign-in form
│   │   ├── dashboard/Dashboard.jsx             Company-wide visual Dashboard
│   │   ├── dashboard/DashboardCharts.jsx        Recharts wrappers using CSS token colours
│   │   ├── dashboard/dashboardMetrics.js        Pure derived metrics and needs-you model
│   │   ├── mail/MailScreen.jsx
│   │   ├── calendar/CalendarScreen.jsx            Month/Week/Day state, URL and event Dialog
│   │   ├── calendar/CalendarViews.jsx             Month grid + time-grid week/day views
│   │   ├── calendar/EventPanel.jsx                Event details, short briefing, client timeline
│   │   ├── calendar/calendarHistory.js            Strict client attribution + 30 Nov cutoff history
│   │   ├── calendar/calendarUtils.js              Month grid, overlap layout, status/tone helpers
│   │   ├── tasks/TasksScreen.jsx                 Board, due-date view, workload, task drawer
│   │   ├── tasks/tasksUtils.js                    Pure board/due/workload/filter computations
│   │   ├── auth/LoginScreen.jsx                    Sign-in form (single CEO account)
│   │   ├── workspace/WorkspaceProvider.jsx          Bootstrap/auth gate, API mutations, derived decisions
│   │   ├── competitors/CompetitorsScreen.jsx
│   │   └── search/SearchDialog.jsx
│   ├── services/
│   │   ├── index.js                 Re-exports the read/action API (`@/services`)
│   │   ├── api.js                   Same-origin fetch, error shaping, CSRF header, 401 handler hook
│   │   └── workspace.js             Hydrates `/api/v1/bootstrap`; same selector names; mutation calls `/api/v1`
│   ├── lib/                         constants (runtime demo date), dates, format, sources, sourceTargets, visibility, cn
│   └── data/                        24 curated JSON files: backend import seed only; no browser imports
├── README.md
└── DEMO_SCRIPT.md                   5-minute browser demo script
```

## Curated data and sample rules

The 24 JSON files under `src/data/` are the backend import seed only (`backend/app/cli.py import-data`). Browser code no longer imports them; production `.next` assets contain no curated business records. Screens read through `@/services`, which hydrates from `GET /api/v1/bootstrap` and calls API mutations.

| Area | Files | Records |
| --- | --- | --- |
| Company/contacts | `company.json`, `contacts.json` | 1 profile, 28 business contacts |
| Mail | `emails.json`, `mailThreads.json` | 37 emails, 13 business threads |
| Meetings/chats/SMS/calls | `meetings.json`, `chats.json`, `sms.json`, `calls.json` | 6 recordings / 161 segments, 7 chats / 157 messages, 15 SMS, 23 calls |
| Calendar/briefings | `calendar.json`, `briefings.json` | 30 events (includes Sample event C036), 5 curated briefings (includes Sample briefing BG005 for C036) |
| Initiatives/clients | `initiatives.json`, `clients.json` | 4 projects/ERP cards (1 Sample progress bar), 3 achievements, 7 client alias records |
| Tasks/risks/deadlines | `tasks.json`, `risks.json`, `deadlines.json` | 16 tasks (incl. TK014; 2 Done), 7 risks, 5 deadlines |
| SOPs | `sops.json` | 6 sample SOPs (approved/draft/outdated) |
| Competitors | `competitors.json`, `competitorUpdates.json` | 3 fictional profiles, 5 updates (all Sample) |
| Plant tables | 6 `plant*.json` files | 184 converted CSV rows |

**Rules**

1. **Curation is the first guard.** Family/private, wage, medical, injured-worker identity and union-note content are never copied into `src/data`. Business WhatsApp messages and SMS are retained and searchable.
2. **CEO-only facts.** Sanitised safety facts `E020`/`E031`, `C034` (4 Dec union meeting) and related CEO-only items are marked `access: "ceo-only"` and rendered with `CeoOnlyBadge`. `TK002` (MPCB) has no `C034` link.
3. **SOPs.** Every SOP is labelled **"Sample SOP, not company policy"**. Only approved SOPs count as guidance; draft/outdated/missing SOPs show warnings and never count as guidance.
4. **Tasks.** Seed Done only with proof: `TK012` (`E035`), `TK009` (`WA:dm_rohit`). Task due dates require a source or show **"No date set"**; `TK008`/`TK007` note dates derived from source wording. All board columns, due-date buckets, tab counts and workload bars are computed from the current task list; the workload chart counts open tasks only.
5. **Decisions.** Approving a Hartmann reply clears that pending decision in demo only (saved to the backend database). MPCB (`TK002`) and steel (`TK005`) clear only when their tasks are marked Done (drag to Done or status menu, then confirm); reopening restores them. No task auto-completes. Mail-created tasks start Not started, persist in the demo database and appear on the board (`TK101+`). Every saved change writes an append-only audit record (actor, action, old value, new value, timestamp).
6. **Competitors.** All fictional Sample data; no external or invented URLs. Local pages under `public/competitor-sources/cuNN.html` open in a new tab.
7. **Visibility guard.** `src/lib/visibility.js` is a second guard only; `getSourceById` re-checks visibility.
8. **Sample labels.** Any invented visual/value is marked Sample: the ERP progress bar (`initiatives.json`), Sample client meeting `C036` on 30 Nov 13:00 in `calendar.json` (Sample badges wherever shown) and fictional competitor data. Real plant/company/client figures come from curated data only.

### `npm run check:data`

It reads only `src/data/*.json` and local sample pages, and fails on excluded IDs, private terms, unknown/broken source and related references, invalid access, CEO-only mismatches, missing task proof, invalid task/deadline/thread/briefing/SOP links, event↔meeting link mismatches (each meeting transcript belongs to one mapped calendar event only), SOP label/status errors, competitor Sample labels and local page issues.

## Search, links and evidence

- `WorkspaceProvider` supplies `SourceLinkProvider` with `resolveSourceTarget` (`src/lib/sourceTargets.js`): emails open Mail deep links (`?thread=&email=`), meetings map to calendar events, calendar events open `?event=`, tasks open `?task=` (including old `/tasks?task=…` links, which open the task drawer), competitors open `?competitor=&update=`, chats/SMS/SOPs/plant/risk/deadline records open the global EvidenceDrawer.
- Global search groups results under **Mail, Calendar, Tasks, Competitors, Chats & SMS, SOPs**. Each group shows its total; groups over 6 show **"Show more (N more)"**.
- Keyboard: `Ctrl/Cmd+K` or top-bar search opens the dialog; `↑`/`↓` move the active result, `Enter` opens it, `Esc` closes and focus returns to the opener.
- CEO-only search results and cards carry **CEO only**; competitor results carry **Sample**.

## Accessibility and responsive behavior

- Single `<h1>` per screen via `PageHeader`; landmarks/nav labels; focus-visible outline globally; dialog focus trap via native `<dialog>`; reduced-motion CSS + `motion-reduce` utilities.
- Primary controls below the desktop breakpoint (buttons, segmented controls, selects, icon buttons, search input, nav links) are 44 px touch targets; dense inline source chips remain compact by design.
- 390 px layouts: Mail list → detail with Back; Dashboard compact 3-column KPIs, die life collapsed to top 3 with “Show all 10 dies”, project cards collapsed with expand toggle, and charts painted inside the page width; Calendar Month default with Week/Day available and event drawer full-screen; Tasks board scrolls horizontally inside its own rounded box (never the page), controls stack, workload chart stays one/two column, due-date buckets stack, card status menus and task drawer are 44 px touch-friendly; Competitors stacked cards and stacked updates; Related opens as a right slide-over; 768 px and 1440 px adapt to sidebar/rail breakpoints (1024/1360).

## Backend integration

The API lives in `../backend/` (FastAPI + SQLAlchemy 2 + Alembic + PostgreSQL 17 with `pgvector` enabled). See [`../backend/README.md`](../backend/README.md) for setup, tables, endpoints and security details.

- `next.config.mjs` rewrites `/api/v1/*` to the FastAPI server (`BACKEND_URL`, default `http://127.0.0.1:8000`) so the session cookie is first-party/same-origin.
- `src/services/workspace.js` calls `GET /api/v1/bootstrap` once after login, then serves the same synchronous selector names (`getCompany`, `getEmails`, `getTasks`, `getSourceById`, …) from that cache. Writes call `PATCH/POST /api/v1` with `credentials: same-origin` and `X-CSRF-Token`.
- `WorkspaceProvider` owns auth state, hydrates after login, handles 401/expired sessions by returning to `/login`, and applies API mutations: reply edit/approve, task create from Mail, and task status changes. The existing derived decision rules are kept in the UI and mirrored by backend checks.
- `LoginScreen` (`/login`) signs in the single seeded CEO account with email and password. Sidebar **Sign out** calls `POST /api/v1/auth/logout` and returns to `/login`.
- All 24 JSON files under `src/data/` are import seed data for the backend. They are not bundled into browser code; source lookup, evidence drawer, SOP viewer and search all use API-hydrated records.
- Saved changes (reply edit/approve, task create/status) survive browser refresh and backend restart because they are committed to PostgreSQL with an append-only audit trail. `python -m app.cli reset` restores the demo state.

## Final QA

- Backend: `pytest -q` passes (**12 passed**) against real PostgreSQL test database; covers idempotent double import and preserving user changes, broken-link failure, reset confirmation, unauthenticated rejection on every endpoint, wrong password, cookie/session/logout/CSRF, expired session, record parity with curated seed, reply/task rules and restart persistence, audit append-only trigger, `TK101` creation, and validation errors.
- Frontend: `npm run check:data` (0 errors, 405 curated IDs, 16 seed tasks, 5 briefings), `check:dashboard`, `check:calendar`, `check:tasks`, `npm run lint` and `npm run build` all pass.
- After API integration, browser run at **1440 and 390** verified: redirect to `/login` when logged out, wrong password rejected, successful login, all five screens (Dashboard, Mail, Calendar, Tasks, Competitors) loaded with no page overflow, Hartmann reply approved and persisted after refresh, `TK101` created from Mail and present on the My tasks board, `TK002` marked Done with confirmation and persisted after refresh, Dashboard pending decisions moved 3 → 2 (Hartmann) → 1 (MPCB), `TK102` created from Mail at 390 and marked Done + persisted after refresh, sidebar sign-out and mobile nav sign-out both ended the session and protected routes redirected to login. The only browser console entry is the expected network 401 from the unauthenticated bootstrap/auth challenge; there were no application exceptions.
- Chrome/CDP checks from Steps 1–3 are preserved for the pre-backend screens; screenshots are in `qa-screenshots/` including Step 1 Dashboard, Step 2 Calendar, Step 3 Tasks and backend-connected `backend-*` screenshots.
- Keyboard run, focus-visible outlines, labels, 44 px primary mobile targets, reduced-motion override, and loading/empty/error states verified. Inline source chips remain compact by design.
- `DEMO_SCRIPT.md` contains the 5-minute flow updated for login and database-backed saved actions.
- Known limitations: chat/SMS evidence is read-only; task/reply state lives in the local demo PostgreSQL database (use `python -m app.cli reset` to restore seed state); competitor source links are local static sample pages; no LLM/RAG/embeddings/sending/file upload.
