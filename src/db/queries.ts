import { WarpToggleOffEvent, PeriodKey } from "../types";
import { getPeriodStartISO, PERIODS } from "../utils/periods";

/**
 * Insert a toggle-off event. Uses INSERT OR IGNORE to skip duplicates
 * (device_id + timestamp unique constraint).
 */
export async function insertEvent(
  db: D1Database,
  event: {
    device_id: string;
    hostname: string | null;
    serial_number: string | null;
    user_email: string;
    timestamp: string;
  }
): Promise<void> {
  await db
    .prepare(
      `INSERT OR IGNORE INTO warp_toggle_off_events
       (device_id, hostname, serial_number, user_email, timestamp, synced_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .bind(
      event.device_id,
      event.hostname,
      event.serial_number,
      event.user_email,
      event.timestamp,
      new Date().toISOString()
    )
    .run();
}

/**
 * Batch insert multiple events in a single transaction.
 */
export async function insertEvents(
  db: D1Database,
  events: Array<{
    device_id: string;
    hostname: string | null;
    serial_number: string | null;
    user_email: string;
    timestamp: string;
  }>
): Promise<number> {
  if (events.length === 0) return 0;

  const syncedAt = new Date().toISOString();
  const stmt = db.prepare(
    `INSERT OR IGNORE INTO warp_toggle_off_events
     (device_id, hostname, serial_number, user_email, timestamp, synced_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  );

  const batch = events.map((e) =>
    stmt.bind(
      e.device_id,
      e.hostname,
      e.serial_number,
      e.user_email,
      e.timestamp,
      syncedAt
    )
  );

  const results = await db.batch(batch);
  // Count how many rows were actually inserted (not ignored)
  let inserted = 0;
  for (const r of results) {
    if (r.meta.changes > 0) inserted++;
  }
  return inserted;
}

/**
 * Get event count for a single period.
 */
export async function getCountForPeriod(
  db: D1Database,
  period: PeriodKey,
  now: Date
): Promise<number> {
  const start = getPeriodStartISO(period, now);
  const result = await db
    .prepare(
      `SELECT COUNT(*) as count FROM warp_toggle_off_events
       WHERE timestamp >= ?`
    )
    .bind(start)
    .first<{ count: number }>();
  return result?.count ?? 0;
}

/**
 * Get event counts for all periods.
 */
export async function getSummary(
  db: D1Database,
  now: Date
): Promise<Record<string, number>> {
  const summary: Record<string, number> = {};
  // Run all count queries in a batch for efficiency
  const stmts = PERIODS.map((p) => {
    const start = getPeriodStartISO(p.key, now);
    return db
      .prepare(
        `SELECT COUNT(*) as count FROM warp_toggle_off_events
         WHERE timestamp >= ?`
      )
      .bind(start);
  });

  const results = await db.batch(stmts);
  PERIODS.forEach((p, i) => {
    const row = results[i].results[0] as { count: number } | undefined;
    summary[p.key] = row?.count ?? 0;
  });

  return summary;
}

/**
 * Get paginated events for a period, newest first.
 */
export async function getEventsByPeriod(
  db: D1Database,
  period: PeriodKey,
  now: Date,
  page: number,
  perPage: number
): Promise<{
  events: Omit<WarpToggleOffEvent, "synced_at">[];
  totalCount: number;
}> {
  const start = getPeriodStartISO(period, now);
  const offset = (page - 1) * perPage;

  // Get total count
  const countResult = await db
    .prepare(
      `SELECT COUNT(*) as count FROM warp_toggle_off_events
       WHERE timestamp >= ?`
    )
    .bind(start)
    .first<{ count: number }>();
  const totalCount = countResult?.count ?? 0;

  // Get page of results
  const { results } = await db
    .prepare(
      `SELECT id, device_id, hostname, serial_number, user_email, timestamp
       FROM warp_toggle_off_events
       WHERE timestamp >= ?
       ORDER BY timestamp DESC
       LIMIT ? OFFSET ?`
    )
    .bind(start, perPage, offset)
    .all<Omit<WarpToggleOffEvent, "synced_at">>();

  return { events: results ?? [], totalCount };
}

/**
 * Get all events for a period (no pagination), newest first.
 * Used for CSV export.
 */
export async function getAllEventsByPeriod(
  db: D1Database,
  period: PeriodKey,
  now: Date
): Promise<Omit<WarpToggleOffEvent, "synced_at">[]> {
  const start = getPeriodStartISO(period, now);

  const { results } = await db
    .prepare(
      `SELECT id, device_id, hostname, serial_number, user_email, timestamp
       FROM warp_toggle_off_events
       WHERE timestamp >= ?
       ORDER BY timestamp DESC`
    )
    .bind(start)
    .all<Omit<WarpToggleOffEvent, "synced_at">>();

  return results ?? [];
}

/**
 * Get top N users by toggle-off event count for a period.
 */
export async function getTopOffenders(
  db: D1Database,
  period: PeriodKey,
  now: Date,
  limit = 5
): Promise<Array<{ user_email: string; event_count: number }>> {
  const start = getPeriodStartISO(period, now);

  const { results } = await db
    .prepare(
      `SELECT user_email, COUNT(*) as event_count
       FROM warp_toggle_off_events
       WHERE timestamp >= ?
       GROUP BY user_email
       ORDER BY event_count DESC
       LIMIT ?`
    )
    .bind(start, limit)
    .all<{ user_email: string; event_count: number }>();

  return results ?? [];
}

/**
 * Delete events older than 30 days. Returns the number of deleted rows.
 */
export async function deleteOldEvents(db: D1Database): Promise<number> {
  const cutoff = new Date();
  cutoff.setUTCDate(cutoff.getUTCDate() - 30);

  const result = await db
    .prepare(
      `DELETE FROM warp_toggle_off_events WHERE timestamp < ?`
    )
    .bind(cutoff.toISOString())
    .run();

  return result.meta.changes;
}
