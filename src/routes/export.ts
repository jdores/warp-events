import { Env } from "../types";
import { getAllEventsByPeriod } from "../db/queries";
import { validatePeriod, VALID_PERIOD_KEYS, PERIODS } from "../utils/periods";
import { jsonError } from "../utils/response";

/**
 * GET /api/export?period={period}
 * Returns all events for the selected period as a downloadable CSV file.
 */
export async function handleExport(
  request: Request,
  env: Env
): Promise<Response> {
  const url = new URL(request.url);
  const now = new Date();

  // Validate period (required)
  const periodParam = url.searchParams.get("period");
  if (!periodParam) {
    return jsonError(
      `Missing required parameter: period. Valid values: ${[...VALID_PERIOD_KEYS].join(", ")}`,
      400
    );
  }

  const period = validatePeriod(periodParam);
  if (!period) {
    return jsonError(
      `Invalid period. Valid values: ${[...VALID_PERIOD_KEYS].join(", ")}`,
      400
    );
  }

  const events = await getAllEventsByPeriod(env.DB, period, now);

  // Build CSV
  const header = "User Email,Device ID,Hostname,Serial Number,Timestamp";
  const rows = events.map((e) =>
    [
      csvEscape(e.user_email),
      csvEscape(e.device_id),
      csvEscape(e.hostname ?? ""),
      csvEscape(e.serial_number ?? ""),
      csvEscape(e.timestamp),
    ].join(",")
  );

  const csv = [header, ...rows].join("\n");

  // Build filename: warp-toggle-off_last_7d_2026-02-10.csv
  const periodLabel = PERIODS.find((p) => p.key === period)?.label ?? period;
  const dateStr = now.toISOString().split("T")[0];
  const filename = `warp-toggle-off_${period}_${dateStr}.csv`;

  return new Response(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv;charset=UTF-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}

/**
 * Escape a value for CSV: wrap in quotes if it contains commas,
 * quotes, or newlines. Double any internal quotes.
 */
function csvEscape(value: string): string {
  if (value.includes(",") || value.includes('"') || value.includes("\n")) {
    return '"' + value.replace(/"/g, '""') + '"';
  }
  return value;
}
