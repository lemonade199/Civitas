import { NextResponse } from "next/server";
import { requireAdminApiRequest } from "@/lib/server/admin";
import { invalidateRuntimeSettingsCache } from "@/lib/server/settings";
import { createAdminClient } from "@/lib/supabase/admin";
import { adminSettingsUpdateSchema } from "@/lib/validations/admin";

export async function PATCH(request: Request) {
  const noStore = { "Cache-Control": "no-store" };
  const gate = await requireAdminApiRequest(request, "admin:settings", 20);
  if (!gate.ok) return gate.response;

  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
  if (!contentType.includes("application/json")) {
    return NextResponse.json(
      { error: "Content-Type harus application/json." },
      { status: 415, headers: noStore },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Body JSON tidak valid." },
      { status: 400, headers: noStore },
    );
  }

  const parsed = adminSettingsUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ?? "Pengaturan sistem tidak valid.",
      },
      { status: 400, headers: noStore },
    );
  }

  const admin = createAdminClient();
  const nowIso = new Date().toISOString();

  const { error } = await admin.from("system_settings").upsert(
    [
      {
        key: "sla_mode",
        value: parsed.data.slaMode,
        updated_by: gate.staff.id,
        updated_at: nowIso,
      },
      {
        key: "public_rate_limit_per_min",
        value: parsed.data.publicRateLimitPerMin,
        updated_by: gate.staff.id,
        updated_at: nowIso,
      },
    ],
    { onConflict: "key" },
  );

  if (error) {
    return NextResponse.json(
      { error: "Gagal menyimpan pengaturan sistem." },
      { status: 500, headers: noStore },
    );
  }

  invalidateRuntimeSettingsCache();

  return NextResponse.json(
    {
      ok: true,
      slaMode: parsed.data.slaMode,
      publicRateLimitPerMin: parsed.data.publicRateLimitPerMin,
      updatedAt: nowIso,
    },
    { status: 200, headers: noStore },
  );
}
