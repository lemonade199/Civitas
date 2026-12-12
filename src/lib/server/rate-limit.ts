import { createHash, createHmac } from "node:crypto";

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
    for (const [k, timestamps] of buckets.entries()) {
      const valid = timestamps.filter((ts) => ts > cutoff);
      if (valid.length === 0) {
        buckets.delete(k);
      }
    }
    if (buckets.size >= MAX_ENTRIES) {
      const firstKey = buckets.keys().next().value;
      if (firstKey) buckets.delete(firstKey);
    }
  }

  recent.push(nowMs);
  buckets.set(key, recent);
  return {
    allowed: true,
    remaining: Math.max(0, safeLimit - recent.length),
    retryAfterSeconds: 0,
  };
}

export function checkUntrustedProductionProxy(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return (
    env.NODE_ENV === "production" &&
    env.VERCEL !== "1" &&
    env.TRUST_PROXY !== "true" &&
    env.TRUST_CLOUDFLARE_PROXY !== "true"
  );
}

let warnedUntrustedProdProxy = false;
if (!warnedUntrustedProdProxy && checkUntrustedProductionProxy()) {
  warnedUntrustedProdProxy = true;
  console.warn(
    '[rate-limit] Running in production outside Vercel with TRUST_PROXY!="true" and TRUST_CLOUDFLARE_PROXY!="true". Client IPs will fall back to "unknown-ip" and share one global rate-limit/support bucket.',
  );
}

export function getTrustedClientIpFromHeaders(
  headers: Headers,
  env: NodeJS.ProcessEnv = process.env,
): string {
  if (env.VERCEL === "1") {
    const vercelIp = headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
    if (vercelIp) return vercelIp;
  }

  if (env.TRUST_CLOUDFLARE_PROXY === "true") {
    const cfIp = headers.get("cf-connecting-ip")?.trim();
    if (cfIp) return cfIp;
  }

  if (env.TRUST_PROXY === "true") {
    const realIp = headers.get("x-real-ip")?.trim();
    if (realIp) return realIp;
  }

  if (
    env.VERCEL === "1" ||
    env.TRUST_PROXY === "true" ||
    env.NODE_ENV !== "production"
  ) {
    const forwarded = headers.get("x-forwarded-for");
    if (forwarded) {
      const parts = forwarded
        .split(",")
        .map((p) => p.trim())
        .filter(Boolean);
      if (parts.length > 0) return parts[parts.length - 1];
    }
  }

  return "unknown-ip";
}

export function getTrustedClientIp(request: Request): string {
  return getTrustedClientIpFromHeaders(request.headers);
}

export function getRateLimitKeyFromHeaders(
  scope: string,
  headers: Headers,
  env: NodeJS.ProcessEnv = process.env,
): string {
  const ipHash = createHash("sha256")
    .update(getTrustedClientIpFromHeaders(headers, env))
    .digest("hex");
  return `${scope}:${ipHash}`;
}

export function buildScopedIdempotencyKey(
  rawKey: string,
  headers: Headers,
  env: NodeJS.ProcessEnv = process.env,
): string {
  const ipHash = createHash("sha256")
    .update(getTrustedClientIpFromHeaders(headers, env))
    .digest("hex");
  return createHash("sha256").update(`${ipHash}:${rawKey}`).digest("hex");
}

export function buildLoginEmailRateLimitKey(
  email: string,
  headers: Headers,
  env: NodeJS.ProcessEnv = process.env,
): string {
  const ipHash = createHash("sha256")
    .update(getTrustedClientIpFromHeaders(headers, env))
    .digest("hex");
  const emailHash = createHash("sha256")
    .update(email.trim().toLowerCase())
    .digest("hex");
  return `login-email:${ipHash}:${emailHash}`;
}

export function getRateLimitKey(scope: string, request: Request): string {
  return getRateLimitKeyFromHeaders(scope, request.headers);
}

export function getSupportFingerprint(
  request: Request,
  env: NodeJS.ProcessEnv = process.env,
): string | null {
  const configuredSecret = env.SUPPORT_FINGERPRINT_SECRET?.trim() ?? "";
  let secret: string | null = null;

  if (configuredSecret.length >= 32) {
    secret = configuredSecret;
  } else if (env.NODE_ENV !== "production") {
    secret = configuredSecret || "civitas-dev-salt";
  }

  if (!secret) {
    return null;
  }

  return createHmac("sha256", secret)
    .update(getTrustedClientIpFromHeaders(request.headers, env))
    .digest("hex");
}
