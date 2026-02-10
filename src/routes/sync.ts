import { Env } from "../types";
import { syncWarpEvents } from "../sync";
import { jsonResponse, jsonError } from "../utils/response";

/**
 * POST /api/sync — triggers an on-demand data sync from the DEX API.
 * Runs the same logic as the cron handler but returns a JSON response
 * so the UI can show feedback.
 */
export async function handleSync(
  _request: Request,
  env: Env
): Promise<Response> {
  console.log("[HTTP] On-demand sync triggered");

  try {
    await syncWarpEvents(env);
    return jsonResponse({ message: "Sync completed successfully" });
  } catch (err) {
    console.error(`[HTTP] ERROR: On-demand sync failed — ${err}`);
    return jsonError("Sync failed. Check worker logs for details.", 500);
  }
}
