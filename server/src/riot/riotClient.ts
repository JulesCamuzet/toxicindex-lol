import { config } from '../config.js';
import { sleep } from '../utils.js';
import { RateLimiter } from './rateLimiter.js';
import type { LeagueEntryDto, LeagueListDto, MatchDto, Tier } from './types.js';

export class RiotApiError extends Error {
  constructor(public readonly status: number, path: string) {
    super(`Riot API ${status} on ${path}`);
  }
}

export class RiotClient {
  requestCount = 0;
  lastError: string | null = null;
  private readonly limiters = new Map<string, RateLimiter>();

  constructor(private readonly apiKey: string) {}

  private limiterFor(host: string) {
    let limiter = this.limiters.get(host);
    if (!limiter) {
      limiter = new RateLimiter(config.rateLimits);
      this.limiters.set(host, limiter);
    }
    return limiter;
  }

  private async get<T>(host: string, path: string, attempt = 0): Promise<T> {
    const limiter = this.limiterFor(host);
    await limiter.acquire();

    const started = Date.now();
    const res = await fetch(`https://${host}${path}`, { headers: { 'X-Riot-Token': this.apiKey } });
    this.requestCount++;
    if (config.logRequests) {
      // PUUIDs are shortened: enough to follow a player, not worth keeping in full in logs.
      const shown = path.replace(/by-puuid\/([\w-]{8})[\w-]+/, 'by-puuid/$1…');
      console.log(`[riot] ${res.status} ${Date.now() - started}ms ${shown}`);
    }

    if (res.status === 429 && attempt < 3) {
      const retryAfter = Number(res.headers.get('retry-after') ?? 10);
      limiter.pause(retryAfter * 1000);
      return this.get(host, path, attempt + 1);
    }
    if (res.status >= 500 && attempt < 2) {
      await sleep(2000);
      return this.get(host, path, attempt + 1);
    }
    if (!res.ok) {
      const err = new RiotApiError(res.status, path);
      this.lastError = err.message;
      throw err;
    }
    this.lastError = null;
    return (await res.json()) as T;
  }

  getLeagueEntries(tier: Tier, division: string, page = 1) {
    return this.get<LeagueEntryDto[]>(
      config.platformHost,
      `/lol/league/v4/entries/RANKED_SOLO_5x5/${tier}/${division}?page=${page}`,
    );
  }

  getApexLeague(tier: Tier) {
    const endpoint = { MASTER: 'masterleagues', GRANDMASTER: 'grandmasterleagues', CHALLENGER: 'challengerleagues' }[
      tier as 'MASTER' | 'GRANDMASTER' | 'CHALLENGER'
    ];
    return this.get<LeagueListDto>(config.platformHost, `/lol/league/v4/${endpoint}/by-queue/RANKED_SOLO_5x5`);
  }

  getMatchIds(puuid: string, startTimeSec: number, count: number) {
    const qs = `queue=${config.queueId}&startTime=${startTimeSec}&count=${count}`;
    return this.get<string[]>(config.regionalHost, `/lol/match/v5/matches/by-puuid/${puuid}/ids?${qs}`);
  }

  getMatch(matchId: string) {
    return this.get<MatchDto>(config.regionalHost, `/lol/match/v5/matches/${matchId}`);
  }
}
