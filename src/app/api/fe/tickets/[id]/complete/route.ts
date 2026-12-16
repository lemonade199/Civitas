import { authorizeOfficerTicket, runWithAuditChainRetry } from "@/lib/server/officer";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  feError,
  feJson,
  feOptions,
  getBearerStaff,
  hydrateFeAuditEvents,
  hydrateFeTickets,
  sanitizeFeAttachment,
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

  if (authz.ticket.status === "COMPLETED" || authz.ticket.status === "REJECTED") {
    return feError("Tiket sudah berstatus final.", 409, "STATUS_CONFLICT", request);
  }

  let body: {
    resolutionNote?: string;
    files?: Array<{ name: string; sizeKb: number; type: string; previewUrl?: string }>;
  };
  try {
    body = await request.json();
  } catch {
    return feError("Body JSON tidak valid.", 400, "INVALID_JSON", request);
  }

  const resolutionNote = (body.resolutionNote ?? "").trim();
  if (resolutionNote.length < 5) {
    return feError("Catatan penyelesaian minimal 5 karakter.", 400, "VALIDATION_ERROR", request);
  }

  const rawFiles = Array.isArray(body.files) ? body.files.slice(0, 5) : [];
  const sanitizedFiles = [];
  for (const f of rawFiles) {
    const res = sanitizeFeAttachment(f, authz.ticket.id, "completion-");
    if (!res.ok) {
      return feError(res.error, 400, "VALIDATION_ERROR", request);
    }
    sanitizedFiles.push(res);
  }

  const admin = createAdminClient();
  const nowIso = new Date().toISOString();

  const auditPayload = {
    from_status: authz.ticket.status,
    to_status: "COMPLETED",
    public_note: resolutionNote,
    evidence_count: sanitizedFiles.length,
  };

  const { data: rows, error, conflict } = await runWithAuditChainRetry({
    ticketId: authz.ticket.id,
    actorId: staff.id,
    eventType: "COMPLETED",
    payload: auditPayload,
    execute: async ({ expectedSeq, prevHash, currentHash, nowIso: rpcNow }) => {
      const res = await admin.rpc("officer_update_ticket_status_atomic", {
        p_ticket_id: authz.ticket.id,
        p_actor_id: staff.id,
        p_expected_status: authz.ticket.status,
        p_expected_agency_id: staff.role !== "ADMIN" ? staff.agencyId : null,
        p_new_status: "COMPLETED",
        p_public_note: resolutionNote,
        p_internal_note: null,
        p_event_type: "COMPLETED",
        p_audit_payload: auditPayload,
        p_prev_hash: prevHash,
        p_current_hash: currentHash,
        p_expected_seq: expectedSeq,
        p_now: rpcNow,
      });
      return {
        data: res.data as Array<{ result_status: string }> | null,
        error: res.error ? { code: res.error.code, message: res.error.message } : null,
      };
    },
  });

  if (conflict || error || !rows || rows[0]?.result_status !== "OK") {
    return feError("Gagal menyelesaikan tiket.", 409, "COMPLETE_FAILED", request);
  }

  if (sanitizedFiles.length > 0) {
    await admin.from("ticket_evidence").insert(
      sanitizedFiles.map((f) => ({
        ticket_id: authz.ticket.id,
        kind: "COMPLETION",
        is_public: true,
        storage_path: f.storagePath,
        file_name: f.fileName,
        mime_type: f.mimeType,
        file_size: f.fileSize,
        uploaded_by: staff.id,
        uploaded_at: nowIso,
      })),
    );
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
