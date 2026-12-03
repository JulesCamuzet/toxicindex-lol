import { Router } from 'express';
import type { Collector } from '../collector/collector.js';
import type { RiotClient } from '../riot/riotClient.js';
import { parseTier } from './parseTier.js';
import { buildStatus } from '../services/status.js';
import { getHistory, getHourlyProfile, getLiveIndex, getTierSummaries } from '../services/indexService.js';


export function createApiRouter(collector: Collector | null, riot: RiotClient | null) {
  const router = Router();

  router.get('/index', (req, res) => {
    res.json(getLiveIndex(parseTier(req.query.tier)));
  });

  router.get('/tiers', (_req, res) => {
    res.json(getTierSummaries());
  });

  router.get('/history', (req, res) => {
    const hours = Math.min(Number(req.query.hours ?? 24) || 24, 24 * 7);
    res.json(getHistory(hours, hours > 48 ? 120 : 30, parseTier(req.query.tier)));
  });

  router.get('/hourly', (req, res) => {
    res.json(getHourlyProfile(parseTier(req.query.tier)));
  });

  router.get('/status', (_req, res) => {
    res.json(buildStatus(collector, riot));
  });

  return router;
}
