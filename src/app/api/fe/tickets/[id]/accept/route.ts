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

  if (authz.ticket.status !== "NEW") {
    return feError("Tiket hanya dapat diterima saat berstatus BARU.", 409, "STATUS_CONFLICT", request);
  }

  const publicNote = `Laporan diterima oleh ${staff.fullName} untuk ditindaklanjuti.`;
  const auditPayload = {
    from_status: "NEW",
    to_status: "ACCEPTED",
    public_note: publicNote,
  };

  const admin = createAdminClient();
  const { data: rows, error, conflict } = await runWithAuditChainRetry({
    ticketId: authz.ticket.id,
    actorId: staff.id,
    eventType: "ACCEPTED",
    payload: auditPayload,
    execute: async ({ expectedSeq, prevHash, currentHash, nowIso }) => {
      const res = await admin.rpc("officer_update_ticket_status_atomic", {
        p_ticket_id: authz.ticket.id,
        p_actor_id: staff.id,
        p_expected_status: authz.ticket.status,
        p_expected_agency_id: staff.role !== "ADMIN" ? staff.agencyId : null,
        p_new_status: "ACCEPTED",
        p_public_note: publicNote,
        p_internal_note: null,
        p_event_type: "ACCEPTED",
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
    return feError("Gagal menerima tiket.", 409, "ACCEPT_FAILED", request);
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
    return feError("Tiket tidak ditemukan setelah pembaruan.", 404, "NOT_FOUND", request);
  }

  const [ticket] = await hydrateFeTickets([ticketRes.data], staff);
  const codeMap = new Map([[ticket.id, ticket.trackingCode]]);
  const [auditEvent] = auditRes.data
    ? await hydrateFeAuditEvents([auditRes.data], codeMap, staff)
    : [];

  return feJson({ ticket, auditEvent }, 200, request);
}
