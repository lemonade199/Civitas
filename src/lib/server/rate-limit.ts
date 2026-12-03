import { createHash } from "node:crypto";

// shortcut: in-memory per-instance rate limiter; upgrade to Redis or DB table for multi-instance production
const WINDOW_MS = 60_000;
const MAX_ENTRIES = 2000;
const buckets = new Map<string, number[]>();

export function checkRateLimit(
  key: string,
  limitPerMin: number,
  nowMs: number = Date.now(),
): { allowed: boolean; remaining: number; retryAfterSeconds: number } {
  const safeLimit = Math.max(1, limitPerMin);
  const cutoff = nowMs - WINDOW_MS;
  const recent = (buckets.get(key) ?? []).filter((ts) => ts > cutoff);

  if (recent.length >= safeLimit) {
    const oldest = recent[0];
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + WINDOW_MS - nowMs) / 1000),
    );
    buckets.set(key, recent);
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  if (buckets.size >= MAX_ENTRIES && !buckets.has(key)) {
    const firstKey = buckets.keys().next().value;
    if (firstKey) buckets.delete(firstKey);
  }

  recent.push(nowMs);
  buckets.set(key, recent);
  return {
    allowed: true,
    remaining: Math.max(0, safeLimit - recent.length),
    retryAfterSeconds: 0,
  };
}

export function getClientFingerprint(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const ip =
    forwarded?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip")?.trim() ||
    "unknown-ip";
  const ua = request.headers.get("user-agent") ?? "unknown-ua";

  return createHash("sha256").update(`${ip}|${ua}`).digest("hex");
}
