import { authorizeOfficerTicket, runWithAuditChainRetry } from "@/lib/server/officer";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  feError,
  feJson,
  feOptions,
  getBearerStaff,
  hydrateFeAuditEvents,
  hydrateFeTickets,
} from "@/lib/server/fe-adapter";
import { officerTransferSchema } from "@/lib/validations/officer";
import type { AuditLog, Ticket } from "@/types/database";

export function OPTIONS(request: Request) {
  return feOptions(request);
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const staff = await getBearerStaff(request);
  if (!staff) {
    return feError("Autentikasi diperlukan.", 401, "UNAUTHORIZED", request);
  }

  const { id } = await context.params;
  const authz = await authorizeOfficerTicket(staff, id);
  if (!authz.ok) {
    return feError(authz.error, authz.status, "AUTHORIZATION_ERROR", request);
  }

  if (authz.ticket.status === "COMPLETED" || authz.ticket.status === "REJECTED") {
    return feError("Tiket berstatus final tidak dapat dialihkan.", 409, "STATUS_CONFLICT", request);
  }

  let body: { targetAgencyId?: string; reason?: string };
  try {
    body = await request.json();
  } catch {
    return feError("Body JSON tidak valid.", 400, "INVALID_JSON", request);
  }

  const parsed = officerTransferSchema.safeParse({
    toAgencyId: body.targetAgencyId,
    reason: body.reason,
    publicNote: "",
    internalNote: "",
  });

  if (!parsed.success) {
    return feError(
      parsed.error.issues[0]?.message ?? "Data pengalihan tidak valid.",
      400,
      "VALIDATION_ERROR",
      request,
    );
  }

  if (parsed.data.toAgencyId === authz.ticket.agency_id) {
    return feError("Instansi tujuan harus berbeda dari instansi saat ini.", 400, "SAME_AGENCY", request);
  }

  const admin = createAdminClient();
  const { data: targetAgency } = await admin
    .from("agencies")
    .select("id, name, is_active")
    .eq("id", parsed.data.toAgencyId)
    .maybeSingle<{ id: string; name: string; is_active: boolean }>();

  if (!targetAgency || !targetAgency.is_active) {
    return feError("Instansi tujuan tidak ditemukan atau tidak aktif.", 404, "AGENCY_NOT_FOUND", request);
  }

  const publicNote = `Laporan dialihkan ke ${targetAgency.name}. Alasan: ${parsed.data.reason}`;
  const auditPayload = {
    from_agency_id: authz.ticket.agency_id,
    to_agency_id: targetAgency.id,
    reason: parsed.data.reason,
    public_note: publicNote,
  };

  const { data: rows, error, conflict } = await runWithAuditChainRetry({
    ticketId: authz.ticket.id,
    actorId: staff.id,
    eventType: "TRANSFERRED",
    payload: auditPayload,
    execute: async ({ expectedSeq, prevHash, currentHash, nowIso }) => {
      const res = await admin.rpc("officer_transfer_ticket_atomic", {
        p_ticket_id: authz.ticket.id,
        p_actor_id: staff.id,
        p_from_agency_id: authz.ticket.agency_id,
        p_to_agency_id: targetAgency.id,
        p_reason: parsed.data.reason,
        p_public_note: publicNote,
        p_internal_note: null,
        p_audit_payload: auditPayload,
        p_prev_hash: prevHash,
        p_current_hash: currentHash,
        p_expected_seq: expectedSeq,
        p_now: nowIso,
      });
      return {
        data: res.data as Array<{ result_status: string }> | null,
        error: res.error ? { code: res.error.code, message: res.error.message } : null,
      };
    },
  });

  if (conflict || error || !rows || rows[0]?.result_status !== "OK") {
    return feError("Gagal mengalihkan tiket.", 409, "TRANSFER_FAILED", request);
  }

  const [ticketRes, auditRes] = await Promise.all([
    admin.from("tickets").select("*").eq("id", id).single<Ticket>(),
    admin
      .from("audit_logs")
      .select("*")
      .eq("ticket_id", id)
      .order("sequence_number", { ascending: false })
      .limit(1)
      .maybeSingle<AuditLog>(),
  ]);

  if (!ticketRes.data) {
    return feError("Tiket tidak ditemukan.", 404, "NOT_FOUND", request);
  }

  const [ticket] = await hydrateFeTickets([ticketRes.data], staff);
  const codeMap = new Map([[ticket.id, ticket.trackingCode]]);
  const [auditEvent] = auditRes.data
    ? await hydrateFeAuditEvents([auditRes.data], codeMap, staff)
    : [];

  return feJson({ ticket, auditEvent }, 200, request);
}
