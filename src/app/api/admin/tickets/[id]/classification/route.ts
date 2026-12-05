import { NextResponse } from "next/server";
import { requireAdminApiRequest } from "@/lib/server/admin";
import { runWithAuditChainRetry } from "@/lib/server/officer";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  ADMIN_UUID_REGEX,
  adminClassificationUpdateSchema,
} from "@/lib/validations/admin";
import type { TicketPriority, TicketStatus } from "@/types/database";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const noStore = { "Cache-Control": "no-store" };
  const gate = await requireAdminApiRequest(
    request,
    "admin:ticket-classification",
    30,
  );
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

  const parsed = adminClassificationUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ??
          "Input koreksi klasifikasi tidak valid.",
      },
      { status: 400, headers: noStore },
    );
  }

  const admin = createAdminClient();
  const [ticketRes, agencyRes] = await Promise.all([
    admin
      .from("tickets")
      .select("id, status, category, priority, urgency_score, agency_id")
      .eq("id", id)
      .maybeSingle<{
        id: string;
        status: TicketStatus;
        category: string;
        priority: TicketPriority;
        urgency_score: number;
        agency_id: string;
      }>(),
    admin
      .from("agencies")
      .select("id, is_active")
      .eq("id", parsed.data.agencyId)
      .maybeSingle<{ id: string; is_active: boolean }>(),
  ]);

  if (ticketRes.error || agencyRes.error) {
    return NextResponse.json(
      { error: "Gagal memeriksa data tiket atau instansi." },
      { status: 500, headers: noStore },
    );
  }
  if (!ticketRes.data) {
    return NextResponse.json(
      { error: "Tiket tidak ditemukan." },
      { status: 404, headers: noStore },
    );
  }
  if (
    ticketRes.data.status === "COMPLETED" ||
    ticketRes.data.status === "REJECTED"
  ) {
    return NextResponse.json(
      { error: "Klasifikasi tiket berstatus final tidak dapat diubah." },
      { status: 409, headers: noStore },
    );
  }
  if (!agencyRes.data || !agencyRes.data.is_active) {
    return NextResponse.json(
      { error: "Instansi tujuan tidak ditemukan atau tidak aktif." },
      { status: 404, headers: noStore },
    );
  }

  const { data: rows, error: rpcErr, conflict } = await runWithAuditChainRetry({
    ticketId: ticketRes.data.id,
    actorId: gate.staff.id,
    eventType: "CLASSIFICATION_CHANGED",
    payload: async (attempt) => {
      let current = ticketRes.data!;
      if (attempt > 0) {
        const { data: fresh } = await admin
          .from("tickets")
          .select("id, status, category, priority, urgency_score, agency_id")
          .eq("id", ticketRes.data!.id)
          .maybeSingle<{
            id: string;
            status: TicketStatus;
            category: string;
            priority: TicketPriority;
            urgency_score: number;
            agency_id: string;
          }>();
        if (fresh) {
          current = fresh;
        }
      }
      return {
        old_category: current.category,
        new_category: parsed.data.category,
        old_priority: current.priority,
        new_priority: parsed.data.priority,
        old_urgency_score: current.urgency_score,
        new_urgency_score: parsed.data.urgencyScore,
        old_agency_id: current.agency_id,
        new_agency_id: parsed.data.agencyId,
        reason: parsed.data.reason,
      };
    },
    execute: async ({ expectedSeq, prevHash, currentHash, nowIso, payload }) => {
      const res = await admin.rpc("admin_update_classification_atomic", {
        p_ticket_id: ticketRes.data!.id,
        p_actor_id: gate.staff.id,
        p_category: parsed.data.category,
        p_priority: parsed.data.priority,
        p_urgency_score: parsed.data.urgencyScore,
        p_agency_id: parsed.data.agencyId,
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
      { error: "Gagal menyimpan koreksi klasifikasi." },
      { status: 500, headers: noStore },
    );
  }

  const resultStatus = rows[0].result_status;
  if (resultStatus === "CLOSED") {
    return NextResponse.json(
      { error: "Klasifikasi tiket berstatus final tidak dapat diubah." },
      { status: 409, headers: noStore },
    );
  }
  if (resultStatus === "TARGET_INACTIVE") {
    return NextResponse.json(
      { error: "Instansi tujuan tidak aktif." },
      { status: 409, headers: noStore },
    );
  }
  if (resultStatus === "NOT_FOUND") {
    return NextResponse.json(
      { error: "Tiket tidak ditemukan." },
      { status: 404, headers: noStore },
    );
  }
  if (resultStatus !== "OK") {
    return NextResponse.json(
      { error: "Gagal menyimpan koreksi klasifikasi." },
      { status: 500, headers: noStore },
    );
  }

  return NextResponse.json({ ok: true }, { status: 200, headers: noStore });
}
