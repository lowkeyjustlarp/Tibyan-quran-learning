const MAX_KEYS = 5000;

/**
 * Best-effort sliding-window rate limiter kept in memory. On serverless hosts
 * each instance has its own window, so this is a usage control, not a quota.
 */
export class SlidingWindowLimiter {
  private hits = new Map<string, number[]>();
  constructor(
    private limit: number,
    private windowMs: number,
  ) {}

  /** Records a hit if allowed. Returns retryAfter in seconds when blocked. */
  check(key: string, now: number = Date.now()): { allowed: boolean; remaining: number; retryAfter: number } {
    const since = now - this.windowMs;
    const list = (this.hits.get(key) ?? []).filter((t) => t > since);
    if (list.length >= this.limit) {
      this.hits.set(key, list);
      return { allowed: false, remaining: 0, retryAfter: Math.max(1, Math.ceil((list[0] + this.windowMs - now) / 1000)) };
    }
    list.push(now);
    this.hits.set(key, list);
    if (this.hits.size > MAX_KEYS) this.prune(now);
    return { allowed: true, remaining: this.limit - list.length, retryAfter: 0 };
  }

  private prune(now: number) {
    const since = now - this.windowMs;
    for (const [k, v] of this.hits) if (!v.some((t) => t > since)) this.hits.delete(k);
    // Still full of active keys: drop the oldest so memory stays bounded.
    for (const k of this.hits.keys()) {
      if (this.hits.size <= MAX_KEYS) break;
      this.hits.delete(k);
    }
  }
}

export const TUTOR_WINDOW_MS = 10 * 60 * 1000;

export function tutorLimitFromEnv(): number {
  const n = Number(process.env.TUTOR_RATE_LIMIT);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 20;
}

/** Requests from everyone together per window (per server instance). */
export function tutorGlobalLimitFromEnv(): number {
  const n = Number(process.env.TUTOR_GLOBAL_LIMIT);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 200;
}
