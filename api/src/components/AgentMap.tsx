'use client';

import { useEffect, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Agent, statusColor, formatAgo } from '@/lib/types';

const DARK_BASEMAP_STYLE = 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json';

function markerElement(agent: Agent): HTMLDivElement {
  const el = document.createElement('div');
  el.className = `agent-marker agent-marker--${agent.liveness_status.toLowerCase()}`;
  el.innerHTML = '<span class="agent-marker__pulse"></span><span class="agent-marker__dot"></span>';
  el.style.setProperty('--marker-color', statusColor(agent.liveness_status));
  return el;
}

function popupHtml(agent: Agent): string {
  return `
    <div class="agent-popup">
      <div class="agent-popup__title">${agent.name || agent.agent_id}</div>
      <div class="agent-popup__row">
        <span class="agent-popup__dot" style="background:${statusColor(agent.liveness_status)}"></span>
        ${agent.liveness_status}
      </div>
      <div class="agent-popup__row">Reported: ${agent.reported_status ?? '—'}</div>
      <div class="agent-popup__row">Last heartbeat: ${formatAgo(agent.seconds_since_last_heartbeat)}</div>
      <div class="agent-popup__row">Missed: ${agent.missed_count}</div>
    </div>
  `;
}

export default function AgentMap({ agents }: { agents: Agent[] }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<Map<string, maplibregl.Marker>>(new Map());

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    mapRef.current = new maplibregl.Map({
      container: containerRef.current,
      style: DARK_BASEMAP_STYLE,
      center: [-98.5, 39.8],
      zoom: 3.4,
    });
    mapRef.current.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');

    return () => {
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const withLocation = agents.filter((a) => a.lat != null && a.lon != null);
    const seen = new Set<string>();

    for (const agent of withLocation) {
      seen.add(agent.agent_id);
      const existing = markersRef.current.get(agent.agent_id);

      if (existing) {
        existing.setLngLat([agent.lon as number, agent.lat as number]);
        const el = existing.getElement();
        el.className = `agent-marker agent-marker--${agent.liveness_status.toLowerCase()}`;
        el.style.setProperty('--marker-color', statusColor(agent.liveness_status));
        existing.getPopup()?.setHTML(popupHtml(agent));
      } else {
        const popup = new maplibregl.Popup({ offset: 16, closeButton: false });
        popup.setHTML(popupHtml(agent));
        const marker = new maplibregl.Marker({ element: markerElement(agent) })
          .setLngLat([agent.lon as number, agent.lat as number])
          .setPopup(popup)
          .addTo(map);
        markersRef.current.set(agent.agent_id, marker);
      }
    }

    for (const [agentId, marker] of markersRef.current.entries()) {
      if (!seen.has(agentId)) {
        marker.remove();
        markersRef.current.delete(agentId);
      }
    }
  }, [agents]);

  return <div ref={containerRef} className="agent-map" />;
}
