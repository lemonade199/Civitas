import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured } from "@/lib/supabase/env";
import { checkRateLimit, getClientFingerprint } from "@/lib/server/rate-limit";

export async function POST(
  request: Request,
  context: { params: Promise<{ code: string }> },
) {
  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json(
      { error: "Database Supabase belum dikonfigurasi." },
      { status: 503 },
    );
  }

  const fingerprint = getClientFingerprint(request);
  const rate = checkRateLimit(`support:${fingerprint}`, 10);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Terlalu banyak permintaan dukungan. Coba sebentar lagi." },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      },
    );
  }

  const { code } = await context.params;
  const trackingCode = decodeURIComponent(code).trim().toUpperCase();
  if (!trackingCode) {
    return NextResponse.json(
      { error: "Kode tracking tidak valid." },
      { status: 400 },
    );
  }

  const admin = createAdminClient();
  const { data: ticket, error: ticketErr } = await admin
    .from("tickets")
    .select("id, status, support_count, urgency_score")
    .eq("tracking_code", trackingCode)
    .maybeSingle();

  if (
    ticketErr ||
    !ticket ||
    ticket.status === "COMPLETED" ||
    ticket.status === "REJECTED"
  ) {
    return NextResponse.json(
      { error: "Laporan aktif tidak ditemukan." },
      { status: 404 },
    );
  }

  const { error: supportErr } = await admin.from("ticket_supports").insert({
    ticket_id: ticket.id,
    fingerprint,
  });

  if (supportErr) {
    if (supportErr.code === "23505") {
      return NextResponse.json(
        { error: "Anda sudah mendukung laporan ini.", alreadySupported: true },
        { status: 409 },
      );
    }
    return NextResponse.json(
      { error: "Gagal mencatat dukungan." },
      { status: 500 },
    );
  }

  const nextSupport = ticket.support_count + 1;
  const nextUrgency = Math.min(100, ticket.urgency_score + 2);

  const { error: updateErr } = await admin
    .from("tickets")
    .update({
      support_count: nextSupport,
      urgency_score: nextUrgency,
    })
    .eq("id", ticket.id);

  if (updateErr) {
    return NextResponse.json(
      { error: "Gagal memperbarui jumlah dukungan." },
      { status: 500 },
    );
  }

  return NextResponse.json({
    supportCount: nextSupport,
    urgencyScore: nextUrgency,
  });
}
