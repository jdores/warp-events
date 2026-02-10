import { Env } from "../types";
import { getSummary, getCountForPeriod } from "../db/queries";
import { validatePeriod, VALID_PERIOD_KEYS } from "../utils/periods";
import { jsonResponse, jsonError } from "../utils/response";

export async function handleSummary(
  request: Request,
  env: Env
): Promise<Response> {
  const url = new URL(request.url);
  const periodParam = url.searchParams.get("period");
  const now = new Date();

  // If no period specified, return all
  if (!periodParam) {
    const summary = await getSummary(env.DB, now);
    return jsonResponse(summary);
  }

  // Validate period
  const period = validatePeriod(periodParam);
  if (!period) {
    return jsonError(
      `Invalid period. Valid values: ${[...VALID_PERIOD_KEYS].join(", ")}`,
      400
    );
  }

  const count = await getCountForPeriod(env.DB, period, now);
  return jsonResponse({ [period]: count });
}
