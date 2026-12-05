import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured } from "@/lib/supabase/env";
import { isSameOriginRequest } from "@/lib/server/origin";
import { getSupportFingerprint } from "@/lib/server/rate-limit";
import { checkDistributedRateLimit } from "@/lib/server/rate-limit-distributed";
import { TRACKING_CODE_REGEX } from "@/lib/validations/report";

const NO_STORE = { "Cache-Control": "no-store" };

export async function POST(
  request: Request,
  context: { params: Promise<{ code: string }> },
) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json(
      { error: "Permintaan lintas situs tidak diizinkan." },
      { status: 403, headers: NO_STORE },
    );
  }

  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json(
      { error: "Layanan dukungan sedang tidak tersedia." },
      { status: 503, headers: NO_STORE },
    );
  }

  const rate = await checkDistributedRateLimit("support", request, 10);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Terlalu banyak permintaan dukungan. Coba sebentar lagi." },
      {
        status: 429,
        headers: {
          ...NO_STORE,
          "Retry-After": String(rate.retryAfterSeconds),
        },
      },
    );
  }

  const { code } = await context.params;
  let trackingCode = "";
  try {
    trackingCode = decodeURIComponent(code).trim().toUpperCase();
  } catch {
    return NextResponse.json(
      { error: "Kode tracking tidak valid." },
      { status: 400, headers: NO_STORE },
    );
  }

  if (!TRACKING_CODE_REGEX.test(trackingCode)) {
    return NextResponse.json(
      { error: "Format kode tracking tidak valid." },
      { status: 400, headers: NO_STORE },
    );
  }

  const fingerprint = getSupportFingerprint(request);
  if (!fingerprint) {
    return NextResponse.json(
      { error: "Layanan dukungan belum dikonfigurasi." },
      { status: 503, headers: NO_STORE },
    );
  }

  const admin = createAdminClient();
  const { data: rows, error } = await admin.rpc("support_ticket_atomic", {
    p_tracking_code: trackingCode,
    p_fingerprint: fingerprint,
  });

  if (error || !Array.isArray(rows) || rows.length === 0) {
    return NextResponse.json(
      { error: "Gagal mencatat dukungan laporan." },
      { status: 500, headers: NO_STORE },
    );
  }

  const result = rows[0] as {
    result_status: string;
    support_count: number;
    urgency_score: number;
  };

  if (result.result_status === "NOT_FOUND") {
    return NextResponse.json(
      { error: "Laporan tidak ditemukan." },
      { status: 404, headers: NO_STORE },
    );
  }

  if (result.result_status === "CLOSED") {
    return NextResponse.json(
      { error: "Laporan sudah selesai atau ditutup dan tidak dapat didukung lagi." },
      { status: 409, headers: NO_STORE },
    );
  }

  if (result.result_status === "ALREADY_SUPPORTED") {
    return NextResponse.json(
      { error: "Anda sudah mendukung laporan ini.", alreadySupported: true },
      { status: 409, headers: NO_STORE },
    );
  }

  return NextResponse.json(
    {
      supportCount: result.support_count,
      urgencyScore: result.urgency_score,
    },
    { headers: NO_STORE },
  );
}
