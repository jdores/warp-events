-- WARP Toggle-Off Events table
CREATE TABLE IF NOT EXISTS warp_toggle_off_events (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  device_id     TEXT    NOT NULL,
  hostname      TEXT,
  serial_number TEXT,
  user_email    TEXT    NOT NULL,
  timestamp     TEXT    NOT NULL,
  synced_at     TEXT    NOT NULL
);

-- Deduplication key: same device + same timestamp = same event
CREATE UNIQUE INDEX IF NOT EXISTS idx_device_timestamp
  ON warp_toggle_off_events(device_id, timestamp);

-- Fast lookups by time range
CREATE INDEX IF NOT EXISTS idx_timestamp
  ON warp_toggle_off_events(timestamp);

-- Fast lookups by user
CREATE INDEX IF NOT EXISTS idx_user_email
  ON warp_toggle_off_events(user_email);
