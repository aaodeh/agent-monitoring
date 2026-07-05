import { NextResponse } from 'next/server';
import pool from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  const { rows } = await pool.query(`
    SELECT
      agent_id,
      name,
      lat,
      lon,
      reported_status,
      liveness_status,
      missed_count,
      expected_interval_seconds,
      last_heartbeat_at,
      EXTRACT(EPOCH FROM (now() - last_heartbeat_at)) AS seconds_since_last_heartbeat
    FROM agents
    ORDER BY agent_id
  `);

  return NextResponse.json({ agents: rows });
}
