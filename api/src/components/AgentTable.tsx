'use client';

import { Agent, statusColor, formatAgo } from '@/lib/types';

export default function AgentTable({ agents }: { agents: Agent[] }) {
  return (
    <table className="agent-table">
      <thead>
        <tr>
          <th>Agent</th>
          <th>Status</th>
          <th>Last Heartbeat</th>
        </tr>
      </thead>
      <tbody>
        {agents.map((agent) => {
          const color = statusColor(agent.liveness_status);
          return (
            <tr key={agent.agent_id}>
              <td>{agent.name || agent.agent_id}</td>
              <td>
                <span className="status-badge" style={{ color }}>
                  <span className="status-badge__dot" style={{ background: color }} />
                  {agent.liveness_status}
                </span>
              </td>
              <td>{formatAgo(agent.seconds_since_last_heartbeat)}</td>
            </tr>
          );
        })}
        {agents.length === 0 && (
          <tr>
            <td colSpan={3} style={{ padding: 8, opacity: 0.6 }}>
              No agents have reported yet.
            </td>
          </tr>
        )}
      </tbody>
    </table>
  );
}
