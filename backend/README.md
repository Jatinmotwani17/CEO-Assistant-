# Aravali CEO Assistant â€” Backend

FastAPI + Pydantic + SQLAlchemy 2 + Alembic API for the Aravali CEO Assistant, backed by PostgreSQL 17 with the `pgvector` extension enabled (no embeddings are stored yet). The Next.js frontend calls this API through its same-origin `/api/v1` rewrite.

Everything is synthetic curated data from `frontend/src/data` (24 JSON files). **Never read `ground_truth/`.** No LLM calls, RAG, embeddings, email sending or uploads are implemented. Nothing is sent to a real recipient.

## Fresh setup on Windows (PowerShell)

Requirements: Python 3.12+ (tested on 3.14), Docker Desktop, Node.js 22+.

```powershell
cd backend
Copy-Item .env.example .env
notepad .env                      # set POSTGRES_PASSWORD, DATABASE_URL, CEO_PASSWORD, etc.
docker compose up -d              # PostgreSQL + pgvector on localhost:5433
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt

# Run from backend/ with the venv Python. If PowerShell blocks Activate.ps1, call .venv\Scripts\python.exe directly.
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe -m app.cli import-data
.\.venv\Scripts\python.exe -m app.cli seed-user
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

In a second terminal, build and start the frontend:

```powershell
cd frontend
npm install
# Only needed when the API is not on http://127.0.0.1:8000. Rewrites are baked at build time.
# $env:BACKEND_URL="http://127.0.0.1:8010"
npm run build
npx next start -p 4311
```

Open `http://localhost:4311/login` and sign in with `CEO_EMAIL` / `CEO_PASSWORD` from `backend/.env`.

`docker compose` reads `backend/.env` for `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` and `POSTGRES_PORT`. Keep `DATABASE_URL` in sync with those values. Never commit `backend/.env`; only `.env.example` is tracked.

## Tests

With the database container running:

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -q
```

`pytest` connects to `TEST_DATABASE_URL` (or derives the default local URL), creates `aravali_ceo_test` if missing, runs Alembic migrations, seeds curated data + the CEO account, and resets demo tables before each test. It uses real PostgreSQL, not SQLite.

Frontend and data checks:

```powershell
cd frontend
npm run check:data
npm run check:dashboard
npm run check:calendar
npm run check:tasks
npm run lint
npm run build
```

Some frontend `check:*` scripts still read `frontend/src/data` directly to guard the curated seed and pure derived models. Those files are **not imported by browser code** after the API integration; the production bundle contains no business JSON.

## Commands

| Command | Purpose |
| --- | --- |
| `python -m alembic upgrade head` | Create tables, enable `vector`, create audit immutability trigger |
| `python -m app.cli import-data [--data-dir PATH]` | Load all 24 curated JSON files; idempotent, insert-only, validates references before writing |
| `python -m app.cli seed-user` | Create/update the single CEO account from `CEO_EMAIL` / `CEO_PASSWORD` using Argon2 |
| `python -m app.cli reset` | Truncate business/action tables and re-import demo state after typing `reset` |
| `python -m app.cli reset --yes` | Same reset without prompt (for scripts/tests) |
| `python -m app.cli import-data` twice | Second run adds 0 rows and never overwrites saved replies/tasks/statuses |

Reset keeps the `users` table (so the same CEO login continues) and clears sessions, reply states, tasks, links, audit log and all imported business rows before re-importing.

## Configuration (`backend/.env`)

| Key | Default / example | Notes |
| --- | --- | --- |
| `DATABASE_URL` | `postgresql+psycopg://aravali:...@localhost:5433/aravali_ceo` | SQLAlchemy URL |
| `TEST_DATABASE_URL` | `.../aravali_ceo_test` | Used by pytest |
| `CEO_EMAIL`, `CEO_NAME`, `CEO_TITLE`, `CEO_PASSWORD` | `vikram.shekhawat@aravaliforge.example`, ... | Seeded by `seed-user`; password is hashed with Argon2; never logged |
| `COOKIE_SECURE` | `false` local / `true` HTTPS | Session cookie `HttpOnly`, `SameSite=Lax` |
| `SESSION_TTL_HOURS` | `8` | Session expiry |
| `DEMO_TODAY` | `2026-11-30` | **Single runtime configuration place** for the fixed demo date |
| `TIMEZONE` | `Asia/Kolkata` | Returned in `/bootstrap` meta |
| `DATA_DIR` | repo `frontend/src/data` | Optional override for import |

The frontend applies `meta.demo_today` from `/api/v1/bootstrap` at runtime through `configureRuntime()` in `frontend/src/lib/constants.js`. The matching fallback constant there exists only so Node self-check scripts can run without a server.

## Tables

Every business table carries `company_id` (FK to `companies`) so more companies can be added later, and `access` (`business` or `ceo-only`). Original curated IDs are kept as primary keys (`E045`, `C027`, `M2`, `TK001`, `WA:dm_arvind`, etc.). Record payloads are stored in JSONB for shape fidelity while frequently queried keys and mutable fields are columns.

| Group | Tables |
| --- | --- |
| Company / people / clients | `companies`, `contacts`, `clients` |
| Mail | `emails`, `mail_threads`, `reply_states` |
| Meetings / messages | `meetings`, `meeting_segments`, `chats`, `chat_messages`, `sms_messages`, `calls` |
| Calendar / briefings | `calendar_events`, `briefings` |
| Tasks / deadlines / risks | `tasks`, `deadlines`, `risks` |
| Initiatives / competitors | `initiatives`, `competitors`, `competitor_updates` |
| SOPs | `sops` (explicit `version`, `status`, `effective_date`; sections JSONB) |
| Plant records | `plant_production`, `plant_die_life`, `plant_pm_schedule`, `plant_receivables`, `plant_steel_prices`, `plant_customer_schedule` |
| Links / lookup | `source_registry` (all original IDs), `record_links` (proper relation table: owner type/id, kind `relatedIds`/`sourceIds`/`evidenceIds`, target FK, position) |
| Auth / governance | `users` (single CEO, no roles), `sessions`, `audit_logs` (append-only trigger blocks UPDATE/DELETE) |

`meeting_segments` and `chat_messages` are normalized child tables; links are extracted from JSON arrays into `record_links`; non-empty link arrays on API records are rebuilt from `record_links` in original order. Empty arrays remain in payload where the seed had `[]`.

## Authentication and protection

- One seeded CEO user, no roles or permission levels. `ceo-only` records remain visible to the CEO and stay marked with the existing UI badges.
- `POST /api/v1/auth/login` verifies the Argon2 password hash and sets an HTTP-only, `SameSite=Lax` session cookie (`COOKIE_SECURE=true` for HTTPS). A random CSRF token is returned to the same-origin client.
- **Every API endpoint requires login except `POST /api/v1/auth/login`.**
- Every state-changing request (`POST`, `PATCH`, `PUT`, `DELETE`, including logout) requires `X-CSRF-Token` matching the session; missing/invalid returns `403 csrf_failed`.
- Expired/revoked sessions return `401 session_expired` / `not_authenticated`.
- Error responses are consistent: `{"error":{"code":"...","message":"...","details":...}}`; validation errors strip raw input values.
- Logs never include request bodies, passwords or message text. Audit log rows store old/new values for business changes only (reply text/status, task create/status).

## Saved-action rules

- **Reply edit** (`PATCH /api/v1/mail-threads/{id-or-threadId}/reply`): saves draft text/status `draft`; resets an approved reply back to draft; appends audit `reply.edit`.
- **Reply approve** (`POST /api/v1/mail-threads/{id-or-threadId}/reply/approve`): sets `approved-demo`; appends audit `reply.approve`. Only Hartmann (`T-HARTMANN-PRICE`) clears its pending decision via approval. Steel (`T-STEEL`) and MPCB (`T-MPCB`) approvals remain pending.
- **Create task** (`POST /api/v1/tasks`): from an email; starts `not_started`; assigns next `TK101+` ID; owner defaults from thread; due date/priority defaults from thread; demo flag; source/related links; audit `task.create`. No auto-completion.
- **Task status** (`PATCH /api/v1/tasks/{task_id}/status`): explicit user action; appends audit `task.status`. `TK002` Done clears MPCB pending decision; `TK005` Done clears steel pending decision; both restore on reopening. Seed Done proof tasks (`TK009`, `TK012`) keep their proof source.
- Derived pending decision flags are computed on read in `/mail-threads` and `/bootstrap`: `replyState`, `decisionCleared`, `decisionClearedBy`.

## Endpoints (`/api/v1`)

All endpoints except login require the session cookie; mutations additionally require `X-CSRF-Token`.

| Method + path | Returns / action |
| --- | --- |
| `POST /auth/login` | Public. `{user, csrf_token, demo_today}` + session cookie |
| `GET /auth/session` | Current user, CSRF token, demo date |
| `POST /auth/logout` | Ends session, clears cookie (CSRF) |
| `GET /bootstrap` | All workspace collections + user + CSRF + meta (frontend hydration) |
| `GET /company` | Company profile |
| `GET /contacts`, `GET /contacts/{key}` | Contacts |
| `GET /clients` | Client alias records |
| `GET /emails` (`threadId`, `thread_id`, `label`, `mailbox`, `search`), `GET /emails/{email_id}` | Emails (newest first) |
| `GET /threads`, `GET /threads/{thread_id}` | Derived email threads |
| `GET /meetings`, `GET /meetings/{meeting_id}` | Meetings + segments |
| `GET /chats`, `GET /chats/{chat_ref}`, `GET /sms`, `GET /sms/{sms_id}`, `GET /calls`, `GET /calls/{call_id}` | Chats/messages, SMS, calls |
| `GET /calendar-events`, `GET /calendar-events/{event_id}` | Calendar events |
| `GET /tasks` (`status`, `ownerKey`, `owner_key`), `GET /tasks/{task_id}` | Tasks |
| `GET /mail-threads`, `GET /mail-threads/{thread_ref}` | Curated threads + saved reply state + decision flags |
| `GET /deadlines` (`date`), `GET /deadlines/{deadline_id}` | Deadlines |
| `GET /risks` (`severity`, `category`), `GET /risks/{risk_id}` | Risks |
| `GET /briefings`, `GET /briefings/{briefing_id}`, `GET /briefings/event/{event_id}` | Briefings |
| `GET /sops` (`status`), `GET /sops/{sop_id}` | SOPs |
| `GET /competitors`, `GET /competitors/{competitor_id}`, `GET /competitor-updates` (`competitorId`, `competitor_id`), `GET /competitor-updates/{update_id}` | Competitor sample data |
| `GET /initiatives` | Projects, ERP card and achievements |
| `GET /plant` and `/plant/{production,die-life,pm-schedule,receivables,steel-prices,customer-schedule}` | Plant tables |
| `GET /sources/{source_id}` | Source lookup for SourceChip / evidence drawer |
| `GET /audit-logs` (`limit`) | Append-only audit records, newest first |
| `PATCH /mail-threads/{thread_ref}/reply` | Save reply draft (CSRF) |
| `POST /mail-threads/{thread_ref}/reply/approve` | Approve reply in demo (CSRF) |
| `POST /tasks` | Create task from email (CSRF) |
| `PATCH /tasks/{task_id}/status` | Change task status (CSRF) |

`/bootstrap` returns keys matching the frontend collections: `company`, `contacts`, `clients`, `emails`, `threads`, `mailThreads`, `meetings`, `chats`, `sms`, `calls`, `calendarEvents`, `tasks`, `deadlines`, `risks`, `briefings`, `sops`, `competitors`, `competitorUpdates`, `initiatives`, `plant`.

## Data-flow diagram

```
Screen (Next.js)
   â”‚  synced selector from services/ cache
   â–¼
services/workspace.js â”€â”€hydrate / mutateâ”€â”€â–º /api/v1/* (same-origin Next rewrite)
                                                   â”‚
                                                   â–¼
                                         FastAPI dependency
                                     require_auth (session cookie)
                                     require_csrf (X-CSRF-Token on writes)
                                                   â”‚
                                                   â–¼
                                   SQLAlchemy 2 + PostgreSQL (pgvector)
                                   business tables + record_links + audit_logs
```

