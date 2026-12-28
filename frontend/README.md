# Aravali CEO Assistant — Frontend

A frontend-only working desk for the MD & CEO of **Aravali Forge & Precision Ltd.**, a fictional Indian forging and auto-components company. It brings priority mail, calendar briefings, commitments, SOP guidance, competitor samples and evidence search into one responsive workspace.

> **Status: visual revamp Steps 1–3 complete (Dashboard, Calendar, Tasks).**
> Dashboard (`/`) has the company-wide operating view; Calendar (`/calendar`) has Month/Week/Day views with an event side panel, written/quick summaries and source-linked client history; Tasks (`/tasks`) has a drag-and-drop board, workload chart, due-date view and a task detail drawer. Competitors remains on the previous screen until its revamp step. Global search (`Ctrl/Cmd+K`), source-chip links, evidence drawers and SOP viewer remain wired across the app.

Everything is synthetic sample data. Nothing is sent, approved, scheduled or saved outside browser memory; refresh resets all in-memory changes.

## Setup

Requirements: **Node.js 22+** and npm.

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000`. If port 3000 is already used, run `npx next dev --port 4310` and open `http://localhost:4310`.

Production preview:

```bash
npm run build
npx next start --port 4311
```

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

## Design direction

Forge-planning office: graphite steel, warm drawing paper, hairlines and one furnace-ember accent. The sidebar is a plain wordmark on graphite; page shading stays quiet. The selected record header carries the graphite shift docket (paper for the competitor profile), while the Dashboard takes its chart colours from the same CSS tokens. A short ember datum tick on a hairline is the signature detail. Metadata and source IDs use mono; counts are quiet figures; status labels pair a tone dot with text instead of filled pills. No gradients, glows, sparkles, icon tiles or imagery.

## Demo date and conventions

- **Demo "today" is fixed at `DEMO_TODAY = "2026-11-30"` (IST)** in `src/lib/constants.js`. No component reads the system clock (`Date.now()` / bare `new Date()` for current time).
- All date comparisons (Due today, Overdue, week view, deadlines) use `DEMO_TODAY` and IST helpers in `src/lib/dates.js`.
- Money uses INR lakh/crore and Indian digit grouping.
- Every AI block is labelled **Sample AI briefing / Sample AI analysis / Sample AI summary / Sample AI suggested reply**, and claims carry source chips or a visible **Sample** chip.
- Competitor content is fictional **Sample** data only. Facts say **"From sample source"**; AI analysis is separated and labelled **Sample AI analysis**; source links open local pages under `public/competitor-sources/`.

## Routes

| Route | Screen | Key capabilities |
| --- | --- | --- |
| `/` | Dashboard | Company KPIs (Q2 FY27 revenue, EBITDA, H1 revenue); Needs you today strip; Production plan vs actual, line health, daily OEE/downtime/rejection trend with plant filter; receivables ageing with 27 Nov Vajra payment note, steel price trend with December offers, schedule vs dispatched; maintenance donut and die-life bars (25 Nov snapshot, withdrawn die status); projects with Sample ERP progress; recent achievements |
| `/mail` | Mail | All/Inbox/Sent, priority/label filters, sort, URL state; thread detail with emails, Sample AI summary, business impact, action required, related SOP, editable suggested reply, approve-in-demo, create task with confirmation, Related rail; linked task buttons open `/tasks?task=…` |
| `/calendar` | Calendar & Meetings | Month (default), Week and Day views with `?view=&date=&event=` URL state; keyboard event side panel with details, written Sample briefing or in-code “Quick summary (from records)”, collapsed Linked sources, and client history timeline (open tasks, commitments, mails, past meetings up to 30 Nov) with strict single-client attribution; internal events use linked records only and show “No external client linked” / “No records linked” where applicable; Sample `C036` is labelled wherever shown |
| `/tasks` | Tasks & Commitments | Board (Not started, In progress, Blocked, Done) with native drag-and-drop and per-card status menus for keyboard/touch; Done always asks for confirmation and no task auto-completes; workload chart by owner (open tasks only) with click-to-filter owner; Due-date view (Overdue, Today, This week, Later, No date); My tasks / Team commitments tabs, priority and owner filters, and `?view=&tab=&priority=&owner=&task=` URL state; task side drawer with details, sources, SOP warnings and Related links; `TK002`/`TK005` Done clears pending decision and reopening restores it; mail-created `TK101+` tasks appear on the board; old `/tasks?task=…` links open the drawer |
| `/competitors` | Competitors | Three sample profile cards, profile detail, updates newest first, `?competitor=&update=`; source-backed facts vs Sample AI analysis; local sample source links |
| Search dialog | Global search | `Ctrl/Cmd+K` or top-bar button; groups Mail, Calendar, Tasks, Competitors, Chats & SMS, SOPs; 6-per-group cap with total and Show more; arrow/Enter/Esc; CEO-only badges |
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
│   │   ├── workspace/WorkspaceProvider.jsx  Browser-memory reply/task state, source resolver, evidence overlay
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
│   │   ├── competitors/CompetitorsScreen.jsx
│   │   └── search/SearchDialog.jsx
│   ├── services/
│   │   ├── index.js                 Re-exports the read API (`@/services`)
│   │   └── workspace.js             Only module importing `src/data/*.json`; visibility-filtered, deep-frozen getters
│   ├── lib/                         constants, dates, format, sources, sourceTargets, visibility, cn
│   └── data/                        24 curated JSON files (only imported by services)
├── README.md
└── DEMO_SCRIPT.md                   5-minute browser demo script
```

## Curated data and sample rules

All 24 JSON files under `src/data/` are imported only by `src/services/workspace.js`; screens read data through `@/services` and the browser-memory WorkspaceProvider.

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
5. **Decisions.** Approving a Hartmann reply clears that pending decision in demo only. MPCB (`TK002`) and steel (`TK005`) clear only when their tasks are marked Done (drag to Done or status menu, then confirm); reopening restores them. No task auto-completes. Mail-created tasks start Not started in browser memory and appear on the board (`TK101+`).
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

## Where a backend plugs in

Replace the synchronous getters in `src/services/workspace.js` (exported via `src/services/index.js`) with API calls that keep the same record shapes. Screens and `WorkspaceProvider` depend only on those functions and never fetch directly. The write interactions that currently live in `WorkspaceProvider` reducer state — reply edit/approve, task create, task status change, evidence overlay — map to future endpoints:

| Demo action | Suggested backend call |
| --- | --- |
| Approve/edit reply | `PATCH /threads/:threadId/reply` |
| Create task from email | `POST /tasks` (source email ID, owner, due date, priority) |
| Change task status | `PATCH /tasks/:taskId/status` |
| Evidence/SOP viewer | `GET /sources/:sourceId` (chats, SMS, SOPs, plant records) |

Replace `WorkspaceProvider` reducer dispatches with API mutations and revalidation; keep the read API and source-ID conventions unchanged.

## Final QA

- `npm run check:data` passes (0 errors; 405 curated IDs, 16 seed tasks, 5 briefings); `npm run check:dashboard`, `npm run check:calendar` and `npm run check:tasks` pass; `npm run lint` and `npm run build` pass.
- Chrome/CDP browser checks cover 1440, 768 and 390 px for Steps 1–3 with 0 console errors and no page-level horizontal overflow.
- Step 3 Tasks browser run verifies: four-column board with computed counts; real mouse drag between columns; drop on Done asks confirmation and Cancel leaves the card in its original column; status menu opens Done confirmation and submits; keyboard card open (Enter), drawer Escape close and focus return; owner workload click filter and clear; priority filter; My/Team tabs and URL state; five due-date buckets (Overdue 2, Today 3, This week 2, Later 2, No date 1 on Team); `TK008` drawer shows sources, No approved SOP + Draft/Outdated warnings and Related links; `TK014` shows Approved SOP; `TK002` and `TK005` Done clear their pending decisions (3→2) and reopening restores them (2→3) with sidebar badges updating; Mail-created `TK101` appears in My tasks Not started and increments My tasks/workload/badge counts; mobile 390 board scrolls inside its own box.
- Screenshots are in `qa-screenshots/`: Step 1 Dashboard (1440/768/390), Step 2 Calendar (month/week/day, C036/C027/C019/C008/C033), and Step 3 Tasks (board/due/drawer at 1440/768/390 plus confirm, SOP warning drawer and TK101 board at 1440).
- Keyboard run, focus-visible outlines, labels, 44 px primary mobile targets, reduced-motion override, and loading/empty/error states verified. Inline source chips remain compact by design.
- Privacy scan of `src/data`, `public` and production `.next`: no family, wage, medical, private or union-note content found; only allowlisted business phrases (`part family`, `commercial settlement`) and framework/CSS false positives.
- `DEMO_SCRIPT.md` contains the 5-minute flow, run step by step in the browser against the production build.
- Known limitations: no unit-test runner; chat/SMS evidence is read-only; `/tasks` task creation and status changes live in browser memory until refresh; competitor source links are local static sample pages.
