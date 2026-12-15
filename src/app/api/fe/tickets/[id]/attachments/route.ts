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

  let body: { name?: string; sizeKb?: number; type?: string; previewUrl?: string };
  try {
    body = await request.json();
  } catch {
    return feError("Body JSON tidak valid.", 400, "INVALID_JSON", request);
  }

  const fileName = (body.name ?? "").trim();
  if (!fileName) {
    return feError("Nama file lampiran wajib diisi.", 400, "VALIDATION_ERROR", request);
  }

  const admin = createAdminClient();
  const nowIso = new Date().toISOString();
  const mimeType = body.type || "image/jpeg";
  const fileSize = Math.max(1024, Math.round((body.sizeKb || 1) * 1024));

  const auditPayload = {
    file_name: fileName,
    mime_type: mimeType,
    file_size: fileSize,
    public_note: `Petugas mengunggah bukti lapangan: ${fileName}`,
  };

  const { data: rows, error, conflict } = await runWithAuditChainRetry({
    ticketId: authz.ticket.id,
    actorId: staff.id,
    eventType: "EVIDENCE_UPLOADED",
    payload: auditPayload,
    execute: async ({ expectedSeq, prevHash, currentHash, nowIso: rpcNow }) => {
      const res = await admin.rpc("officer_record_evidence_atomic", {
        p_ticket_id: authz.ticket.id,
        p_actor_id: staff.id,
        p_expected_agency_id: staff.role !== "ADMIN" ? staff.agencyId : null,
        p_kind: "COMPLETION",
        p_is_public: true,
        p_storage_path: `fe/${authz.ticket.id}/${fileName}`,
        p_file_name: fileName,
        p_mime_type: mimeType,
        p_file_size: fileSize,
        p_public_note: `Petugas mengunggah bukti lapangan: ${fileName}`,
        p_internal_note: null,
        p_audit_payload: auditPayload,
        p_prev_hash: prevHash,
        p_current_hash: currentHash,
        p_expected_seq: expectedSeq,
        p_now: rpcNow ?? nowIso,
      });
      return {
        data: res.data as Array<{ result_status: string }> | null,
        error: res.error ? { code: res.error.code, message: res.error.message } : null,
      };
    },
  });

  if (conflict || error || !rows || rows[0]?.result_status !== "OK") {
    return feError("Gagal mengunggah bukti lapangan.", 409, "EVIDENCE_FAILED", request);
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

  return feJson({ ticket, auditEvent }, 201, request);
}
