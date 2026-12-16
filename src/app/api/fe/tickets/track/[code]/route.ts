import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured } from "@/lib/supabase/env";
import { checkDistributedRateLimit } from "@/lib/server/rate-limit-distributed";
import {
  feError,
  feJson,
  feOptions,
  getBearerStaff,
  hydrateFeAuditEvents,
  hydrateFeTickets,
} from "@/lib/server/fe-adapter";
import { TRACKING_CODE_REGEX } from "@/lib/validations/report";
import type { AuditLog, Ticket } from "@/types/database";

export function OPTIONS(request: Request) {
  return feOptions(request);
}

export async function GET(
  request: Request,
  context: { params: Promise<{ code: string }> },
) {
  if (!isSupabaseAdminConfigured()) {
    return feError("Backend belum dikonfigurasi.", 503, "UNCONFIGURED", request);
  }

  const rate = await checkDistributedRateLimit("fe-track", request, 30);
  if (!rate.allowed) {
    return feError(
      "Terlalu banyak permintaan pelacakan. Coba lagi sebentar.",
      429,
      "RATE_LIMITED",
      request,
    );
  }

  const { code } = await context.params;
  let normalizedCode = "";
  try {
    normalizedCode = decodeURIComponent(code).trim().toUpperCase();
  } catch {
    return feError("Kode tracking tidak valid.", 400, "INVALID_CODE", request);
  }
  if (!normalizedCode || !TRACKING_CODE_REGEX.test(normalizedCode)) {
    return feError("Format kode tracking tidak valid.", 400, "INVALID_CODE", request);
  }

  const admin = createAdminClient();
  const { data: ticketRow, error } = await admin
    .from("tickets")
    .select("*")
    .eq("tracking_code", normalizedCode)
    .maybeSingle<Ticket>();

  if (error || !ticketRow) {
    return feError("Laporan dengan kode tersebut tidak ditemukan.", 404, "NOT_FOUND", request);
  }

  const staff = await getBearerStaff(request);
  const { data: auditRows } = await admin
    .from("audit_logs")
    .select("*")
    .eq("ticket_id", ticketRow.id)
    .order("sequence_number", { ascending: true });

  const [ticket] = await hydrateFeTickets([ticketRow], staff);
  const codeMap = new Map([[ticketRow.id, ticketRow.tracking_code]]);
  const agencyMap = new Map([[ticketRow.id, ticketRow.agency_id]]);
  const auditEvents = await hydrateFeAuditEvents(
    (auditRows ?? []) as AuditLog[],
    codeMap,
    staff,
    agencyMap,
  );

  return feJson({ ticket, auditEvents }, 200, request);
}
