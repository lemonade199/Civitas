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
import {
  canTransitionStatus,
  officerStatusUpdateSchema,
  resolveStatusEventType,
} from "@/lib/validations/officer";
import type { AuditLog, Ticket, TicketStatus } from "@/types/database";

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

  const { id } = await context.params;
  const authz = await authorizeOfficerTicket(staff, id);
  if (!authz.ok) {
    return feError(authz.error, authz.status, "AUTHORIZATION_ERROR", request);
  }

  let body: { status?: TicketStatus; publicNote?: string };
  try {
    body = await request.json();
  } catch {
    return feError("Body JSON tidak valid.", 400, "INVALID_JSON", request);
  }

  const parsed = officerStatusUpdateSchema.safeParse({
    status: body.status,
    publicNote: body.publicNote ?? "",
    internalNote: "",
  });

  if (!parsed.success) {
    return feError(
      parsed.error.issues[0]?.message ?? "Input status tidak valid.",
      400,
      "VALIDATION_ERROR",
      request,
    );
  }

  if (!canTransitionStatus(authz.ticket.status, parsed.data.status)) {
    return feError("Transisi status tiket tidak diizinkan.", 409, "INVALID_TRANSITION", request);
  }

  const eventType = resolveStatusEventType(authz.ticket.status, parsed.data.status);
  const auditPayload = {
    from_status: authz.ticket.status,
    to_status: parsed.data.status,
    public_note: parsed.data.publicNote || null,
  };

  const admin = createAdminClient();
  const { data: rows, error, conflict } = await runWithAuditChainRetry({
    ticketId: authz.ticket.id,
    actorId: staff.id,
    eventType,
    payload: auditPayload,
    execute: async ({ expectedSeq, prevHash, currentHash, nowIso }) => {
      const res = await admin.rpc("officer_update_ticket_status_atomic", {
        p_ticket_id: authz.ticket.id,
        p_actor_id: staff.id,
        p_expected_status: authz.ticket.status,
        p_expected_agency_id: staff.role !== "ADMIN" ? staff.agencyId : null,
        p_new_status: parsed.data.status,
        p_public_note: parsed.data.publicNote || null,
        p_internal_note: null,
        p_event_type: eventType,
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
    return feError("Gagal memperbarui status tiket.", 409, "STATUS_UPDATE_FAILED", request);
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
