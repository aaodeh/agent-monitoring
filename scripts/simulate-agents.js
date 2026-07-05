// Optional continuous load simulator (not part of docker compose).
// Run manually with: node scripts/simulate-agents.js
//
// Sends periodic heartbeats for a handful of fake agents against the running
// API. One agent ("agent-sim-flaky") randomly skips heartbeats so you can
// watch it drift ONLINE -> DELAYED -> ERROR in the dashboard/Grafana.

const BASE_URL = process.env.API_BASE_URL ?? 'http://localhost:3000';
const INTERVAL_SECONDS = Number(process.env.SIM_INTERVAL_SECONDS ?? 10);

const AGENTS = [
  { agentId: 'agent-sim-nyc', name: 'Sim NYC', lat: 40.7128, lon: -74.006, flaky: false },
  { agentId: 'agent-sim-la', name: 'Sim LA', lat: 34.0522, lon: -118.2437, flaky: false },
  { agentId: 'agent-sim-austin', name: 'Sim Austin', lat: 30.2672, lon: -97.7431, flaky: false },
  { agentId: 'agent-sim-flaky', name: 'Sim Flaky', lat: 41.8781, lon: -87.6298, flaky: true },
];

async function sendHeartbeat(agent) {
  const res = await fetch(`${BASE_URL}/api/heartbeat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      agentId: agent.agentId,
      name: agent.name,
      lat: agent.lat,
      lon: agent.lon,
      status: 'ok',
      timestamp: new Date().toISOString(),
      expectedIntervalSeconds: INTERVAL_SECONDS,
    }),
  });
  if (!res.ok) {
    console.error(`[sim] ${agent.agentId} heartbeat failed: ${res.status}`);
  } else {
    console.log(`[sim] ${agent.agentId} heartbeat sent`);
  }
}

async function tick() {
  for (const agent of AGENTS) {
    if (agent.flaky && Math.random() < 0.5) {
      console.log(`[sim] ${agent.agentId} skipping this heartbeat (simulated flakiness)`);
      continue;
    }
    await sendHeartbeat(agent).catch((err) => console.error(`[sim] ${agent.agentId} error:`, err.message));
  }
}

console.log(`[sim] sending heartbeats to ${BASE_URL} every ${INTERVAL_SECONDS}s. Ctrl+C to stop.`);
tick();
setInterval(tick, INTERVAL_SECONDS * 1000);
