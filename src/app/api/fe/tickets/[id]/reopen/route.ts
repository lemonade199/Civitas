import { runWithAuditChainRetry } from "@/lib/server/officer";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  feError,
  feJson,
  feOptions,
  getBearerStaff,
  hydrateFeAuditEvents,
  hydrateFeTickets,
} from "@/lib/server/fe-adapter";
import { UUID_REGEX } from "@/lib/validations/officer";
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
  if (staff.role !== "ADMIN") {
    return feError("Hanya Administrator yang dapat membuka kembali tiket final.", 403, "FORBIDDEN", request);
  }

  const { id } = await context.params;
  if (!UUID_REGEX.test(id)) {
    return feError("ID tiket tidak valid.", 400, "INVALID_ID", request);
  }

  let body: { reason?: string };
  try {
    body = await request.json();
  } catch {
    return feError("Body JSON tidak valid.", 400, "INVALID_JSON", request);
  }

  const reason = (body.reason ?? "").trim();
  if (reason.length < 5) {
    return feError("Alasan pembukaan kembali minimal 5 karakter.", 400, "VALIDATION_ERROR", request);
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

  if (existing.status !== "COMPLETED" && existing.status !== "REJECTED") {
    return feError("Hanya tiket berstatus final yang dapat dibuka kembali.", 409, "STATUS_CONFLICT", request);
  }

  const publicNote = `Tiket dibuka kembali oleh Admin. Alasan: ${reason}`;
  const auditPayload = {
    from_status: existing.status,
    to_status: "IN_PROGRESS",
    reason,
    public_note: publicNote,
  };

  const { error: chainErr } = await runWithAuditChainRetry({
    ticketId: existing.id,
    actorId: staff.id,
    eventType: "STATUS_CHANGED",
    payload: auditPayload,
    execute: async ({ expectedSeq, prevHash, currentHash, nowIso }) => {
      const { error: updErr } = await admin
        .from("tickets")
        .update({
          status: "IN_PROGRESS",
          completed_at: null,
          updated_at: nowIso,
        })
        .eq("id", existing.id);

      if (updErr) {
        return { data: null, error: { code: updErr.code, message: updErr.message } };
      }

      const [evRes, auditRes] = await Promise.all([
        admin.from("ticket_events").insert({
          ticket_id: existing.id,
          actor_id: staff.id,
          event_type: "STATUS_CHANGED",
          old_value: { status: existing.status },
          new_value: { status: "IN_PROGRESS" },
          public_note: publicNote,
          created_at: nowIso,
        }),
        admin.from("audit_logs").insert({
          ticket_id: existing.id,
          sequence_number: expectedSeq,
          event_type: "STATUS_CHANGED",
          payload: auditPayload,
          actor_id: staff.id,
          prev_hash: prevHash,
          current_hash: currentHash,
          created_at: nowIso,
        }),
      ]);

      const err = evRes.error ?? auditRes.error;
      return {
        data: err ? null : true,
        error: err ? { code: err.code, message: err.message } : null,
      };
    },
  });

  if (chainErr) {
    return feError("Gagal membuka kembali tiket.", 500, "REOPEN_FAILED", request);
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
