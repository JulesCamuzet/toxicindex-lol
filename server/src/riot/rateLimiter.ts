import { sleep } from '../utils.js';

export interface RateWindow {
  max: number;
  windowMs: number;
}

/**
 * Sliding-window rate limiter supporting several windows at once
 * (e.g. 20 req / 1s AND 100 req / 2min). Callers are served in FIFO order.
 */
export class RateLimiter {
  private timestamps: number[] = [];
  private queue: Promise<void> = Promise.resolve();
  private pausedUntil = 0;

  constructor(private readonly windows: RateWindow[]) {}

  acquire(): Promise<void> {
    const slot = this.queue.then(() => this.waitForSlot());
    this.queue = slot.catch(() => undefined);
    return slot;
  }

  /** Block every request for `ms` (used when Riot answers 429). */
  pause(ms: number) {
    this.pausedUntil = Math.max(this.pausedUntil, Date.now() + ms);
  }

  private async waitForSlot() {
    const longest = Math.max(...this.windows.map((w) => w.windowMs));
    for (;;) {
      const now = Date.now();
      this.timestamps = this.timestamps.filter((t) => now - t < longest);

      let wait = this.pausedUntil - now;
      for (const w of this.windows) {
        const inWindow = this.timestamps.filter((t) => now - t < w.windowMs);
        if (inWindow.length >= w.max) {
          // The slot frees up when the oldest request that still counts leaves the window.
          const oldest = inWindow[inWindow.length - w.max];
          wait = Math.max(wait, oldest + w.windowMs - now);
        }
      }

      if (wait <= 0) {
        this.timestamps.push(now);
        return;
      }
      await sleep(wait + 10);
    }
  }
}
