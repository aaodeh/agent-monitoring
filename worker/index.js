const { Pool } = require('pg');

const CHECK_INTERVAL_SECONDS = Number(process.env.CHECK_INTERVAL_SECONDS ?? 10);
const DEFAULT_EXPECTED_INTERVAL_SECONDS = Number(process.env.DEFAULT_EXPECTED_INTERVAL_SECONDS ?? 30);
const DELAYED_AFTER_MISSED = Number(process.env.DELAYED_AFTER_MISSED ?? 1);
const ERROR_AFTER_MISSED = Number(process.env.ERROR_AFTER_MISSED ?? 3);

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

function deriveStatus(missedCount) {
  if (missedCount < DELAYED_AFTER_MISSED) return 'ONLINE';
  if (missedCount < ERROR_AFTER_MISSED) return 'DELAYED';
  return 'ERROR';
}

async function checkAgents() {
  const { rows } = await pool.query(
    `SELECT agent_id, liveness_status, missed_count, expected_interval_seconds, last_heartbeat_at
     FROM agents
     WHERE last_heartbeat_at IS NOT NULL`
  );

  for (const agent of rows) {
    const expectedSeconds = agent.expected_interval_seconds ?? DEFAULT_EXPECTED_INTERVAL_SECONDS;
    const elapsedSeconds = (Date.now() - new Date(agent.last_heartbeat_at).getTime()) / 1000;
    const missedCount = Math.max(0, Math.floor(elapsedSeconds / expectedSeconds));
    const newStatus = deriveStatus(missedCount);

    if (newStatus === agent.liveness_status && missedCount === agent.missed_count) {
      continue;
    }

    await pool.query(
      'UPDATE agents SET liveness_status = $1, missed_count = $2, updated_at = now() WHERE agent_id = $3',
      [newStatus, missedCount, agent.agent_id]
    );

    if (newStatus !== agent.liveness_status) {
      console.log(
        `[monitor] ${agent.agent_id}: ${agent.liveness_status} -> ${newStatus} (missed=${missedCount}, elapsed=${Math.round(
          elapsedSeconds
        )}s, expected=${expectedSeconds}s)`
      );
    }
  }
}

async function main() {
  console.log(
    `[monitor] starting: checkInterval=${CHECK_INTERVAL_SECONDS}s defaultExpected=${DEFAULT_EXPECTED_INTERVAL_SECONDS}s delayedAfter=${DELAYED_AFTER_MISSED} errorAfter=${ERROR_AFTER_MISSED}`
  );

  // Retry startup until Postgres is reachable (compose healthcheck should
  // already gate this, but this keeps the worker resilient to restarts).
  for (;;) {
    try {
      await pool.query('SELECT 1');
      break;
    } catch (err) {
      console.log('[monitor] waiting for database...', err.message);
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
  }

  setInterval(() => {
    checkAgents().catch((err) => console.error('[monitor] check failed:', err));
  }, CHECK_INTERVAL_SECONDS * 1000);

  await checkAgents();
}

main().catch((err) => {
  console.error('[monitor] fatal error:', err);
  process.exit(1);
});
