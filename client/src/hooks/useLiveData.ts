import { useEffect, useRef, useState } from 'react';
import type { HistoryPoint, HourlyPoint, LiveIndex, Status, TierFilter, TierSummary } from '../api/types';

export interface LiveData {
  index: LiveIndex | null;
  tiers: TierSummary[] | null;
  history: HistoryPoint[] | null;
  hourly: HourlyPoint[] | null;
  status: Status | null;
}

const EMPTY: LiveData = { index: null, tiers: null, history: null, hourly: null, status: null };
const liveUrl = (tier: TierFilter) =>
  `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/live?tier=${tier}`;

/**
 * Everything the page shows, pushed by the server over a WebSocket (on connect, after new games,
 * once a minute). Changing tier re-subscribes on the same connection; drops reconnect with backoff.
 */
export function useLiveData(tier: TierFilter): LiveData {
  const [data, setData] = useState<LiveData>(EMPTY);
  const socket = useRef<WebSocket | null>(null);
  const tierRef = useRef(tier);

  useEffect(() => {
    let closed = false;
    let retryMs = 1_000;
    let retryTimer: ReturnType<typeof setTimeout>;

    const connect = () => {
      const ws = new WebSocket(liveUrl(tierRef.current));
      socket.current = ws;
      ws.onopen = () => (retryMs = 1_000);
      ws.onmessage = (event) => {
        const msg = JSON.parse(event.data as string);
        // Ignore a snapshot for a tier the page just left.
        if (msg.type !== 'snapshot' || msg.tier !== tierRef.current) return;
        setData({ index: msg.index, tiers: msg.tiers, history: msg.history, hourly: msg.hourly, status: msg.status });
      };
      ws.onclose = () => {
        if (closed) return;
        retryTimer = setTimeout(connect, retryMs);
        retryMs = Math.min(retryMs * 2, 30_000);
      };
    };
    connect();

    return () => {
      closed = true;
      clearTimeout(retryTimer);
      socket.current?.close();
    };
  }, []);

  useEffect(() => {
    tierRef.current = tier;
    const ws = socket.current;
    if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'subscribe', tier }));
  }, [tier]);

  return data;
}
