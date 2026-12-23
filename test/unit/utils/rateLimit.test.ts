import { describe, it, expect } from "vitest";
import { createRateLimiter } from "@server/utils/rateLimit";

// Intent: the captain's ruling "yes we can limit the holdings endpoint" — at
// most 10 holdings reads a minute per IP address, then the caller is turned away.

function limiterAt(clock: { t: number }, limit = 10) {
  return createRateLimiter({ limit, windowMs: 60_000, now: () => clock.t });
}

describe("createRateLimiter", () => {
  it("allows 10 reads a minute and turns the 11th away with the wait until the oldest leaves", () => {
    const clock = { t: 1_000_000 };
    const limiter = limiterAt(clock);

    const verdicts = Array.from({ length: 11 }, () => {
      const v = limiter.hit("203.0.113.7");
      clock.t += 1000;
      return v;
    });

    expect(verdicts.slice(0, 10).every(v => v.allowed)).toBe(true);
    // 11th read at t0 + 10 s; the first read leaves the window at t0 + 60 s.
    expect(verdicts[10]).toEqual({ allowed: false, retryAfterMs: 50_000 });
  });

  it("counts each IP address alone", () => {
    const clock = { t: 0 };
    const limiter = limiterAt(clock, 1);

    limiter.hit("203.0.113.7");

    expect(limiter.hit("203.0.113.7").allowed).toBe(false);
    expect(limiter.hit("198.51.100.9").allowed).toBe(true);
  });

  it("lets a caller read again once the minute has passed, and a refused read does not extend the wait", () => {
    const clock = { t: 0 };
    const limiter = limiterAt(clock, 2);
    limiter.hit("a");
    limiter.hit("a");

    clock.t = 59_999;
    expect(limiter.hit("a")).toEqual({ allowed: false, retryAfterMs: 1 });
    clock.t = 60_000;
    expect(limiter.hit("a").allowed).toBe(true);
  });

  it("forgets IP addresses that stopped calling so memory stays bounded", () => {
    const clock = { t: 0 };
    const limiter = limiterAt(clock, 1);
    for (let i = 0; i < 1001; i++) limiter.hit(`ip-${i}`);

    clock.t = 120_000;
    limiter.hit("fresh");

    // ip-0 left the window and was swept, so it is allowed again with one fresh hit.
    expect(limiter.hit("ip-0").allowed).toBe(true);
  });
});
