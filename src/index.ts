import { Env } from "./types";
import { syncWarpEvents } from "./sync";
import { handleDashboard } from "./routes/dashboard";
import { handleSummary } from "./routes/summary";
import { handleEvents } from "./routes/events";
import { handleTopOffenders } from "./routes/top-offenders";
import { handleSync } from "./routes/sync";
import { handleExport } from "./routes/export";
import { jsonError } from "./utils/response";

export default {
  /**
   * HTTP request handler — serves the dashboard and JSON API routes.
   */
  async fetch(
    request: Request,
    env: Env,
    _ctx: ExecutionContext
  ): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;

    console.log(`[HTTP] ${request.method} ${path}`);

    try {
      // POST routes
      if (request.method === "POST") {
        if (path === "/api/sync") {
          return handleSync(request, env);
        }
        return jsonError("Method not allowed", 405);
      }

      // GET routes only beyond this point
      if (request.method !== "GET") {
        return jsonError("Method not allowed", 405);
      }

      // Route matching
      if (path === "/" || path === "") {
        return handleDashboard(request, env);
      }

      if (path === "/api/summary") {
        return handleSummary(request, env);
      }

      if (path === "/api/events") {
        return handleEvents(request, env);
      }

      if (path === "/api/top-offenders") {
        return handleTopOffenders(request, env);
      }

      if (path === "/api/export") {
        return handleExport(request, env);
      }

      return jsonError("Not found", 404);
    } catch (err) {
      console.error(`[HTTP] ERROR: ${err}`);
      return jsonError("Internal server error", 500);
    }
  },

  /**
   * Scheduled (cron) handler — syncs WARP toggle-off events from DEX API.
   */
  async scheduled(
    _controller: ScheduledController,
    env: Env,
    ctx: ExecutionContext
  ): Promise<void> {
    ctx.waitUntil(syncWarpEvents(env));
  },
} satisfies ExportedHandler<Env>;
