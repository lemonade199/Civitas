import { NextResponse } from "next/server";
import { getCurrentStaff } from "@/lib/auth/session";
import { isSameOriginRequest } from "@/lib/server/origin";
import { checkDistributedRateLimitByKey } from "@/lib/server/rate-limit-distributed";
import {
  authorizeOfficerTicket,
  runWithAuditChainRetry,
} from "@/lib/server/officer";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured } from "@/lib/supabase/env";
import {
  canTransitionStatus,
  officerStatusUpdateSchema,
  resolveStatusEventType,
} from "@/lib/validations/officer";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json(
      { error: "Permintaan lintas situs tidak diizinkan." },
      { status: 403 },
    );
  }
  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json(
      { error: "Layanan backend belum tersedia." },
      { status: 503 },
    );
  }

  const staff = await getCurrentStaff();
  if (!staff) {
    return NextResponse.json({ error: "Autentikasi diperlukan." }, { status: 401 });
  }
  if (!staff.isActive || (staff.role !== "ADMIN" && !staff.agencyId)) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const rate = await checkDistributedRateLimitByKey(
    `officer:status:${staff.id}`,
    30,
  );
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Terlalu banyak permintaan. Coba sebentar lagi." },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      },
    );
  }

  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
  if (!contentType.includes("application/json")) {
    return NextResponse.json(
      { error: "Content-Type harus application/json." },
      { status: 415 },
    );
  }

  const { id } = await context.params;
  const authz = await authorizeOfficerTicket(staff, id);
  if (!authz.ok) {
    return NextResponse.json({ error: authz.error }, { status: authz.status });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Body JSON tidak valid." }, { status: 400 });
  }

  const parsed = officerStatusUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Input status tidak valid." },
      { status: 400 },
    );
  }

  if (!canTransitionStatus(authz.ticket.status, parsed.data.status)) {
    return NextResponse.json(
      { error: "Transisi status tiket tidak diizinkan." },
      { status: 409 },
    );
  }

  const eventType = resolveStatusEventType(
    authz.ticket.status,
    parsed.data.status,
  );
  const auditPayload = {
    from_status: authz.ticket.status,
    to_status: parsed.data.status,
    public_note: parsed.data.publicNote || null,
    has_internal_note: Boolean(parsed.data.internalNote),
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
        p_internal_note: parsed.data.internalNote || null,
        p_event_type: eventType,
        p_audit_payload: auditPayload,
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
      { error: "Terjadi pembaruan bersamaan. Muat ulang halaman dan coba lagi." },
      { status: 409 },
    );
  }

  if (error || !rows || rows.length === 0) {
    return NextResponse.json(
      { error: "Gagal memperbarui status tiket." },
      { status: 500 },
    );
  }

  const resultStatus = rows[0].result_status;
  if (resultStatus === "STATUS_CONFLICT") {
    return NextResponse.json(
      { error: "Status tiket telah berubah. Muat ulang halaman." },
      { status: 409 },
    );
  }
  if (resultStatus === "AGENCY_MISMATCH") {
    return NextResponse.json(
      { error: "Tiket telah dialihkan ke instansi lain." },
      { status: 403 },
    );
  }
  if (resultStatus === "CLOSED") {
    return NextResponse.json(
      { error: "Tiket sudah berstatus final dan tidak dapat diubah." },
      { status: 409 },
    );
  }
  if (resultStatus === "NOT_FOUND") {
    return NextResponse.json(
      { error: "Tiket tidak ditemukan." },
      { status: 404 },
    );
  }
  if (resultStatus !== "OK") {
    return NextResponse.json(
      { error: "Gagal memperbarui status tiket." },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true, status: parsed.data.status });
}
