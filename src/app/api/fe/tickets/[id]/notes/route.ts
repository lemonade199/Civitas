import { authorizeOfficerTicket, runWithAuditChainRetry } from "@/lib/server/officer";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  feError,
  feJson,
  feOptions,
  getBearerStaff,
  hydrateFeAuditEvents,
} from "@/lib/server/fe-adapter";
import { officerNoteSchema } from "@/lib/validations/officer";
import type { AuditLog } from "@/types/database";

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
    return feError("Tiket berstatus final tidak dapat ditambahkan catatan.", 409, "STATUS_CONFLICT", request);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return feError("Body JSON tidak valid.", 400, "INVALID_JSON", request);
  }

  const parsed = officerNoteSchema.safeParse(body);
  if (!parsed.success) {
    return feError(
      parsed.error.issues[0]?.message ?? "Catatan tidak valid.",
      400,
      "VALIDATION_ERROR",
      request,
    );
  }

  const auditPayload = {
    public_note: parsed.data.publicNote || null,
    has_internal_note: Boolean(parsed.data.internalNote),
  };

  const admin = createAdminClient();
  const { data: rows, error, conflict } = await runWithAuditChainRetry({
    ticketId: authz.ticket.id,
    actorId: staff.id,
    eventType: "NOTE_ADDED",
    payload: auditPayload,
    execute: async ({ expectedSeq, prevHash, currentHash, nowIso }) => {
      const res = await admin.rpc("officer_add_ticket_note_atomic", {
        p_ticket_id: authz.ticket.id,
        p_actor_id: staff.id,
        p_expected_agency_id: staff.role !== "ADMIN" ? staff.agencyId : null,
        p_public_note: parsed.data.publicNote || null,
        p_internal_note: parsed.data.internalNote || null,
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
    return feError("Gagal menambahkan catatan.", 409, "NOTE_FAILED", request);
  }

  const [ticketRowRes, latestAuditRes] = await Promise.all([
    admin.from("tickets").select("tracking_code").eq("id", id).maybeSingle<{ tracking_code: string }>(),
    admin
      .from("audit_logs")
      .select("*")
      .eq("ticket_id", id)
      .order("sequence_number", { ascending: false })
      .limit(1)
      .maybeSingle<AuditLog>(),
  ]);

  const codeMap = new Map([[authz.ticket.id, ticketRowRes.data?.tracking_code ?? ""]]);
  const [auditEvent] = latestAuditRes.data
    ? await hydrateFeAuditEvents([latestAuditRes.data], codeMap, staff)
    : [];

  return feJson({ auditEvent }, 201, request);
}
