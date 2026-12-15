import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured } from "@/lib/supabase/env";
import {
  feError,
  feJson,
  feOptions,
  getBearerStaff,
  hydrateFeTickets,
} from "@/lib/server/fe-adapter";
import { UUID_REGEX } from "@/lib/validations/officer";
import type { Ticket } from "@/types/database";

export function OPTIONS(request: Request) {
  return feOptions(request);
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (!isSupabaseAdminConfigured()) {
    return feError("Backend belum dikonfigurasi.", 503, "UNCONFIGURED", request);
  }

  const { id } = await context.params;
  if (!UUID_REGEX.test(id)) {
    return feError("ID tiket tidak valid.", 400, "INVALID_ID", request);
  }

  const admin = createAdminClient();
  const { data: existing, error: findErr } = await admin
    .from("tickets")
    .select("*")
    .eq("id", id)
    .maybeSingle<Ticket>();

  if (findErr || !existing) {
    return feError("Tiket tidak ditemukan.", 404, "NOT_FOUND", request);
  }

  const { data: updated, error: updateErr } = await admin
    .from("tickets")
    .update({
      support_count: existing.support_count + 1,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select("*")
    .single<Ticket>();

  if (updateErr || !updated) {
    return feError("Gagal menambahkan dukungan publik.", 500, "DB_ERROR", request);
  }

  const staff = await getBearerStaff(request);
  const [ticket] = await hydrateFeTickets([updated], staff);

  return feJson({ ticket }, 200, request);
}
