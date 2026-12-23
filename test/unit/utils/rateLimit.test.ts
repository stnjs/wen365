import { describe, it, expect } from "vitest";
import { createRateLimiter } from "@server/utils/rateLimit";

// Intent: the captain's ruling "yes we can limit the holdings endpoint" — at
// most 10 holdings reads a minute per IP address, then the caller is turned away.

function limiterAt(clock: { t: number }, limit = 10) {
  return createRateLimiter({ limit, windowMs: 60_000, now: () => clock.t });
}

describe("createRateLimiter", () => {
  it("allows 10 reads inside a minute", () => {
    const clock = { t: 1_000_000 };
    const limiter = limiterAt(clock);

    const verdicts = Array.from({ length: 10 }, () => {
      const v = limiter.hit("203.0.113.7");
      clock.t += 1000;
      return v;
    });

    expect(verdicts.every(v => v.allowed)).toBe(true);
  });

  it("turns the 11th read away with the wait until the oldest read leaves the minute", () => {
    const clock = { t: 1_000_000 };
    const limiter = limiterAt(clock);
    for (let i = 0; i < 10; i++) {
      limiter.hit("203.0.113.7");
      clock.t += 1000;
    }

    // 11th read at t0 + 10 s; the first read leaves the window at t0 + 60 s.
    expect(limiter.hit("203.0.113.7")).toEqual({ allowed: false, retryAfterMs: 50_000 });
  });

  it("counts each IP address alone", () => {
    const clock = { t: 0 };
    const limiter = limiterAt(clock, 1);

    limiter.hit("203.0.113.7");

    expect(limiter.hit("203.0.113.7").allowed).toBe(false);
    expect(limiter.hit("198.51.100.9").allowed).toBe(true);
  });

  it("lets a caller read again once the minute has passed", () => {
    const clock = { t: 0 };
    const limiter = limiterAt(clock, 2);
    limiter.hit("a");
    limiter.hit("a");

    clock.t = 59_999;
    expect(limiter.hit("a")).toEqual({ allowed: false, retryAfterMs: 1 });
    clock.t = 60_000;
    expect(limiter.hit("a").allowed).toBe(true);
  });

  it("does not extend the wait when a read is refused", () => {
    const clock = { t: 0 };
    const limiter = limiterAt(clock, 1);
    limiter.hit("a");

    clock.t = 30_000;
    limiter.hit("a");
    clock.t = 60_000;

    // A refused read at 30 s counted as a hit would still hold the caller back here.
    expect(limiter.hit("a").allowed).toBe(true);
  });

  it("keeps a caller refused while other callers' old reads are swept away", () => {
    const clock = { t: 0 };
    const limiter = limiterAt(clock, 1);
    for (let i = 0; i < 1000; i++) limiter.hit(`ip-${i}`);

    // The 1,001st key pushes the map past the sweep size; ip-* are older than a minute by then.
    clock.t = 100_000;
    limiter.hit("recent");

    clock.t = 120_000;
    expect(limiter.hit("recent")).toEqual({ allowed: false, retryAfterMs: 40_000 });
  });
});
