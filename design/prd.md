# PRD — WARP Toggle-Off Dashboard

## 1. Overview

### Problem Statement
Cloudflare Zero Trust admins have no convenient way to see which users have disabled the WARP client on their devices, how often it happens, and who the repeat offenders are — the data exists in the DEX API but requires manual API calls and scripting to analyze.

### Proposed Solution
A server-rendered dashboard deployed on Cloudflare Workers that syncs WARP toggle-off events hourly from the DEX API into a D1 database and presents summary statistics, a filterable event log, and a top-offenders leaderboard across multiple time periods. Admins can trigger an on-demand sync from the dashboard and export event data as a CSV file.

### Target User Persona
A small group of Zero Trust administrators for a single Cloudflare account who need visibility into WARP client compliance. Access to the dashboard is restricted via Cloudflare Access (managed separately, outside the scope of this project).

---

## 2. Technical Architecture

### System Diagram

```mermaid
graph TD
    subgraph Cloudflare
        CRON[Cron Trigger - Hourly] -->|triggers| WORKER[Worker - Scheduled Handler]
        WORKER -->|fetch paginated events| DEX_API[Cloudflare DEX API]
        WORKER -->|insert toggle-off events| D1[(D1 Database)]
        WORKER -->|delete events > 30 days| D1

        BROWSER[Admin Browser] -->|GET /| WORKER_HTTP[Worker - HTTP Handler]
        BROWSER -->|GET /api/*| WORKER_HTTP
        BROWSER -->|POST /api/sync| WORKER_HTTP
        BROWSER -->|GET /api/export| WORKER_HTTP
        WORKER_HTTP -->|query| D1
        WORKER_HTTP -->|serve HTML/JSON/CSV| BROWSER
        WORKER_HTTP -->|trigger on-demand sync| WORKER

        ACCESS[Cloudflare Access] -.->|protects| WORKER_HTTP
    end

    style ACCESS stroke-dasharray: 5 5
```

### Cloudflare Services Used

| Service | Purpose | Justification |
|---------|---------|---------------|
| **Workers** | Serves dashboard HTML, API routes, and runs the hourly sync | Single runtime for both the web app and the data pipeline |
| **D1** | Stores toggle-off events | SQL support enables time-range filtering, aggregation, grouping, and top-offender queries — not feasible with KV |
| **Cron Triggers** | Triggers the hourly data sync | Native Workers scheduling, no external scheduler needed |
| **Secrets** | Stores `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` | Secure credential storage, never exposed in code or logs |

### Data Model

#### Table: `warp_toggle_off_events`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | INTEGER | PRIMARY KEY AUTOINCREMENT | Internal row ID |
| `device_id` | TEXT | NOT NULL | Cloudflare device UUID |
| `hostname` | TEXT | | Device hostname |
| `serial_number` | TEXT | | Device serial number |
| `user_email` | TEXT | NOT NULL | User email address |
| `timestamp` | TEXT | NOT NULL | ISO 8601 UTC timestamp of the toggle-off event |
| `synced_at` | TEXT | NOT NULL | ISO 8601 UTC timestamp of when the record was ingested |

#### Indexes

```sql
CREATE UNIQUE INDEX idx_device_timestamp ON warp_toggle_off_events(device_id, timestamp);
CREATE INDEX idx_timestamp ON warp_toggle_off_events(timestamp);
CREATE INDEX idx_user_email ON warp_toggle_off_events(user_email);
```

The unique index on `(device_id, timestamp)` serves as the deduplication key during sync.

### API Design

All JSON API routes return the following envelope:

```json
{
  "success": true,
  "data": { ... }
}
```

On error:

```json
{
  "success": false,
  "error": "Human-readable error message"
}
```

#### `GET /`

Returns the full server-rendered HTML dashboard. Initial render includes data for the default time period (Last 24h).

**Response:** `Content-Type: text/html`

#### `GET /api/summary?period={period}`

Returns event counts for all time periods, or a specific one.

**Query Parameters:**

| Param | Type | Required | Values |
|-------|------|----------|--------|
| `period` | string | No | `last_24h`, `last_7d`, `last_15d`, `last_30d`, `today`, `this_week`, `this_month`. Omit to get all periods. |

**Response (all periods):**

```json
{
  "success": true,
  "data": {
    "last_24h": 12,
    "last_7d": 87,
    "last_15d": 145,
    "last_30d": 290,
    "today": 5,
    "this_week": 34,
    "this_month": 120
  }
}
```

#### `GET /api/events?period={period}&page={page}&per_page={per_page}`

Returns paginated toggle-off events for a given time period.

**Query Parameters:**

| Param | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `period` | string | Yes | — | One of the period keys above |
| `page` | integer | No | `1` | Page number (1-based) |
| `per_page` | integer | No | `25` | Results per page (max 100) |

**Response:**

```json
{
  "success": true,
  "data": {
    "events": [
      {
        "id": 1,
        "device_id": "f174e90a-fafe-4643-bbbc-4a0ed4fc8415",
        "hostname": "LAPTOP-ABC123",
        "serial_number": "SN123456",
        "user_email": "alice@example.com",
        "timestamp": "2025-02-10T08:30:00Z"
      }
    ],
    "pagination": {
      "page": 1,
      "per_page": 25,
      "total_count": 87,
      "total_pages": 4
    }
  }
}
```

#### `POST /api/sync`

Triggers an on-demand data sync from the DEX API. Runs the same sync logic as the cron handler.

**Request:** No body required.

**Response (success):**

```json
{
  "success": true,
  "data": {
    "message": "Sync completed successfully"
  }
}
```

**Response (failure):**

```json
{
  "success": false,
  "error": "Sync failed. Check worker logs for details."
}
```

#### `GET /api/export?period={period}`

Returns all toggle-off events for a given time period as a downloadable CSV file.

**Query Parameters:**

| Param | Type | Required | Description |
|-------|------|----------|-------------|
| `period` | string | Yes | One of the period keys: `last_24h`, `last_7d`, `last_15d`, `last_30d`, `today`, `this_week`, `this_month` |

**Response:** `Content-Type: text/csv;charset=UTF-8` with `Content-Disposition: attachment; filename="warp-toggle-off_{period}_{date}.csv"`

CSV columns: `User Email`, `Device ID`, `Hostname`, `Serial Number`, `Timestamp`

#### `GET /api/top-offenders?period={period}`

Returns the top 5 users by number of toggle-off events.

**Query Parameters:**

| Param | Type | Required | Default |
|-------|------|----------|---------|
| `period` | string | No | `last_30d` |

**Response:**

```json
{
  "success": true,
  "data": {
    "offenders": [
      {
        "user_email": "alice@example.com",
        "event_count": 23
      },
      {
        "user_email": "bob@example.com",
        "event_count": 17
      }
    ],
    "period": "last_30d"
  }
}
```

---

## 3. Functional Requirements

| ID | Description | Acceptance Criteria | Priority |
|----|-------------|---------------------|----------|
| FR-001 | **Hourly data sync via Cron Trigger** | The Worker's scheduled handler runs every hour, calls the DEX API with pagination, filters for `toggle = "off"` events, and inserts new records into D1. Duplicate events (same `device_id` + `timestamp`) are skipped. | P0 |
| FR-002 | **30-day data retention** | The scheduled handler deletes all rows from D1 where `timestamp` is older than 30 days, on every run. | P0 |
| FR-003 | **Summary cards** | The dashboard displays event counts for all 7 time periods: Last 24h, Last 7 days, Last 15 days, Last 30 days, Today, This week, This month. | P0 |
| FR-004 | **Events table** | The dashboard displays a paginated table of toggle-off events showing: user email, device ID, hostname, serial number, and timestamp. Default sort: newest first. | P0 |
| FR-005 | **Time period selector** | Admins can switch between the 7 time periods. Switching updates the events table and top offenders without a full page reload (fetch + DOM update). | P0 |
| FR-006 | **Top 5 offenders** | The dashboard displays a ranked list of the 5 users with the most toggle-off events for the selected time period, showing user email and event count. | P0 |
| FR-007 | **Client-side timezone conversion** | All timestamps displayed in the UI are converted from UTC to the admin's local timezone using `Intl.DateTimeFormat`. | P1 |
| FR-008 | **Pagination controls** | The events table has previous/next page controls and displays the current page and total page count. | P1 |
| FR-009 | **Empty states** | When no events exist for a selected time period, the dashboard shows a clear "No toggle-off events" message instead of an empty table. | P1 |
| FR-010 | **DEX API pagination during sync** | The sync process handles paginated API responses, fetching all pages until all events in the time window are retrieved. The DEX API requires `from`/`to` (ISO 8601) and `page`/`per_page` (max 50) query parameters. The sync uses `type=toggle&toggle=off` server-side filters. | P0 |
| FR-011 | **On-demand sync** | The dashboard header includes a "Sync Now" button that triggers `POST /api/sync`. While syncing, the button is disabled with a spinning icon. On completion, a success/error status message is shown for 5 seconds, and the dashboard data is automatically refreshed. | P0 |
| FR-012 | **CSV export** | The events table section includes an "Export CSV" button. Clicking it downloads all events for the currently selected time period as a CSV file. The file is named `warp-toggle-off_{period}_{date}.csv` and includes columns: User Email, Device ID, Hostname, Serial Number, Timestamp. | P1 |

---

## 4. Non-Functional Requirements

### Performance
- Dashboard HTML response: < 200ms (p95) — D1 queries on a small dataset with proper indexes should achieve this.
- API JSON responses: < 100ms (p95).
- Cron sync: must complete within the Workers CPU time limit (30s for scheduled handlers on the paid plan). If the DEX API returns too many pages, the sync should process as many as possible and log a warning.

### Security
- `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` are stored as Worker secrets, never hardcoded or logged.
- `wrangler.toml` contains no account IDs or database IDs — safe for public repositories. `CLOUDFLARE_ACCOUNT_ID` is resolved from a gitignored `.env` file at deploy time. `database_id` is resolved from `database_name` by Wrangler.
- Access to the dashboard is protected by Cloudflare Access (configured separately — not part of this codebase).
- The `workers.dev` route must be disabled; the Worker is only accessible via `warpevents.jdores.xyz`.
- API token should have minimal permissions: `Account > Zero Trust > DEX > Read`.

### Observability
- `console.log` for key sync milestones: sync started, pages fetched, rows inserted, rows deleted, sync completed.
- `console.error` for DEX API failures, D1 write failures, and unexpected response shapes.
- Structured log format: `[SYNC] message` for cron logs, `[HTTP] message` for request logs.

### Rate Limiting / Abuse Prevention
- The dashboard itself is protected by Cloudflare Access, so no public abuse vector exists.
- The cron sync runs at most once per hour; no risk of API abuse from the sync side.
- The `/api/*` JSON endpoints enforce a `per_page` max of 100 to prevent excessively large queries.

---

## 5. Implementation Plan

### File / Directory Structure

```
project-root/
├── design/
│   ├── prd-creator.md
│   ├── initial-idea.md
│   ├── prd.md
│   ├── change-request.md
│   ├── changelog.md
│   └── references/
├── src/
│   ├── index.ts              # Worker entry point: fetch & scheduled handlers
│   ├── sync.ts               # DEX API sync logic (fetch, paginate, dedupe, insert, cleanup)
│   ├── routes/
│   │   ├── dashboard.ts      # GET / — renders HTML
│   │   ├── summary.ts        # GET /api/summary
│   │   ├── events.ts         # GET /api/events
│   │   ├── top-offenders.ts  # GET /api/top-offenders
│   │   ├── sync.ts           # POST /api/sync — on-demand data sync
│   │   └── export.ts         # GET /api/export — CSV file download
│   ├── db/
│   │   ├── schema.sql        # D1 table creation and indexes
│   │   └── queries.ts        # Reusable D1 query functions
│   ├── templates/
│   │   └── dashboard.ts      # HTML template (template literals)
│   ├── utils/
│   │   ├── periods.ts        # Time period definitions and SQL date math
│   │   └── response.ts       # JSON/HTML response helpers
│   └── types.ts              # TypeScript interfaces and types
├── .env                      # CLOUDFLARE_ACCOUNT_ID (gitignored — not committed)
├── .gitignore                # Excludes .env, .dev.vars, node_modules/, .wrangler/
├── wrangler.toml             # Worker config: name, D1 binding, cron trigger, custom domain (no secrets or IDs)
├── package.json
└── tsconfig.json
```

### Implementation Tasks (ordered)

| Task | Scope | Dependencies | PR Description |
|------|-------|--------------|----------------|
| **T1** | Project scaffolding | None | Initialize the repo with `wrangler.toml`, `package.json`, `tsconfig.json`. Configure D1 database binding, cron trigger (`0 * * * *`), custom domain (`warpevents.jdores.xyz`), and disable `workers.dev`. Define Worker secrets. |
| **T2** | D1 schema and query layer | T1 | Create `schema.sql` with the `warp_toggle_off_events` table and indexes. Implement `queries.ts` with functions: `insertEvent`, `getEventsByPeriod`, `getSummary`, `getTopOffenders`, `deleteOldEvents`. |
| **T3** | Time period utilities | T1 | Implement `periods.ts` with period key definitions, labels, and functions to compute start/end timestamps for each period (rolling and calendar-based, all in UTC). |
| **T4** | DEX API sync | T2, T3 | Implement `sync.ts`: paginated DEX API fetch, filter for `toggle = "off"`, deduplication via `INSERT OR IGNORE`, deletion of events > 30 days. Wire up to `scheduled` handler in `index.ts`. |
| **T5** | JSON API routes | T2, T3 | Implement `/api/summary`, `/api/events`, `/api/top-offenders` with query parameter validation, pagination, and JSON envelope responses. |
| **T6** | Dashboard HTML template | T3 | Build `dashboard.ts`: server-rendered HTML with summary cards, events table, top offenders panel, time period selector, and pagination controls. Modern, clean design with good typography (system font stack). Inline CSS. |
| **T7** | Client-side interactivity | T5, T6 | Add inline JS to the dashboard template: time period switching via fetch, DOM updates for the events table / top offenders / summary cards, pagination controls, and local timezone conversion. |
| **T8** | Worker entry point and routing | T4, T5, T6, T7 | Wire up `index.ts` with route matching for `GET /`, `GET /api/summary`, `GET /api/events`, `GET /api/top-offenders`, and the `scheduled` handler. Add structured logging. |
| **T9** | Deployment and testing | T8 | Deploy with `wrangler deploy`. Run the D1 migration. Set secrets. Verify the cron trigger fires. Manually trigger a sync and confirm the dashboard renders with real data. |

### Tech Stack

- **Runtime:** Cloudflare Workers
- **Language:** TypeScript
- **Database:** Cloudflare D1 (SQLite)
- **Scheduling:** Cron Triggers
- **Build/Deploy:** Wrangler CLI
- **UI:** Server-rendered HTML with inline CSS and vanilla JS (no framework)
- **Fonts:** System font stack (`-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`)

---

## 6. Edge Cases & Error Handling

| Case | Handling |
|------|----------|
| **DEX API returns an error or 5xx** | Log the error with `[SYNC] ERROR`. Abort the current sync run. The next hourly run will pick up missed events (the 2-hour overlap window provides safety). |
| **DEX API returns no results** | Log `[SYNC] No events returned`. Skip insert/delete. This is a normal condition if no one toggled WARP off. |
| **DEX API response shape changes** | Validate that `result` is an array and each item has the expected fields. Log `[SYNC] ERROR: unexpected response shape` and skip malformed entries rather than crashing. |
| **Duplicate events during sync** | Handled by `INSERT OR IGNORE` on the unique index `(device_id, timestamp)`. No error, no duplicate rows. |
| **D1 write failure** | Log `[SYNC] ERROR: D1 insert failed` with the error message. Continue processing remaining events. |
| **Sync exceeds CPU time limit** | Process pages sequentially and log progress. If the Worker is killed, the next run will pick up where it left off thanks to the overlap window. Consider reducing the per-page count if this becomes an issue. |
| **No events for selected time period** | Return an empty array with `total_count: 0`. The UI shows an empty state message (FR-009). |
| **Invalid `period` query parameter** | Return `400` with `{ "success": false, "error": "Invalid period. Valid values: last_24h, last_7d, last_15d, last_30d, today, this_week, this_month" }`. |
| **Invalid `page` or `per_page` parameter** | Default to `page=1`, `per_page=25`. If `per_page > 100`, clamp to 100. |
| **API token lacks permissions** | DEX API returns 403. Log `[SYNC] ERROR: API returned 403 — check token permissions`. |

---

## 7. Future Considerations

| Feature | Reason for Deferral |
|---------|---------------------|
| **Toggle-on event tracking** | Not needed for MVP. Could be added later to calculate WARP-off duration per user. |
| **Alerting (email/Slack on toggle-off)** | Adds complexity (Queues, external webhooks). Defer until the dashboard proves its value. |
| **Multi-account support** | Current scope is a single Cloudflare account. Multi-account would require account selection UI and multiple API tokens. |
| **PDF export** | CSV export is implemented. PDF export could be added later using a library like `jsPDF` or server-side PDF generation. |
| **User search/filter** | The events table could support a search box to filter by email or hostname. Deferred to keep the first version simple. |
| **Charting / trend visualization** | A line chart showing toggle-off events over time would be useful but adds JS complexity (e.g., Chart.js). Defer to v2. |
| **D1 scaling** | At 30-day retention with hourly syncs, D1 should handle the data volume comfortably. If the org grows significantly, consider partitioning or archiving to R2. |

---

## Manual Setup Required

These steps must be done outside of code deployment:

1. **`.env` file:** Create a `.env` file in the project root with `CLOUDFLARE_ACCOUNT_ID=<your-account-id>`. This file is gitignored and used by Wrangler to resolve the account at deploy time.
2. **Cloudflare API Token:** Create a token with `Account > Zero Trust > DEX > Read` permission. Store it as a Worker secret: `wrangler secret put CLOUDFLARE_API_TOKEN`.
3. **Account ID secret:** Store as a Worker secret (used at runtime by the sync logic): `wrangler secret put CLOUDFLARE_ACCOUNT_ID`.
4. **D1 Database:** Create the database before first deploy: `wrangler d1 create warp-toggle-off-db`. No need to add the database ID to `wrangler.toml` — Wrangler resolves it from `database_name`.
5. **D1 Migration:** Run the schema migration after creating the database: `wrangler d1 execute warp-toggle-off-db --file=src/db/schema.sql --remote`.
6. **Deploy:** Run `wrangler deploy`. The custom domain `warpevents.jdores.xyz` is configured in `wrangler.toml`.
7. **Cloudflare Access:** Configure an Access policy to protect `warpevents.jdores.xyz` (managed separately).
