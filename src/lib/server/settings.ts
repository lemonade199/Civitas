import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { SlaMode } from "@/lib/sla";

interface CachedSettings {
  slaMode: SlaMode;
  rateLimitPerMin: number;
  expiresAt: number;
}

let settingsCache: CachedSettings | null = null;

export function getCachedRateLimitPerMin(): number {
  if (settingsCache && settingsCache.expiresAt > Date.now()) {
    return settingsCache.rateLimitPerMin;
  }
  return 5;
}

export const getCachedPublicRateLimit = getCachedRateLimitPerMin;

export function invalidateRuntimeSettingsCache(): void {
  settingsCache = null;
}

export async function getRuntimeSettings(
  admin: ReturnType<typeof createAdminClient> = createAdminClient(),
): Promise<CachedSettings> {
  const now = Date.now();
  if (settingsCache && settingsCache.expiresAt > now) {
    return settingsCache;
  }

  const { data: settingsRows, error } = await admin
    .from("system_settings")
    .select("key, value")
    .in("key", ["sla_mode", "public_rate_limit_per_min"]);

  let slaMode: SlaMode = "CALENDAR";
  let rateLimitPerMin = 5;

  if (error) {
    return {
      slaMode,
      rateLimitPerMin,
      expiresAt: now,
    };
  }

  for (const row of settingsRows ?? []) {
    if (row.key === "sla_mode" && row.value === "BUSINESS") {
      slaMode = "BUSINESS";
    }
    if (
      row.key === "public_rate_limit_per_min" &&
      typeof row.value === "number" &&
      row.value > 0
    ) {
      rateLimitPerMin = row.value;
    }
  }

  settingsCache = {
    slaMode,
    rateLimitPerMin,
    expiresAt: now + 60_000,
  };
  return settingsCache;
}
