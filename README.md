# Agent Monitoring

Containerized system for monitoring remote agents on a map: an agent sends a heartbeat
(`agentId`, `status`, `timestamp`) to a Next.js API, which upserts a single row per agent
in Postgres — no heartbeat history is kept, just the latest state. A separate worker
service polls that table and derives a liveness status per agent based on how long it's
been since its last heartbeat:

- **ONLINE** — heartbeat arrived within its expected interval
- **DELAYED** — missed 1–2 expected heartbeats
- **ERROR** — missed 3+ expected heartbeats

The Next.js app also serves a live dashboard (map + status table). Grafana is included
as a secondary dashboard (map, stat counts, status table) reading directly from the same
`agents` table.

## Stack

| Container | Purpose |
|---|---|
| `db` | Postgres 16 — single `agents` table, one row per agent |
| `api` | Next.js app — `POST /api/heartbeat`, `GET /api/agents`, map/table dashboard |
| `worker` | Node script — polls `agents` on an interval, flips liveness status |
| `grafana` | Pre-provisioned dashboard over the same Postgres data |

## Running it

Start everything (build images the first time, or after a code change):

```bash
cp .env.example .env   # first time only
docker compose up -d --build
```

Just start it again later, without rebuilding (faster, keeps existing containers):

```bash
docker compose up -d
```

Stop everything (data in Postgres/Grafana is preserved in their volumes):

```bash
docker compose down
```

Stop AND wipe all data (fresh slate — agents, Grafana settings, everything):

```bash
docker compose down -v
```

Once running:

- Dashboard: http://localhost:3000
- Grafana: http://localhost:3001 (default admin/admin, see `.env`)
- Postgres: localhost:5432 (for local inspection with any SQL client — see
  [Viewing the database](#viewing-the-database) below)

All ports, database credentials, and monitor thresholds are controlled via `.env`
(see `.env.example` for the full list). If you change `POSTGRES_USER` /
`POSTGRES_PASSWORD` / `POSTGRES_DB`, also update
[grafana/provisioning/datasources/datasource.yml](grafana/provisioning/datasources/datasource.yml),
since Grafana's provisioning files aren't interpolated from `.env`.

## Heartbeat API

```
POST /api/heartbeat
Content-Type: application/json

{
  "agentId": "agent-001",      // required
  "status": "ok",              // required — free-form, self-reported by the agent
  "timestamp": "2026-07-05T12:00:00Z", // required
  "name": "NYC Edge Node",     // optional, shown in the UI
  "lat": 40.7128,              // optional — omit and the server assigns a random
  "lon": -74.0060,             //   demo location on first heartbeat, for map testing
  "expectedIntervalSeconds": 30 // optional per-agent override of the default cadence
}
```

Example with curl:

```bash
curl -X POST http://localhost:3000/api/heartbeat \
  -H "Content-Type: application/json" \
  -d '{
    "agentId": "agent-001",
    "status": "ok",
    "timestamp": "2026-07-05T12:00:00Z",
    "lat": 40.7128,
    "lon": -74.0060
  }'
```

Every heartbeat overwrites that agent's single row: liveness status resets to `ONLINE`,
missed count resets to zero. `status` (the agent's self-report, e.g. `ok` / `degraded`)
is stored and displayed separately from `liveness_status` (the server-derived liveness
state) — a heartbeat that reports `status: "degraded"` still counts as the agent being
alive.

`GET /api/agents` returns all known agents (one row each) with their current liveness
status, last heartbeat time, and seconds since last heartbeat, for the dashboard and
Grafana.

## Viewing the database

Quickest, no extra install — open a `psql` shell inside the running `db` container:

```bash
docker exec -it agent-monitoring-db-1 psql -U agent_user -d agent_monitoring
```

Then e.g. `SELECT * FROM agents;`, `\dt` to list tables, `\q` to quit. Or run a single
query without an interactive shell:

```bash
docker exec agent-monitoring-db-1 psql -U agent_user -d agent_monitoring -c "SELECT * FROM agents;"
```

To use a GUI client instead (pgAdmin, DBeaver, TablePlus, etc.), connect to
`localhost:5432` using the `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` values
from your `.env` (defaults: `agent_user` / `agent_pass` / `agent_monitoring`).

## Testing with the REST Client extension

Two `.http` files are in [rest-client/](rest-client/):

- [heartbeats.http](rest-client/heartbeats.http) — one-off heartbeats for a few agents,
  plus a couple of intentionally invalid requests to see validation errors.
- [simulate-missed-heartbeats.http](rest-client/simulate-missed-heartbeats.http) — register
  one agent, then stop sending its heartbeat and watch it drift
  `ONLINE -> DELAYED -> ERROR` in the dashboard.

Open either file in VS Code with the REST Client extension installed and click
"Send Request" above any block (requires `docker compose up` running first).

For a continuously running load instead of one-off requests, there's also
[scripts/simulate-agents.js](scripts/simulate-agents.js) (plain Node, not part of
`docker compose`):

```bash
node scripts/simulate-agents.js
```

It sends heartbeats for a few fake agents every 10s, with one agent randomly skipping
heartbeats so you can watch the liveness status change live.

## Monitor thresholds

Configured via environment variables (see `.env.example`):

- `CHECK_INTERVAL_SECONDS` — how often the worker scans the `agents` table (default 10s)
- `DEFAULT_EXPECTED_INTERVAL_SECONDS` — expected heartbeat cadence for agents that didn't
  specify their own `expectedIntervalSeconds` (default 30s)
- `DELAYED_AFTER_MISSED` — missed-interval count that triggers `DELAYED` (default 1)
- `ERROR_AFTER_MISSED` — missed-interval count that triggers `ERROR` (default 3)
