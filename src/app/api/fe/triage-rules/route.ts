import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured } from "@/lib/supabase/env";
import {
  feError,
  feJson,
  feOptions,
  getBearerStaff,
  mapTriageRule,
} from "@/lib/server/fe-adapter";
import { adminTriageRuleCreateSchema } from "@/lib/validations/admin";
import type { TriageRule } from "@/types/database";

export function OPTIONS(request: Request) {
  return feOptions(request);
}

export async function GET(request: Request) {
  if (!isSupabaseAdminConfigured()) {
    return feError("Backend belum dikonfigurasi.", 503, "UNCONFIGURED", request);
  }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("triage_rules")
    .select("*")
    .order("urgency_score", { ascending: false });

  if (error) {
    return feError("Gagal memuat aturan triage.", 500, "DB_ERROR", request);
  }

  return feJson(((data ?? []) as TriageRule[]).map(mapTriageRule), 200, request);
}

export async function POST(request: Request) {
  const staff = await getBearerStaff(request);
  if (!staff) {
    return feError("Autentikasi diperlukan.", 401, "UNAUTHORIZED", request);
  }
  if (staff.role !== "ADMIN") {
    return feError("Hanya Administrator yang dapat menambah aturan triage.", 403, "FORBIDDEN", request);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return feError("Body JSON tidak valid.", 400, "INVALID_JSON", request);
  }

  const parsed = adminTriageRuleCreateSchema.safeParse(body);
  if (!parsed.success) {
    return feError(
      parsed.error.issues[0]?.message ?? "Aturan triage tidak valid.",
      400,
      "VALIDATION_ERROR",
      request,
    );
  }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("triage_rules")
    .insert({
      keyword: parsed.data.keyword,
      category: parsed.data.category,
      agency_id: parsed.data.agencyId,
      priority: parsed.data.priority,
      urgency_score: parsed.data.urgencyScore,
      sla_minutes: parsed.data.slaMinutes,
      is_active: true,
    })
    .select("*")
    .single<TriageRule>();

  if (error || !data) {
    return feError("Gagal menyimpan aturan triage.", 500, "DB_ERROR", request);
  }

  return feJson(mapTriageRule(data), 201, request);
}
