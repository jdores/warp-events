import { Env, DexApiResponse, DexWarpChangeEvent } from "./types";
import { insertEvents, deleteOldEvents } from "./db/queries";

const DEX_API_BASE = "https://api.cloudflare.com/client/v4/accounts";
const PER_PAGE = 50; // DEX API max per_page
const OVERLAP_HOURS = 2; // Fetch events from 2h ago to cover gaps between runs

/**
 * Main sync function called by the scheduled (cron) handler.
 * 1. Fetches toggle-off events from the DEX API (paginated)
 * 2. Inserts new events into D1 (deduplicates via INSERT OR IGNORE)
 * 3. Deletes events older than 30 days
 */
export async function syncWarpEvents(env: Env): Promise<void> {
  console.log("[SYNC] Starting WARP toggle-off event sync");

  const now = new Date();
  const from = new Date(now);
  from.setUTCHours(from.getUTCHours() - OVERLAP_HOURS);

  const fromISO = from.toISOString();
  const toISO = now.toISOString();

  console.log(`[SYNC] Fetching events from ${fromISO} to ${toISO}`);

  // 1. Fetch all toggle-off events from the DEX API with pagination
  let page = 1;
  let totalFetched = 0;
  let totalInserted = 0;
  let hasMore = true;

  while (hasMore) {
    const url = buildDexApiUrl(env.CLOUDFLARE_ACCOUNT_ID, {
      from: fromISO,
      to: toISO,
      page,
      per_page: PER_PAGE,
      type: "toggle",
      toggle: "off",
      sort_order: "DESC",
    });

    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${env.CLOUDFLARE_API_TOKEN}`,
        "Content-Type": "application/json",
      },
    });

    if (!response.ok) {
      const status = response.status;
      const body = await response.text();
      console.error(
        `[SYNC] ERROR: DEX API returned ${status} — ${body.substring(0, 500)}`
      );
      if (status === 403) {
        console.error("[SYNC] ERROR: API returned 403 — check token permissions");
      }
      return; // Abort sync; next run will retry
    }

    let data: DexApiResponse;
    try {
      data = await response.json<DexApiResponse>();
    } catch {
      console.error("[SYNC] ERROR: Failed to parse DEX API response as JSON");
      return;
    }

    if (!data.success) {
      const errMsg = data.errors?.map((e) => e.message).join(", ") || "unknown";
      console.error(`[SYNC] ERROR: DEX API returned success=false — ${errMsg}`);
      return;
    }

    if (!Array.isArray(data.result)) {
      console.error("[SYNC] ERROR: unexpected response shape — result is not an array");
      return;
    }

    const events = data.result;
    totalFetched += events.length;

    console.log(
      `[SYNC] Page ${page}: fetched ${events.length} events (total so far: ${totalFetched})`
    );

    // Filter and validate events before inserting
    const validEvents = events
      .filter((e): e is DexWarpChangeEvent & { device_id: string; user_email: string; timestamp: string } => {
        if (!e.device_id || !e.user_email || !e.timestamp) {
          console.error("[SYNC] WARNING: Skipping event with missing required fields", JSON.stringify(e));
          return false;
        }
        return true;
      })
      .map((e) => ({
        device_id: e.device_id,
        hostname: e.hostname ?? null,
        serial_number: e.serial_number ?? null,
        user_email: e.user_email,
        timestamp: e.timestamp,
      }));

    // 2. Insert into D1
    if (validEvents.length > 0) {
      try {
        const inserted = await insertEvents(env.DB, validEvents);
        totalInserted += inserted;
      } catch (err) {
        console.error(`[SYNC] ERROR: D1 insert failed — ${err}`);
        // Continue to next page rather than aborting entirely
      }
    }

    // Check if there are more pages
    const totalCount = data.result_info?.total_count ?? 0;
    const fetchedSoFar = page * PER_PAGE;
    hasMore = fetchedSoFar < totalCount;
    page++;
  }

  console.log(
    `[SYNC] Fetch complete. Total fetched: ${totalFetched}, inserted: ${totalInserted}`
  );

  // 3. Delete old events (> 30 days)
  try {
    const deleted = await deleteOldEvents(env.DB);
    if (deleted > 0) {
      console.log(`[SYNC] Deleted ${deleted} events older than 30 days`);
    }
  } catch (err) {
    console.error(`[SYNC] ERROR: Failed to delete old events — ${err}`);
  }

  console.log("[SYNC] Sync complete");
}

/**
 * Builds the DEX API URL with query parameters.
 */
function buildDexApiUrl(
  accountId: string,
  params: {
    from: string;
    to: string;
    page: number;
    per_page: number;
    type: string;
    toggle: string;
    sort_order: string;
  }
): string {
  const url = new URL(
    `${DEX_API_BASE}/${accountId}/dex/warp-change-events`
  );
  url.searchParams.set("from", params.from);
  url.searchParams.set("to", params.to);
  url.searchParams.set("page", String(params.page));
  url.searchParams.set("per_page", String(params.per_page));
  url.searchParams.set("type", params.type);
  url.searchParams.set("toggle", params.toggle);
  url.searchParams.set("sort_order", params.sort_order);
  return url.toString();
}
