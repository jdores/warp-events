import { Env, PeriodKey } from "../types";
import { getSummary, getEventsByPeriod, getTopOffenders } from "../db/queries";
import { renderDashboard } from "../templates/dashboard";
import { htmlResponse } from "../utils/response";

const DEFAULT_PERIOD: PeriodKey = "last_24h";
const DEFAULT_PER_PAGE = 25;

export async function handleDashboard(
  _request: Request,
  env: Env
): Promise<Response> {
  const now = new Date();

  // Fetch all data needed for initial render in parallel
  const [summary, eventsResult, topOffenders] = await Promise.all([
    getSummary(env.DB, now),
    getEventsByPeriod(env.DB, DEFAULT_PERIOD, now, 1, DEFAULT_PER_PAGE),
    getTopOffenders(env.DB, DEFAULT_PERIOD, now),
  ]);

  const html = renderDashboard({
    summary,
    events: eventsResult.events,
    pagination: {
      page: 1,
      per_page: DEFAULT_PER_PAGE,
      total_count: eventsResult.totalCount,
      total_pages: Math.ceil(eventsResult.totalCount / DEFAULT_PER_PAGE),
    },
    topOffenders,
    currentPeriod: DEFAULT_PERIOD,
  });

  return htmlResponse(html);
}
