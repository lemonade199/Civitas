import { createAdminClient } from "@/lib/supabase/admin";
import { invalidateRuntimeSettingsCache } from "@/lib/server/settings";
import {
  feError,
  feJson,
  feOptions,
  getBearerStaff,
  getFeSettings,
} from "@/lib/server/fe-adapter";
import { adminSettingsUpdateSchema } from "@/lib/validations/admin";

export function OPTIONS(request: Request) {
  return feOptions(request);
}

export async function GET(request: Request) {
  const settings = await getFeSettings();
  return feJson(settings, 200, request);
}

export async function PATCH(request: Request) {
  const staff = await getBearerStaff(request);
  if (!staff) {
    return feError("Autentikasi diperlukan.", 401, "UNAUTHORIZED", request);
  }
  if (staff.role !== "ADMIN") {
    return feError("Hanya Administrator yang dapat mengubah pengaturan sistem.", 403, "FORBIDDEN", request);
  }

  let body: { slaMethod?: string; rateLimitPerMinute?: number };
  try {
    body = await request.json();
  } catch {
    return feError("Body JSON tidak valid.", 400, "INVALID_JSON", request);
  }

  const slaMode =
    body.slaMethod === "BUSINESS_HOURS" ? "BUSINESS" : "CALENDAR";
  const parsed = adminSettingsUpdateSchema.safeParse({
    slaMode,
    publicRateLimitPerMin: body.rateLimitPerMinute,
  });

  if (!parsed.success) {
    return feError(
      parsed.error.issues[0]?.message ?? "Pengaturan sistem tidak valid.",
      400,
      "VALIDATION_ERROR",
      request,
    );
  }

  const admin = createAdminClient();
  const nowIso = new Date().toISOString();

  const { error } = await admin.from("system_settings").upsert(
    [
      {
        key: "sla_mode",
        value: parsed.data.slaMode,
        updated_by: staff.id,
        updated_at: nowIso,
      },
      {
        key: "public_rate_limit_per_min",
        value: parsed.data.publicRateLimitPerMin,
        updated_by: staff.id,
        updated_at: nowIso,
      },
    ],
    { onConflict: "key" },
  );

  if (error) {
    return feError("Gagal menyimpan pengaturan sistem.", 500, "DB_ERROR", request);
  }

  invalidateRuntimeSettingsCache();

  return feJson(
    {
      slaMethod:
        parsed.data.slaMode === "BUSINESS"
          ? "BUSINESS_HOURS"
          : "CALENDAR_24_7",
      rateLimitPerMinute: parsed.data.publicRateLimitPerMin,
    },
    200,
    request,
  );
}
