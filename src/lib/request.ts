// Request helpers shared by the API routes: caller IP, id checks, rate limits.

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The value as a lowercase UUID, or null if it isn't one. */
export function asUuid(v: unknown): string | null {
  return typeof v === "string" && UUID_RE.test(v) ? v.toLowerCase() : null;
}

/** First hop from x-forwarded-for, then x-real-ip, else "unknown". */
export function clientIp(req: Request): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip")?.trim() ||
    "unknown"
  );
}

/**
 * In-memory sliding-window limiter. The returned function records a hit and
 * gives the wait in ms: 0 means allowed.
 *
 * It lives in process memory, so it resets on a cold start and isn't shared
 * between instances. That's fine for telemetry and chat; sign-in also counts
 * attempts in the database (see api/admin/login).
 */
export function rateLimiter(limit: number, windowMs: number) {
  const hits = new Map<string, number[]>();
  return (key: string, now = Date.now()): number => {
    const start = now - windowMs;
    const recent = (hits.get(key) ?? []).filter((t) => t > start);
    if (recent.length >= limit) {
      hits.set(key, recent);
      return Math.max(1, recent[0] + windowMs - now);
    }
    recent.push(now);
    hits.set(key, recent);
    // Drop callers whose whole history has aged out, so the map stays small.
    if (hits.size > 1000) {
      for (const [k, v] of hits) if (v.every((t) => t <= start)) hits.delete(k);
    }
    return 0;
  };
}
