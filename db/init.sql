-- One row per agent: latest reported status and derived liveness status.
-- A heartbeat overwrites this row in place; no separate history table.
CREATE TABLE IF NOT EXISTS agents (
  agent_id TEXT PRIMARY KEY,
  name TEXT,
  lat DOUBLE PRECISION,
  lon DOUBLE PRECISION,
  reported_status TEXT,
  liveness_status TEXT NOT NULL DEFAULT 'UNKNOWN',
  missed_count INTEGER NOT NULL DEFAULT 0,
  expected_interval_seconds INTEGER,
  last_heartbeat_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
