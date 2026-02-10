import { PeriodKey } from "../types";

export interface PeriodDefinition {
  key: PeriodKey;
  label: string;
  group: "rolling" | "calendar";
}

export const PERIODS: PeriodDefinition[] = [
  { key: "last_24h", label: "Last 24h", group: "rolling" },
  { key: "last_7d", label: "Last 7 days", group: "rolling" },
  { key: "last_15d", label: "Last 15 days", group: "rolling" },
  { key: "last_30d", label: "Last 30 days", group: "rolling" },
  { key: "today", label: "Today", group: "calendar" },
  { key: "this_week", label: "This week", group: "calendar" },
  { key: "this_month", label: "This month", group: "calendar" },
];

export const VALID_PERIOD_KEYS = new Set<string>(
  PERIODS.map((p) => p.key)
);

/**
 * Returns the UTC ISO 8601 start timestamp for a given period.
 * The end is always "now" (passed in to keep functions pure).
 */
export function getPeriodStartISO(period: PeriodKey, now: Date): string {
  const start = new Date(now);

  switch (period) {
    case "last_24h":
      start.setUTCHours(start.getUTCHours() - 24);
      break;
    case "last_7d":
      start.setUTCDate(start.getUTCDate() - 7);
      break;
    case "last_15d":
      start.setUTCDate(start.getUTCDate() - 15);
      break;
    case "last_30d":
      start.setUTCDate(start.getUTCDate() - 30);
      break;
    case "today":
      start.setUTCHours(0, 0, 0, 0);
      break;
    case "this_week": {
      // Monday-based week
      const day = start.getUTCDay(); // 0=Sun, 1=Mon, ...
      const diff = day === 0 ? 6 : day - 1; // days since Monday
      start.setUTCDate(start.getUTCDate() - diff);
      start.setUTCHours(0, 0, 0, 0);
      break;
    }
    case "this_month":
      start.setUTCDate(1);
      start.setUTCHours(0, 0, 0, 0);
      break;
  }

  return start.toISOString();
}

/**
 * Validates a period key string. Returns the typed key or null.
 */
export function validatePeriod(value: string | null): PeriodKey | null {
  if (value && VALID_PERIOD_KEYS.has(value)) {
    return value as PeriodKey;
  }
  return null;
}
