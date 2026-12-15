import { createAdminClient } from "@/lib/supabase/admin";
import {
  feError,
  feJson,
  feOptions,
  getBearerStaff,
  mapTriageRule,
} from "@/lib/server/fe-adapter";
import { UUID_REGEX } from "@/lib/validations/officer";
import type { TriageRule } from "@/types/database";

export function OPTIONS(request: Request) {
  return feOptions(request);
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const staff = await getBearerStaff(request);
  if (!staff) {
    return feError("Autentikasi diperlukan.", 401, "UNAUTHORIZED", request);
  }
  if (staff.role !== "ADMIN") {
    return feError("Hanya Administrator yang dapat mengubah aturan triage.", 403, "FORBIDDEN", request);
  }

  const { id } = await context.params;
  if (!UUID_REGEX.test(id)) {
    return feError("ID aturan tidak valid.", 400, "INVALID_ID", request);
  }

  const admin = createAdminClient();
  const { data: existing, error: findErr } = await admin
    .from("triage_rules")
    .select("*")
    .eq("id", id)
    .maybeSingle<TriageRule>();

  if (findErr || !existing) {
    return feError("Aturan triage tidak ditemukan.", 404, "NOT_FOUND", request);
  }

  const { data: updated, error: updateErr } = await admin
    .from("triage_rules")
    .update({ is_active: !existing.is_active })
    .eq("id", id)
    .select("*")
    .single<TriageRule>();

  if (updateErr || !updated) {
    return feError("Gagal memperbarui aturan triage.", 500, "DB_ERROR", request);
  }

  return feJson(mapTriageRule(updated), 200, request);
}
