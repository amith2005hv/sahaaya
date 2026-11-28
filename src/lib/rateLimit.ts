import { NextRequest, NextResponse } from "next/server";

/**
 * Small in-memory sliding-window rate limiter for API routes.
 *
 * Limits: it counts per server process. On serverless hosting with many
 * instances, or after a restart, counters are not shared — use a shared store
 * (for example Redis) in front of a real launch. The client address comes from
 * proxy headers, which are only trustworthy behind a proxy you control.
 */
interface Bucket {
  hits: number[];
}

const buckets = new Map<string, Bucket>();
const MAX_BUCKETS = 5000;

export interface RateLimitOptions {
  /** Route name, so each route has its own counter. */
  name: string;
  limit: number;
  windowMs: number;
}

export const RATE_LIMITS = {
  assist: { name: "assist", limit: 30, windowMs: 60_000 },
  speech: { name: "speech", limit: 30, windowMs: 60_000 },
  scan: { name: "scan", limit: 6, windowMs: 60_000 },
  status: { name: "status", limit: 60, windowMs: 60_000 },
} as const;

export function getClientId(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const first = forwarded?.split(",")[0]?.trim();
  return (
    first ||
    request.headers.get("x-real-ip")?.trim() ||
    "local"
  );
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function checkRateLimit(
  clientId: string,
  options: RateLimitOptions,
  now: number = Date.now()
): RateLimitResult {
  const key = `${options.name}|${clientId}`;
  const cutoff = now - options.windowMs;
  const bucket = buckets.get(key) ?? { hits: [] };
  bucket.hits = bucket.hits.filter((t) => t > cutoff);

  if (bucket.hits.length >= options.limit) {
    const oldest = bucket.hits[0];
    buckets.set(key, bucket);
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((oldest + options.windowMs - now) / 1000)),
    };
  }

  bucket.hits.push(now);
  buckets.delete(key); // re-insert so the oldest keys are evicted first
  buckets.set(key, bucket);

  if (buckets.size > MAX_BUCKETS) {
    for (const [k, b] of buckets) {
      if (b.hits.every((t) => t <= cutoff)) buckets.delete(k);
      if (buckets.size <= MAX_BUCKETS * 0.8) break;
    }
    while (buckets.size > MAX_BUCKETS) {
      const oldest = buckets.keys().next().value;
      if (oldest === undefined) break;
      buckets.delete(oldest);
    }
  }

  return {
    allowed: true,
    remaining: options.limit - bucket.hits.length,
    retryAfterSeconds: 0,
  };
}

/** Returns a 429 response when the caller is over the limit, otherwise null. */
export function rateLimitResponse(
  request: NextRequest,
  options: RateLimitOptions
): NextResponse | null {
  const result = checkRateLimit(getClientId(request), options);
  if (result.allowed) return null;
  return NextResponse.json(
    { error: "Too many requests. Please wait and try again.", rateLimited: true },
    {
      status: 429,
      headers: {
        "Retry-After": String(result.retryAfterSeconds),
        "X-RateLimit-Limit": String(options.limit),
        "X-RateLimit-Remaining": "0",
      },
    }
  );
}

/** For tests only. */
export function resetRateLimits(): void {
  buckets.clear();
}
