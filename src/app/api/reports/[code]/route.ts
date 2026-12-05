import { NextResponse } from "next/server";
import { getPublicTicketByCode } from "@/lib/server/public-tracking";
import { checkDistributedRateLimit } from "@/lib/server/rate-limit-distributed";

export async function GET(
  request: Request,
  context: { params: Promise<{ code: string }> },
) {
  const rate = await checkDistributedRateLimit("track", request, 30);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Terlalu banyak permintaan pelacakan. Coba sebentar lagi." },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      },
    );
  }

  const { code } = await context.params;
  const result = await getPublicTicketByCode(code);

  switch (result.status) {
    case "invalid_code":
      return NextResponse.json(
        { error: "Format kode tracking tidak valid." },
        { status: 400 },
      );
    case "unconfigured":
      return NextResponse.json(
        { error: "Layanan pelacakan belum tersedia." },
        { status: 503 },
      );
    case "not_found":
      return NextResponse.json(
        { error: "Laporan tidak ditemukan." },
        { status: 404 },
      );
    case "error":
      return NextResponse.json(
        { error: "Gagal memuat data laporan." },
        { status: 500 },
      );
    case "found":
      return NextResponse.json(result.detail, {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      });
  }
}
