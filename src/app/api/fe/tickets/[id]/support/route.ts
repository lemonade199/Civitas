import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured } from "@/lib/supabase/env";
import { getSupportFingerprint } from "@/lib/server/rate-limit";
import { checkDistributedRateLimit } from "@/lib/server/rate-limit-distributed";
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

  const rate = await checkDistributedRateLimit("fe-support", request, 10);
  if (!rate.allowed) {
    return feError(
      "Terlalu banyak permintaan dukungan. Coba sebentar lagi.",
      429,
      "RATE_LIMITED",
      request,
    );
  }

  const { id } = await context.params;
  if (!UUID_REGEX.test(id)) {
    return feError("ID tiket tidak valid.", 400, "INVALID_ID", request);
  }

  const fingerprint = getSupportFingerprint(request);
  if (!fingerprint) {
    return feError(
      "Layanan dukungan belum dikonfigurasi.",
      503,
      "UNCONFIGURED",
      request,
    );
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

  const { data: rows, error: rpcErr } = await admin.rpc("support_ticket_atomic", {
    p_tracking_code: existing.tracking_code,
    p_fingerprint: fingerprint,
  });

  if (rpcErr || !Array.isArray(rows) || rows.length === 0) {
    return feError("Gagal menambahkan dukungan publik.", 500, "DB_ERROR", request);
  }

  const result = rows[0] as { result_status: string };
  if (result.result_status === "NOT_FOUND") {
    return feError("Tiket tidak ditemukan.", 404, "NOT_FOUND", request);
  }
  if (result.result_status === "CLOSED") {
    return feError(
      "Laporan sudah selesai atau ditutup dan tidak dapat didukung lagi.",
      409,
      "CLOSED",
      request,
    );
  }
  if (result.result_status === "ALREADY_SUPPORTED") {
    return feError(
      "Anda sudah mendukung laporan ini.",
      409,
      "ALREADY_SUPPORTED",
      request,
    );
  }

  const { data: updated, error: refetchErr } = await admin
    .from("tickets")
    .select("*")
    .eq("id", id)
    .single<Ticket>();

  if (refetchErr || !updated) {
    return feError("Gagal memuat tiket terbaru.", 500, "DB_ERROR", request);
  }

  const staff = await getBearerStaff(request);
  const [ticket] = await hydrateFeTickets([updated], staff);

  return feJson({ ticket }, 200, request);
}
