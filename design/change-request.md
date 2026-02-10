# Change Requests

> **Instructions for the LLM:** When processing this file, implement each outstanding change request in order. For each one:
> 1. Ask clarifying questions if anything is ambiguous — do not assume.
> 2. Check `design/references/` for any supporting context (images, logs, screenshots) mentioned in the request.
> 3. Check `design/assets/` for any app files (images, fonts, static files) that need to be integrated into the project. Always keep the originals in `design/assets/`.
> 4. Implement the code changes in `src/`.
> 5. Update `design/prd.md` to reflect the change.
> 6. Move the completed request from **Outstanding** to **Finalized** below.
> 7. Append an entry to `design/changelog.md`.

---

## Outstanding

<!-- 
### CR-006: Short title
**Priority:** P0 / P1 / P2
**Description:** What needs to change and why.
**References:** (optional) List any files in design/references/ that provide context.
**Assets:** (optional) List any files in design/assets/ to integrate into the project.
**Acceptance criteria:**
- [ ] Criterion 1
- [ ] Criterion 2
-->

---

## Finalized

### CR-005: Create CSV file export
**Priority:** P1
**Description:**
Add an "Export CSV" button to the dashboard events table that allows admins to download all toggle-off events for the currently selected time period as a CSV file.
**Status:** Completed
**Date:** 2026-02-10
**Summary:** Created `GET /api/export?period={period}` route that queries all events (no pagination limit) and returns a downloadable CSV with proper escaping. Added `getAllEventsByPeriod()` query function. Added "Export CSV" button with download icon in the events section header. Client-side JS triggers the download by navigating to the export URL with the current period. CSV filename follows the pattern `warp-toggle-off_{period}_{date}.csv`.

### CR-004: Commit and push to GitHub
**Priority:** P0
**Description:**
Review code for secrets, create a README.md, and push to the public GitHub repository at https://github.com/jdores/warp-events.git.
**Status:** Completed
**Date:** 2026-02-10
**Summary:** Audited all source and config files for hardcoded secrets — none found. Created a project-specific `README.md` with features, architecture, setup instructions, project structure, and API endpoints. Changed git remote from the template repo to `https://github.com/jdores/warp-events.git`. Committed and pushed all project files.

### CR-003: Remove hardcoded IDs from wrangler.toml
**Priority:** P1
**Description:**
Remove `account_id` and `database_id` from `wrangler.toml` to make the repo safe for public GitHub. `CLOUDFLARE_ACCOUNT_ID` is now read from a gitignored `.env` file at deploy time. `database_id` is resolved by Wrangler from the `database_name` field.
**Status:** Completed
**Date:** 2026-02-10
**Summary:** Removed `account_id` and `database_id` from `wrangler.toml`. Created `.env` file with `CLOUDFLARE_ACCOUNT_ID`. Updated `.gitignore` to exclude `.env`, `.dev.vars`, `node_modules/`, `.wrangler/`. Verified deploy succeeds with Wrangler resolving both values automatically.

### CR-002: On demand data sync
**Priority:** P0
**Description:**
Add a button to the dashboard that allows admins to sync the data on demand, without needing to wait for the next cron trigger.
**Status:** Completed
**Date:** 2026-02-10
**Summary:** Added a "Sync Now" button in the dashboard header that triggers `POST /api/sync`. The button shows a spinning icon while syncing, displays success/error feedback for 5 seconds, and auto-refreshes the dashboard data on completion. New route handler at `src/routes/sync.ts`. Updated routing in `index.ts` to accept POST for `/api/sync`.

### CR-001: Implement PRD
**Priority:** P0
**Description:**
Implement prd.md. For the manual steps, check in with me and we do it together.
**Status:** Completed
**Date:** 2026-02-10
**Summary:** Full implementation of the WARP Toggle-Off Dashboard as specified in the PRD. All source files created under `src/`. Project scaffolding (`wrangler.toml`, `package.json`, `tsconfig.json`) configured. TypeScript compiles cleanly. Wrangler build succeeds. Manual setup steps (D1 database creation, secrets, migration) remain to be done with the user.
