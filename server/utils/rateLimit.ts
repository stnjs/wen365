import type { H3Event } from "h3";
import { rateLimited } from "@server/errors";

interface RateLimiterOptions {
  /** Reads allowed per key inside one window. */
  limit: number;
  windowMs: number;
  now?: () => number;
}

export interface RateLimitVerdict {
  allowed: boolean;
  /** Milliseconds until the oldest counted read leaves the window; 0 when allowed. */
  retryAfterMs: number;
}

/**
 * Sliding-window counter per key, kept in this server copy's memory. Each
 * serverless instance counts alone, so this slows one visitor without being a
 * hard cap (see ADR-0007).
 */
export function createRateLimiter({ limit, windowMs, now = Date.now }: RateLimiterOptions) {
  const hitsByKey = new Map<string, number[]>();

  return {
    hit(key: string): RateLimitVerdict {
      const t = now();
      const recent = (hitsByKey.get(key) ?? []).filter(at => t - at < windowMs);

      if (recent.length >= limit) {
        hitsByKey.set(key, recent);
        return { allowed: false, retryAfterMs: windowMs - (t - (recent[0] ?? t)) };
      }

      recent.push(t);
      hitsByKey.set(key, recent);

      // Keys that stopped calling would otherwise stay for the life of the process.
      if (hitsByKey.size > 1000) {
        for (const [other, hits] of hitsByKey) {
          if (hits.every(at => t - at >= windowMs)) hitsByKey.delete(other);
        }
      }
      return { allowed: true, retryAfterMs: 0 };
    },
  };
}

const HOLDINGS_LIMIT = 10;
const HOLDINGS_WINDOW_MS = 60_000;
const holdingsLimiter = createRateLimiter({
  limit: HOLDINGS_LIMIT,
  windowMs: HOLDINGS_WINDOW_MS,
});

/**
 * Counts one holdings read against the caller's IP address and throws a
 * `rateLimited` DomainError (HTTP 503) past 10 reads a minute. Each read costs
 * up to 100 transfer-page requests plus the Portfolio reads and retries, so a script with throwaway Wallets could spend
 * the allowance the Portfolio and Snapshots share.
 *
 * The first `x-forwarded-for` entry is used because the host's proxy sets it;
 * without a proxy the socket address counts.
 */
export function limitHoldingsReads(event: H3Event): void {
  const ip = getRequestIP(event, { xForwardedFor: true }) ?? "unknown";
  const verdict = holdingsLimiter.hit(ip);
  if (verdict.allowed) return;

  const retryAfterSeconds = Math.ceil(verdict.retryAfterMs / 1000);
  setResponseHeader(event, "Retry-After", retryAfterSeconds);
  throw rateLimited("Holdings reads per IP address exceeded", {
    details: { hint: "try again shortly", retryAfterSeconds },
  });
}
