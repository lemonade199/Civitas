import { NextResponse } from "next/server";
import { requireAdminApiRequest } from "@/lib/server/admin";
import { runWithAuditChainRetry } from "@/lib/server/officer";
import { getRuntimeSettings } from "@/lib/server/settings";
import { computeSlaDeadline } from "@/lib/server/triage";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  ADMIN_UUID_REGEX,
  adminSlaUpdateSchema,
} from "@/lib/validations/admin";
import type { TicketStatus } from "@/types/database";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const noStore = { "Cache-Control": "no-store" };
  const gate = await requireAdminApiRequest(request, "admin:ticket-sla", 30);
  if (!gate.ok) return gate.response;

  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
  if (!contentType.includes("application/json")) {
    return NextResponse.json(
      { error: "Content-Type harus application/json." },
      { status: 415, headers: noStore },
    );
  }

  const { id } = await context.params;
  if (!ADMIN_UUID_REGEX.test(id)) {
    return NextResponse.json(
      { error: "ID tiket tidak valid." },
      { status: 400, headers: noStore },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Body JSON tidak valid." },
      { status: 400, headers: noStore },
    );
  }

  const parsed = adminSlaUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Input SLA tidak valid." },
      { status: 400, headers: noStore },
    );
  }

  const admin = createAdminClient();
  const { data: ticket, error: ticketErr } = await admin
    .from("tickets")
    .select("id, status, created_at, sla_duration_minutes, sla_deadline")
    .eq("id", id)
    .maybeSingle<{
      id: string;
      status: TicketStatus;
      created_at: string;
      sla_duration_minutes: number;
      sla_deadline: string;
    }>();

  if (ticketErr) {
    return NextResponse.json(
      { error: "Gagal memuat data tiket." },
      { status: 500, headers: noStore },
    );
  }
  if (!ticket) {
    return NextResponse.json(
      { error: "Tiket tidak ditemukan." },
      { status: 404, headers: noStore },
    );
  }
  if (ticket.status === "COMPLETED" || ticket.status === "REJECTED") {
    return NextResponse.json(
      { error: "Target SLA tiket berstatus final tidak dapat diubah." },
      { status: 409, headers: noStore },
    );
  }

  const settings = await getRuntimeSettings(admin);
  const newDeadlineIso = computeSlaDeadline(
    new Date(ticket.created_at),
    parsed.data.slaDurationMinutes,
    settings.slaMode,
  ).toISOString();

  const { data: rows, error: rpcErr, conflict } = await runWithAuditChainRetry({
    ticketId: ticket.id,
    actorId: gate.staff.id,
    eventType: "SLA_CHANGED",
    payload: async (attempt) => {
      let current = ticket;
      if (attempt > 0) {
        const { data: fresh } = await admin
          .from("tickets")
          .select("id, status, created_at, sla_duration_minutes, sla_deadline")
          .eq("id", ticket.id)
          .maybeSingle<{
            id: string;
            status: TicketStatus;
            created_at: string;
            sla_duration_minutes: number;
            sla_deadline: string;
          }>();
        if (fresh) {
          current = fresh;
        }
      }
      return {
        old_sla_duration_minutes: current.sla_duration_minutes,
        new_sla_duration_minutes: parsed.data.slaDurationMinutes,
        old_sla_deadline: current.sla_deadline,
        new_sla_deadline: newDeadlineIso,
        sla_mode: settings.slaMode,
        reason: parsed.data.reason,
      };
    },
    execute: async ({ expectedSeq, prevHash, currentHash, nowIso, payload }) => {
      const res = await admin.rpc("admin_update_ticket_sla_atomic", {
        p_ticket_id: ticket.id,
        p_actor_id: gate.staff.id,
        p_new_sla_duration_minutes: parsed.data.slaDurationMinutes,
        p_new_sla_deadline: newDeadlineIso,
        p_reason: parsed.data.reason,
        p_audit_payload: payload,
        p_prev_hash: prevHash,
        p_current_hash: currentHash,
        p_expected_seq: expectedSeq,
        p_now: nowIso,
      });
      return {
        data: res.data as Array<{ result_status: string }> | null,
        error: res.error
          ? { code: res.error.code, message: res.error.message }
          : null,
      };
    },
  });

  if (conflict) {
    return NextResponse.json(
      { error: "Terjadi pembaruan bersamaan. Muat ulang dan coba lagi." },
      { status: 409, headers: noStore },
    );
  }
  if (rpcErr || !rows || rows.length === 0) {
    return NextResponse.json(
      { error: "Gagal memperbarui target SLA." },
      { status: 500, headers: noStore },
    );
  }

  const resultStatus = rows[0].result_status;
  if (resultStatus === "CLOSED") {
    return NextResponse.json(
      { error: "Target SLA tiket berstatus final tidak dapat diubah." },
      { status: 409, headers: noStore },
    );
  }
  if (resultStatus === "NOT_FOUND") {
    return NextResponse.json(
      { error: "Tiket tidak ditemukan." },
      { status: 404, headers: noStore },
    );
  }
  if (resultStatus === "INVALID_REASON" || resultStatus === "INVALID_SLA") {
    return NextResponse.json(
      { error: "Data perubahan SLA tidak valid." },
      { status: 400, headers: noStore },
    );
  }
  if (resultStatus !== "OK") {
    return NextResponse.json(
      { error: "Gagal memperbarui target SLA." },
      { status: 500, headers: noStore },
    );
  }

  return NextResponse.json(
    {
      ok: true,
      slaDurationMinutes: parsed.data.slaDurationMinutes,
      slaDeadline: newDeadlineIso,
    },
    { status: 200, headers: noStore },
  );
}
