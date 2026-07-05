import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { randomDemoLat, randomDemoLon } from '@/lib/geo';

interface HeartbeatPayload {
  agentId?: string;
  status?: string;
  timestamp?: string;
  name?: string;
  lat?: number;
  lon?: number;
  expectedIntervalSeconds?: number;
}

export async function POST(req: Request) {
  let body: HeartbeatPayload;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Request body must be valid JSON' }, { status: 400 });
  }

  const { agentId, status, timestamp, name, lat, lon, expectedIntervalSeconds } = body;

  if (!agentId || typeof agentId !== 'string') {
    return NextResponse.json({ error: 'agentId is required' }, { status: 400 });
  }
  if (!status || typeof status !== 'string') {
    return NextResponse.json({ error: 'status is required' }, { status: 400 });
  }
  if (!timestamp) {
    return NextResponse.json({ error: 'timestamp is required' }, { status: 400 });
  }

  const reportedAt = new Date(timestamp);
  if (Number.isNaN(reportedAt.getTime())) {
    return NextResponse.json({ error: 'timestamp is not a valid date' }, { status: 400 });
  }

  const existing = await pool.query('SELECT 1 FROM agents WHERE agent_id = $1', [agentId]);
  const isNewAgent = existing.rowCount === 0;
  const finalLat = lat ?? (isNewAgent ? randomDemoLat() : null);
  const finalLon = lon ?? (isNewAgent ? randomDemoLon() : null);

  // Single row per agent: a heartbeat overwrites it in place, no history kept.
  await pool.query(
    `INSERT INTO agents (
       agent_id, name, lat, lon, reported_status, liveness_status,
       missed_count, expected_interval_seconds, last_heartbeat_at, updated_at
     )
     VALUES ($1, $2, $3, $4, $5, 'ONLINE', 0, $6, $7, now())
     ON CONFLICT (agent_id) DO UPDATE SET
       name = COALESCE(EXCLUDED.name, agents.name),
       lat = COALESCE(EXCLUDED.lat, agents.lat),
       lon = COALESCE(EXCLUDED.lon, agents.lon),
       reported_status = EXCLUDED.reported_status,
       liveness_status = 'ONLINE',
       missed_count = 0,
       expected_interval_seconds = COALESCE(EXCLUDED.expected_interval_seconds, agents.expected_interval_seconds),
       last_heartbeat_at = EXCLUDED.last_heartbeat_at,
       updated_at = now()`,
    [agentId, name ?? null, finalLat, finalLon, status, expectedIntervalSeconds ?? null, reportedAt]
  );

  return NextResponse.json({ ok: true });
}
