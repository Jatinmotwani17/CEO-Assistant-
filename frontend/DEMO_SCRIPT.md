# Aravali CEO Assistant — 5-minute demo script

**Setup:** start PostgreSQL (`docker compose up -d` in `backend/`), migrate and seed (`alembic upgrade head`, `python -m app.cli import-data`, `python -m app.cli seed-user`), then run FastAPI (`uvicorn app.main:app --port 8000`). In `frontend/`: `npm run build` then `npx next start -p 4311` (set `BACKEND_URL` before build if the API runs elsewhere). Open `http://localhost:4311/login` in a browser (1440 px recommended; also works at 768 px and 390 px). The demo date is fixed at **Mon 30 Nov 2026 IST** from `backend/.env`. Everything is sample data; saved replies, new tasks and status changes persist in the demo PostgreSQL database and survive refresh. To restore the seed before a repeat demo, run `python -m app.cli reset` from `backend/` and type `reset` (or `reset --yes`).

## 0:00–0:45 — Login and Dashboard

1. Open `/login` and sign in with `CEO_EMAIL` / `CEO_PASSWORD` from `backend/.env`.
   - Opening any screen while logged out redirects to `/login`; check a wrong password shows **Invalid email or password.**
2. Open `/` (Dashboard).
   - Point out **Needs you today** above the KPI row: **3 CEO decisions**, **5 deadlines today**, **2 overdue tasks**, and the **13:00 Vajra Motors commercial review** Sample tile.
   - KPIs: **Q2 FY27 revenue Rs 301 Cr**, **Q2 FY27 EBITDA 13.9%**, **H1 FY27 revenue Rs 588 Cr** (compact 3-column cards on mobile).
3. Show **Plan vs actual** with clearly visible Plan/Actual bars and legend; switch plant **Rajkot** and **Production trend → Downtime**.
4. Scroll to **Die life** (10 dies on desktop; mobile shows top 3 with **Show all 10 dies** / **Show top 3**) and **Projects in motion** (mobile cards collapsed with an expand chevron; ERP progress bar is labelled **Sample**).

## 0:45–1:45 — Mail → Calendar briefings → TK003

1. Open `/mail?thread=T-VAJRA-QPR&email=E042` (Vajra audit 81/100).
   - In the **Related** rail (right side on wide screens; **Related** button on smaller screens), under **Calendar**, click **Vajra Motors process audit** (`C027`).
2. On `/calendar?event=C027` note the panel order: **Briefing → Open tasks → Commitments → Mails → Past meetings → Linked sources** (Linked sources is collapsed by default).
3. Quick calendar checks:
   - `/calendar?event=C036` — short written **Sample AI briefing** with four cited facts: **Rs 4.20 Cr pending**, **CAP due 3 Dec**, **closure evidence due 7 Dec**, **sourcing committee 10 Dec**; Sample badge everywhere.
   - `/calendar?event=C008` — no written briefing, so **Quick summary (from records)** shows open tasks with owner/due date, commitments, latest 3 mails and last meeting (C005); every line has a source; Linked sources excludes M2.
   - `/calendar?event=C019` — internal event quick summary from linked `M6` only + **No external client linked**.
   - `/calendar?event=C033` — **No records linked** + **No external client linked**.
4. Open `/tasks?task=TK003` (old task deep links still work) to land in the Tasks side drawer with details, sources, SOP warnings and Related links.

## 1:45–3:15 — Tasks: board, workload, due dates, drawer

1. Open `/tasks?tab=team`. Point out the computed tabs: **My tasks 6** / **Team commitments 10**, and the four-column board **Not started 2 · In progress 4 · Blocked 2 · Done 2**.
   - On mobile 390 px, the board scrolls horizontally inside its own rounded box; the page itself does not overflow.
2. Drag a card between columns (desktop/tablet):
   - Drag **TK014** from **Not started → In progress**: status updates immediately with a toast. No auto-completion.
   - Drag **TK014 → Done**: the **Mark task Done?** confirmation appears. **Cancel** leaves it in **In progress**; drag again and click **Mark Done** to move it to **Done**.
   - Every card also has a native **status menu** (`status` select) for keyboard and touch; choosing Done opens the same confirmation.
3. Workload chart: **Workload by owner** counts open tasks only (Vikram 6, Sunita 3, Anjali 2, Prakash 1, Sanjay 1, Tanvi 1, Rohit 0 = 14 open). Click **Sunita Raghavan** → URL `?tab=team&owner=sunita`, board shows her 3 tasks; click **Owner: Sunita Raghavan · Clear** to reset.
4. Priority filter: choose **Critical** → URL adds `priority=critical`, Team board shows 4 tasks (TK003, TK006, TK008, TK015) and workload counts update to Vikram 3, Sunita 2, Anjali 1, Sanjay 1. Reset to All priorities.
5. Switch View to **Due date** (`?view=due&tab=team`): buckets **Overdue 2** (TK012, TK008), **Today 3** (TK006, TK015, TK016), **This week 2** (TK014, TK003), **Later 2** (TK011, TK010), **No date 1** (TK009). Switch back to Board.
6. Click any card (or use `/tasks?task=TK003`): the side drawer opens with details, blockers/dependencies/next step, sources, Related SOP and **Related links**.
   - Open `/tasks?task=TK008`: scroll the drawer to show **No approved SOP**, **Draft SOP - not company guidance**, **Outdated SOP - do not use**, Sources `E029`/`PM-FL3-LUB-11`, and Related links.
   - Open `/tasks?task=TK014`: shows **Approved SOP** Press safety procedures.
   - Keyboard: focus a card’s title button, press **Enter** to open the drawer, **Esc** to close; focus returns to the card’s opener button.
7. Pending decisions (`My tasks`):
   - On `/tasks` (My tasks), set **TK002** status menu to **Done** → confirmation notes it clears the **MPCB** pending decision; click **Mark Done**. Open Dashboard: **2 CEO decisions**; sidebar Mail badge drops 3 → 2; Tasks badge drops 9 → 8.
   - Return to Tasks, set **TK002** back to **Not started**: reopening restores the pending decision (Dashboard **3 CEO decisions**, Mail badge 3).
   - Repeat with **TK005** (steel): Done → Dashboard **2 CEO decisions**; reopen to **In progress** → **3 CEO decisions**. Approving a steel reply does not clear it; only task status does.
8. Create **TK101** from Mail:
   - Open `/mail?thread=T-WIFA&email=E024`, click **Create task**, then **Create task in demo** (starts **Not started**, owner Vikram, due 11 Dec, priority Low).
   - Click sidebar **Tasks** (or click **Open TK101** and press Esc to reveal its board): My tasks count becomes 7, **TK101** appears in **Not started** with a **Created in demo** badge, and workload for Vikram becomes 7 open. Refresh the page: saved replies, `TK101`, and task statuses remain because they are stored in PostgreSQL (`backend/.env` database). Use `python -m app.cli reset` to restore the seed later.

## 3:15–4:00 — Hartmann approval and steel warning

1. Open `/mail?thread=T-HARTMANN-PRICE` and click **Approve reply** under Suggested reply (`Sample AI suggested reply`, editable).
   - Shows **Approved in demo. Demo only, nothing sent.** Mail badge goes 3 → 2 and Dashboard **3 CEO decisions** goes to 2. Refresh: the approval and count persist in the demo database (an audit `reply.approve` row is appended).
   - Edit any character in the reply → returns to Draft; Mail badge returns to 3 and Dashboard pending returns to 3. Refresh: the saved draft text persists.
2. Open `/mail?thread=T-STEEL` and show the amber **Steel terms mismatch – 2,600 t vs 2,000 t** warning with `E033`/`E034`. Approving the steel reply does not clear its pending decision; only marking **TK005** Done clears it (and reopening restores it).

## 4:00–5:00 — Global search and evidence

1. Press **Ctrl+K** (or **⌘K**) or top-bar **Search everything**, type **`Vajra`**.
   - Groups: **Mail, Calendar, Tasks, Chats & SMS, SOPs**; groups over 6 show total and **Show more (N more)**.
   - Use **↓/↑** then **Enter** to open a result; **Esc** closes and returns focus to the opener.
2. Search **`E042`** → opens `/mail?thread=T-VAJRA-QPR&email=E042` with E042 selected.
3. Search **`S019`** → open the SMS result in **Chats & SMS** → SMS evidence drawer shows the DCB credit line.
4. Search **`WA:dm_sunita`** → open **Chat evidence** drawer (16 business messages, no private content).
5. Search **`SOP-PM-DEFFERAL`** → SOP viewer drawer with **Sample SOP, not company policy** and **Draft** warning.
6. Optional: search **`C034`** or **`E020`** → result is badged **CEO only**; search **`Kaveri`** → Sample competitor results.
