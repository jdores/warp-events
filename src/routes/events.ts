import { Env } from "../types";
import { getEventsByPeriod } from "../db/queries";
import { validatePeriod, VALID_PERIOD_KEYS } from "../utils/periods";
import { jsonResponse, jsonError } from "../utils/response";

const DEFAULT_PAGE = 1;
const DEFAULT_PER_PAGE = 25;
const MAX_PER_PAGE = 100;

export async function handleEvents(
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

  // Parse pagination params with defaults and clamping
  let page = parseInt(url.searchParams.get("page") ?? "", 10);
  if (isNaN(page) || page < 1) page = DEFAULT_PAGE;

  let perPage = parseInt(url.searchParams.get("per_page") ?? "", 10);
  if (isNaN(perPage) || perPage < 1) perPage = DEFAULT_PER_PAGE;
  if (perPage > MAX_PER_PAGE) perPage = MAX_PER_PAGE;

  const { events, totalCount } = await getEventsByPeriod(
    env.DB,
    period,
    now,
    page,
    perPage
  );

  return jsonResponse({
    events,
    pagination: {
      page,
      per_page: perPage,
      total_count: totalCount,
      total_pages: Math.ceil(totalCount / perPage),
    },
  });
}
