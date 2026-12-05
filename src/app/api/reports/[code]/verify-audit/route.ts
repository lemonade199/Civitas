import { NextResponse } from "next/server";
import { verifyPublicTicketAuditByCode } from "@/lib/server/audit-logs";
import { checkDistributedRateLimit } from "@/lib/server/rate-limit-distributed";

export async function GET(
  request: Request,
  context: { params: Promise<{ code: string }> },
) {
  const rate = await checkDistributedRateLimit("verify-audit", request, 30);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Terlalu banyak permintaan verifikasi audit. Coba sebentar lagi." },
      {
        status: 429,
        headers: {
          "Cache-Control": "no-store",
          "Retry-After": String(rate.retryAfterSeconds),
        },
      },
    );
  }

  const { code } = await context.params;
  const result = await verifyPublicTicketAuditByCode(code);

  switch (result.status) {
    case "invalid_code":
      return NextResponse.json(
        { error: "Format kode tracking tidak valid." },
        { status: 400, headers: { "Cache-Control": "no-store" } },
      );
    case "unconfigured":
      return NextResponse.json(
        { error: "Layanan verifikasi audit belum tersedia." },
        { status: 503, headers: { "Cache-Control": "no-store" } },
      );
    case "not_found":
      return NextResponse.json(
        { error: "Laporan tidak ditemukan." },
        { status: 404, headers: { "Cache-Control": "no-store" } },
      );
    case "error":
      return NextResponse.json(
        { error: "Gagal memverifikasi integritas audit laporan." },
        { status: 500, headers: { "Cache-Control": "no-store" } },
      );
    case "found":
      return NextResponse.json(result.verification, {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      });
  }
}
