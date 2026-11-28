import { beforeEach, describe, expect, it } from "vitest";
import { checkRateLimit, resetRateLimits } from "@/lib/rateLimit";

const opts = { name: "t", limit: 3, windowMs: 1000 };

describe("rate limiter", () => {
  beforeEach(() => resetRateLimits());

  it("allows up to the limit then blocks", () => {
    expect(checkRateLimit("a", opts, 0).allowed).toBe(true);
    expect(checkRateLimit("a", opts, 10).allowed).toBe(true);
    expect(checkRateLimit("a", opts, 20).allowed).toBe(true);
    const blocked = checkRateLimit("a", opts, 30);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThanOrEqual(1);
  });

  it("frees up after the window", () => {
    for (let i = 0; i < 3; i++) checkRateLimit("a", opts, i);
    expect(checkRateLimit("a", opts, 500).allowed).toBe(false);
    expect(checkRateLimit("a", opts, 1500).allowed).toBe(true);
  });

  it("counts each client and each route separately", () => {
    for (let i = 0; i < 3; i++) checkRateLimit("a", opts, i);
    expect(checkRateLimit("b", opts, 5).allowed).toBe(true);
    expect(checkRateLimit("a", { ...opts, name: "other" }, 5).allowed).toBe(true);
  });
});
