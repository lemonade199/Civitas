import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured } from "@/lib/supabase/env";
import {
  checkRateLimit,
  getRateLimitKey,
  getRateLimitKeyFromHeaders,
} from "@/lib/server/rate-limit";

interface DistributedRateRow {
  allowed: boolean;
  remaining: number;
  retry_after_seconds: number;
}

export async function checkDistributedRateLimitByKey(
  key: string,
  limitPerMin: number,
): Promise<{ allowed: boolean; remaining: number; retryAfterSeconds: number }> {
  const safeLimit = Math.max(1, limitPerMin);

  if (!isSupabaseAdminConfigured()) {
    return checkRateLimit(key, safeLimit);
  }

  try {
    const admin = createAdminClient();
    const { data, error } = await admin.rpc("check_rate_limit_atomic", {
      p_key: key,
      p_limit: safeLimit,
      p_window_seconds: 60,
    });

    if (error || !Array.isArray(data) || data.length === 0) {
      return checkRateLimit(key, safeLimit);
    }

    const row = data[0] as DistributedRateRow;
    return {
      allowed: Boolean(row.allowed),
      remaining: Number(row.remaining ?? 0),
      retryAfterSeconds: Number(row.retry_after_seconds ?? 0),
    };
  } catch {
    return checkRateLimit(key, safeLimit);
  }
}

export async function checkDistributedRateLimit(
  scope: string,
  request: Request,
  limitPerMin: number,
): Promise<{ allowed: boolean; remaining: number; retryAfterSeconds: number }> {
  return checkDistributedRateLimitByKey(
    getRateLimitKey(scope, request),
    limitPerMin,
  );
}

export async function checkDistributedRateLimitFromHeaders(
  scope: string,
  requestHeaders: Headers,
  limitPerMin: number,
): Promise<{ allowed: boolean; remaining: number; retryAfterSeconds: number }> {
  return checkDistributedRateLimitByKey(
    getRateLimitKeyFromHeaders(scope, requestHeaders),
    limitPerMin,
  );
}
