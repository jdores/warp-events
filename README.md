# WARP Toggle-Off Dashboard

A Cloudflare Workers dashboard that monitors which users have disabled the WARP client in your Zero Trust organization. It syncs toggle-off events from the [Cloudflare DEX API](https://developers.cloudflare.com/api/resources/zero_trust/subresources/dex/subresources/warp_change_events/methods/get/) into a D1 database and presents them in a clean, server-rendered UI.

## Features

- **Summary cards** -- event counts across 7 time periods (rolling and calendar-based)
- **Events table** -- paginated list of toggle-off events with user email, device ID, hostname, serial number, and timestamp
- **Top 5 offenders** -- ranked by number of toggle-off events per period
- **CSV export** -- download all events for the selected time period as a CSV file
- **On-demand sync** -- "Sync Now" button to pull fresh data without waiting for the hourly cron
- **Local timezone** -- timestamps converted to the admin's local timezone in the browser
- **Hourly auto-sync** -- cron trigger fetches new events from the DEX API every hour
- **30-day retention** -- old events are automatically cleaned up

## Architecture

| Service | Purpose |
|---------|---------|
| **Workers** | Serves the dashboard, API routes, and runs the hourly sync |
| **D1** | Stores toggle-off events with SQL support for filtering and aggregation |
| **Cron Triggers** | Hourly scheduled sync (`0 * * * *`) |
| **Secrets** | Stores `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` |

Access control is handled separately via [Cloudflare Access](https://developers.cloudflare.com/cloudflare-one/policies/access/).

## Prerequisites

- [Node.js](https://nodejs.org/) (v18+)
- [Wrangler CLI](https://developers.cloudflare.com/workers/wrangler/) (v4+)
- A Cloudflare account with Zero Trust enabled
- A Cloudflare API token with `Account > Zero Trust > DEX > Read` permission

## Setup

1. **Clone the repo and install dependencies:**

   ```bash
   git clone https://github.com/jdores/warp-events.git
   cd warp-events
   npm install
   ```

2. **Create a `.env` file** in the project root:

   ```
   CLOUDFLARE_ACCOUNT_ID=<your-account-id>
   ```

   This file is gitignored and used by Wrangler to resolve the account at deploy time.

3. **Create the D1 database:**

   ```bash
   npx wrangler d1 create warp-toggle-off-db
   ```

4. **Set Worker secrets:**

   ```bash
   npx wrangler secret put CLOUDFLARE_API_TOKEN
   npx wrangler secret put CLOUDFLARE_ACCOUNT_ID
   ```

5. **Deploy the Worker:**

   ```bash
   npx wrangler deploy
   ```

6. **Run the D1 migration:**

   ```bash
   npx wrangler d1 execute warp-toggle-off-db --file=src/db/schema.sql --remote
   ```

7. **Configure Cloudflare Access** to protect the dashboard URL.

## Development

```bash
# Run the D1 migration locally
npx wrangler d1 execute warp-toggle-off-db --local --file=src/db/schema.sql

# Start local dev server
npx wrangler dev
```

## Project Structure

```
src/
  index.ts              # Worker entry point: fetch & scheduled handlers
  sync.ts               # DEX API sync logic
  types.ts              # TypeScript interfaces
  db/
    schema.sql          # D1 table and indexes
    queries.ts          # D1 query functions
  routes/
    dashboard.ts        # GET / -- server-rendered HTML
    summary.ts          # GET /api/summary
    events.ts           # GET /api/events
    top-offenders.ts    # GET /api/top-offenders
    sync.ts             # POST /api/sync
    export.ts           # GET /api/export -- CSV download
  templates/
    dashboard.ts        # HTML template with inline CSS/JS
  utils/
    periods.ts          # Time period definitions
    response.ts         # Response helpers
```

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/` | Dashboard HTML |
| `GET` | `/api/summary` | Event counts per time period |
| `GET` | `/api/events` | Paginated event list |
| `GET` | `/api/top-offenders` | Top 5 users by event count |
| `GET` | `/api/export` | Download events as CSV file |
| `POST` | `/api/sync` | Trigger on-demand data sync |

## License

MIT
