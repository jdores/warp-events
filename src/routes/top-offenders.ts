import { Env } from "../types";
import { getTopOffenders } from "../db/queries";
import { validatePeriod, VALID_PERIOD_KEYS } from "../utils/periods";
import { jsonResponse, jsonError } from "../utils/response";

const DEFAULT_PERIOD = "last_30d" as const;

export async function handleTopOffenders(
  request: Request,
  env: Env
): Promise<Response> {
  const url = new URL(request.url);
  const periodParam = url.searchParams.get("period");
  const now = new Date();

  // Use default if not provided
  const period = periodParam
    ? validatePeriod(periodParam)
    : DEFAULT_PERIOD;

  if (!period) {
    return jsonError(
      `Invalid period. Valid values: ${[...VALID_PERIOD_KEYS].join(", ")}`,
      400
    );
  }

  const offenders = await getTopOffenders(env.DB, period, now);

  return jsonResponse({
    offenders,
    period,
  });
}
