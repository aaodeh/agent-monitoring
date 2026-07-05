'use client';

import { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { Agent } from '@/lib/types';
import AgentTable from '@/components/AgentTable';

const AgentMap = dynamic(() => import('@/components/AgentMap'), { ssr: false });

const POLL_INTERVAL_MS = 5000;

function StatCard({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="stat-card">
      <div className="stat-card__value" style={{ color }}>
        {value}
      </div>
      <div className="stat-card__label">{label}</div>
    </div>
  );
}

export default function Home() {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const res = await fetch('/api/agents', { cache: 'no-store' });
        if (!res.ok) throw new Error(`Request failed: ${res.status}`);
        const data = await res.json();
        if (!cancelled) {
          setAgents(data.agents);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) setError((err as Error).message);
      }
    }

    load();
    const interval = setInterval(load, POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  const stats = useMemo(
    () => ({
      total: agents.length,
      delayed: agents.filter((a) => a.liveness_status === 'DELAYED').length,
      error: agents.filter((a) => a.liveness_status === 'ERROR').length,
    }),
    [agents]
  );

  return (
    <main className="page">
      <div className="page__header">
        <h1 className="page__title">Agent Monitoring</h1>
        <p className="page__subtitle">
          Live agent locations and heartbeat health, refreshed every {POLL_INTERVAL_MS / 1000}s.
        </p>
        {error && <p className="page__error">Failed to load agents: {error}</p>}
      </div>

      <div className="stat-grid">
        <StatCard label="Total Agents" value={stats.total} color="#5aa9ff" />
        <StatCard label="Agents Delayed" value={stats.delayed} color="var(--delayed)" />
        <StatCard label="Agents Failing" value={stats.error} color="var(--error)" />
      </div>

      <div className="dashboard-grid">
        <div className="panel-card">
          <div className="panel-card__title">Agent Locations</div>
          <AgentMap agents={agents} />
        </div>
        <div className="panel-card">
          <div className="panel-card__title">Agent Status</div>
          <AgentTable agents={agents} />
        </div>
      </div>
    </main>
  );
}
