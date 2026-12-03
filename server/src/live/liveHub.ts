import type { Server } from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import type { Collector } from '../collector/collector.js';
import type { RiotClient } from '../riot/riotClient.js';
import { parseTier } from '../routes/parseTier.js';
import { getHistory, getHourlyProfile, getLiveIndex, getTierSummaries } from '../services/indexService.js';
import { buildStatus } from '../services/status.js';
import { onDataChanged } from './dataEvents.js';

const PATH = '/api/live';
const THROTTLE_MS = 5_000; // at most one push every 5s, even while the backfill stores a game per second
const TICK_MS = 60_000; // sliding windows move with time: push at least once a minute
const HEAVY_TTL_MS = 60_000; // charts barely change between two pushes: recompute them at most once a minute
const PING_MS = 30_000; // keep the connection alive through proxies, and drop dead clients
const HISTORY_HOURS = 48;

type Heavy = { at: number; history: unknown; hourly: unknown };

/**
 * Pushes everything a page shows over a WebSocket: on connect, after new games, and once a minute.
 * A page picks its tier with `?tier=GOLD` on connect, then `{"type":"subscribe","tier":"GOLD"}`.
 */
export class LiveHub {
  private readonly clients = new Map<WebSocket, string | undefined>();
  private readonly alive = new WeakSet<WebSocket>();
  private readonly heavy = new Map<string, Heavy>();
  private pending: NodeJS.Timeout | null = null;

  constructor(
    server: Server,
    private readonly collector: Collector | null,
    private readonly riot: RiotClient | null,
  ) {
    const wss = new WebSocketServer({ server, path: PATH });
    wss.on('connection', (ws, req) => {
      const tier = parseTier(new URL(req.url ?? '', 'http://x').searchParams.get('tier'));
      this.clients.set(ws, tier);
      this.alive.add(ws);
      ws.on('pong', () => this.alive.add(ws));
      ws.on('message', (raw) => this.onMessage(ws, raw.toString()));
      ws.on('close', () => this.clients.delete(ws));
      this.send(ws, this.snapshot(tier, this.status()));
    });

    onDataChanged(() => this.schedule());
    setInterval(() => this.broadcast(), TICK_MS).unref();
    setInterval(() => this.pingAll(), PING_MS).unref();
  }

  private onMessage(ws: WebSocket, raw: string) {
    try {
      const msg = JSON.parse(raw) as { type?: string; tier?: string };
      if (msg.type !== 'subscribe') return;
      const tier = parseTier(msg.tier);
      this.clients.set(ws, tier);
      this.send(ws, this.snapshot(tier, this.status()));
    } catch {
      // Ignore malformed messages.
    }
  }

  /** Throttle: the first change schedules a push, later ones join it. */
  private schedule() {
    if (this.pending) return;
    this.pending = setTimeout(() => {
      this.pending = null;
      this.broadcast();
    }, THROTTLE_MS);
  }

  /** One computation per subscribed tier, shared by every page on that tier. */
  private broadcast() {
    if (this.clients.size === 0) return;
    const status = this.status();
    const byTier = new Map<string | undefined, string>();
    for (const [ws, tier] of this.clients) {
      if (!byTier.has(tier)) byTier.set(tier, this.snapshot(tier, status));
      this.send(ws, byTier.get(tier)!);
    }
  }

  private snapshot(tier: string | undefined, status: unknown) {
    const key = tier ?? 'ALL';
    let heavy = this.heavy.get(key);
    if (!heavy || Date.now() - heavy.at > HEAVY_TTL_MS) {
      heavy = { at: Date.now(), history: getHistory(HISTORY_HOURS, 30, tier), hourly: getHourlyProfile(tier) };
      this.heavy.set(key, heavy);
    }
    return JSON.stringify({
      type: 'snapshot',
      tier: key,
      index: getLiveIndex(tier),
      tiers: getTierSummaries(),
      history: heavy.history,
      hourly: heavy.hourly,
      status,
    });
  }

  private status() {
    return buildStatus(this.collector, this.riot);
  }

  private send(ws: WebSocket, data: string) {
    if (ws.readyState === WebSocket.OPEN) ws.send(data);
  }

  private pingAll() {
    for (const ws of this.clients.keys()) {
      if (!this.alive.has(ws)) {
        ws.terminate();
        this.clients.delete(ws);
        continue;
      }
      this.alive.delete(ws);
      ws.ping();
    }
  }
}
