# Changelog

## 2026-02-10 — CR-001: Implement PRD

**Description:** Full implementation of the WARP Toggle-Off Dashboard from the PRD specification.

**Files created:**

| File | Purpose |
|------|---------|
| `package.json` | Project manifest with dev dependencies (wrangler, TypeScript, @cloudflare/workers-types) |
| `tsconfig.json` | TypeScript configuration targeting ES2022 with Workers types |
| `wrangler.toml` | Worker config: D1 binding, cron trigger (`0 * * * *`), custom domain (`warpevents.jdores.xyz`), `workers_dev = false` |
| `src/types.ts` | TypeScript interfaces: `Env`, `WarpToggleOffEvent`, `DexApiResponse`, API response envelopes, `PeriodKey` |
| `src/index.ts` | Worker entry point: `fetch` handler (routing) and `scheduled` handler (cron sync) |
| `src/sync.ts` | DEX API sync logic: paginated fetch with `type=toggle&toggle=off` filters, 2-hour overlap window, `INSERT OR IGNORE` deduplication, 30-day cleanup |
| `src/db/schema.sql` | D1 schema: `warp_toggle_off_events` table with unique index on `(device_id, timestamp)` |
| `src/db/queries.ts` | D1 query functions: `insertEvents`, `getSummary`, `getEventsByPeriod`, `getTopOffenders`, `deleteOldEvents` |
| `src/utils/periods.ts` | Period definitions (7 periods: 4 rolling + 3 calendar) and `getPeriodStartISO()` date math |
| `src/utils/response.ts` | Response helpers: `jsonResponse`, `jsonError`, `htmlResponse` |
| `src/routes/dashboard.ts` | `GET /` — server-rendered HTML dashboard with initial data |
| `src/routes/summary.ts` | `GET /api/summary` — event counts per period |
| `src/routes/events.ts` | `GET /api/events` — paginated events list |
| `src/routes/top-offenders.ts` | `GET /api/top-offenders` — top 5 users by event count |
| `src/templates/dashboard.ts` | Full HTML template with inline CSS and vanilla JS for period switching, pagination, and timezone conversion |

**Key decisions:**
- DEX API `per_page` max is 50 (discovered from API docs), not the assumed higher value.
- DEX API supports `type=toggle` and `toggle=off` query params for server-side filtering — no need to filter client-side.
- Used `ScheduledController` type (not `ScheduledEvent`) for the Workers scheduled handler, per `@cloudflare/workers-types`.
- D1 batch inserts used for efficient sync; `INSERT OR IGNORE` handles deduplication.

**Linked requirements:** FR-001 through FR-010 (all P0 and P1 requirements implemented).
**Change request:** CR-001

## 2026-02-10 — CR-002: On-demand data sync

**Description:** Added a "Sync Now" button to the dashboard header that allows admins to trigger a data sync without waiting for the next hourly cron run.

**Files created:**

| File | Purpose |
|------|---------|
| `src/routes/sync.ts` | `POST /api/sync` — route handler that calls `syncWarpEvents()` and returns JSON success/error |

**Files modified:**

| File | Changes |
|------|---------|
| `src/index.ts` | Added import for `handleSync`, updated routing to handle POST method for `/api/sync` |
| `src/templates/dashboard.ts` | Added "Sync Now" button with SVG refresh icon in header, CSS styles for button states (hover, disabled, syncing animation), sync status message area, client-side JS for triggering sync via fetch POST, showing spinner/feedback, and auto-refreshing dashboard data on completion |

**Linked requirements:** FR-011
**Change request:** CR-002

## 2026-02-10 — CR-003: Remove hardcoded IDs from wrangler.toml

**Description:** Removed `account_id` and `database_id` from `wrangler.toml` so the repo is safe to push to a public GitHub repository. Wrangler resolves both values at deploy time — `account_id` from the `.env` file and `database_id` from the `database_name` lookup.

**Files created:**

| File | Purpose |
|------|---------|
| `.env` | Contains `CLOUDFLARE_ACCOUNT_ID` — gitignored, never committed |

**Files modified:**

| File | Changes |
|------|---------|
| `wrangler.toml` | Removed `account_id` line and `database_id` field from `[[d1_databases]]` |
| `.gitignore` | Added `.env`, `.dev.vars`, `node_modules/`, `.wrangler/` |

**Linked requirements:** Security (NFR — no secrets in repo)
**Change request:** CR-003

## 2026-02-10 — CR-004: Commit and push to GitHub

**Description:** Audited the codebase for secrets, created a project-specific README.md, and pushed to the public GitHub repository.

**Audit result:** No hardcoded secrets, account IDs, database IDs, or API tokens found in any source or config file. `.env` is properly gitignored.

**Files created:**

| File | Purpose |
|------|---------|
| `README.md` | Project README with features, architecture, setup instructions, project structure, and API endpoints (replaced template README) |

**Files modified:**

| File | Changes |
|------|---------|
| `.git/config` | Remote origin changed from `new-project-template.git` to `warp-events.git` |

**Change request:** CR-004

## 2026-02-10 — CR-005: CSV file export

**Description:** Added an "Export CSV" button to the events table that downloads all toggle-off events for the currently selected time period as a CSV file.

**Files created:**

| File | Purpose |
|------|---------|
| `src/routes/export.ts` | `GET /api/export?period={period}` — queries all events for the period, builds CSV with proper escaping, returns as downloadable attachment |

**Files modified:**

| File | Changes |
|------|---------|
| `src/db/queries.ts` | Added `getAllEventsByPeriod()` function — fetches all events for a period with no pagination limit |
| `src/index.ts` | Added import for `handleExport`, added `GET /api/export` route |
| `src/templates/dashboard.ts` | Added "Export CSV" button with download SVG icon in events section header, CSS for `.export-btn` and `.section-header-row`, client-side JS to trigger CSV download via `window.location.href` |
| `design/prd.md` | Added `GET /api/export` endpoint docs, added FR-012 for CSV export, added `export.ts` to file structure, updated Future Considerations (CSV done, PDF deferred) |

**Linked requirements:** FR-012
**Change request:** CR-005

## 2026-02-13 — PRD Overview and Diagram update

**Description:** Updated the PRD's Proposed Solution text and System Diagram to reflect the on-demand sync (FR-011) and CSV export (FR-012) features that were added in CR-002 and CR-005 but not reflected in those sections.

**Files modified:**

| File | Changes |
|------|---------|
| `design/prd.md` | Added on-demand sync and CSV export mention to Proposed Solution sentence. Added `POST /api/sync`, `GET /api/export`, and on-demand sync trigger edge to the Mermaid system diagram. Updated response label to `HTML/JSON/CSV`. |

**Rationale:** Keeping the Overview and System Diagram consistent with the current feature set.
