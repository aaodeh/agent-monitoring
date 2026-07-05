export type LivenessStatus = 'ONLINE' | 'DELAYED' | 'ERROR' | 'UNKNOWN';

export interface Agent {
  agent_id: string;
  name: string | null;
  lat: number | null;
  lon: number | null;
  reported_status: string | null;
  liveness_status: LivenessStatus;
  missed_count: number;
  expected_interval_seconds: number | null;
  last_heartbeat_at: string | null;
  seconds_since_last_heartbeat: number | null;
}

export function statusColor(status: LivenessStatus): string {
  switch (status) {
    case 'ONLINE':
      return '#2ecc71';
    case 'DELAYED':
      return '#f1c40f';
    case 'ERROR':
      return '#e74c3c';
    default:
      return '#7f8c8d';
  }
}

export function formatAgo(seconds: number | null): string {
  if (seconds == null) return 'never';
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${s % 60}s ago`;
  const h = Math.floor(m / 60);
  return `${h}h ${m % 60}m ago`;
}
