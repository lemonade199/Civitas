import { NextResponse } from "next/server";
import { checkDistributedRateLimit } from "@/lib/server/rate-limit-distributed";
import { getPublicTransparencyData } from "@/lib/server/transparency";
import {
  computeTransparencyAnalytics,
  filterTransparencyTickets,
  type TransparencyDateRange,
} from "@/lib/transparency";

const VALID_RANGES = new Set<TransparencyDateRange>(["ALL", "30D", "7D", "3D"]);
const VALID_STATUSES = new Set([
  "ALL",
  "NEW",
  "ACCEPTED",
  "IN_PROGRESS",
  "COMPLETED",
  "REJECTED",
]);

export async function GET(request: Request) {
  const rate = await checkDistributedRateLimit("transparency", request, 30);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Terlalu banyak permintaan ke dashboard transparansi." },
      {
        status: 429,
        headers: {
          "Cache-Control": "no-store",
          "Retry-After": String(rate.retryAfterSeconds),
        },
      },
    );
  }

  const url = new URL(request.url);
  const rangeParam = (url.searchParams.get("range") ?? "ALL").toUpperCase();
  const categoryParam = url.searchParams.get("category") ?? "ALL";
  const agencyParam = url.searchParams.get("agencyId") ?? "ALL";
  const statusParam = (url.searchParams.get("status") ?? "ALL").toUpperCase();

  if (!VALID_RANGES.has(rangeParam as TransparencyDateRange)) {
    return NextResponse.json(
      { error: "Parameter periode tidak valid. Gunakan ALL, 30D, 7D, atau 3D." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (!VALID_STATUSES.has(statusParam)) {
    return NextResponse.json(
      { error: "Parameter status tidak valid." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const data = await getPublicTransparencyData();
  if (!data.configured) {
    return NextResponse.json(
      { error: "Layanan transparansi belum tersedia." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (data.loadError) {
    return NextResponse.json(
      { error: "Gagal memuat data transparansi." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }

  const filters = {
    range: rangeParam as TransparencyDateRange,
    category: categoryParam,
    agencyId: agencyParam,
    status: statusParam,
  };

  const filtered = filterTransparencyTickets(
    data.tickets,
    filters,
    data.fetchedAtMs,
  );
  const analytics = computeTransparencyAnalytics(
    filtered,
    data.agencies,
    data.fetchedAtMs,
  );

  return NextResponse.json(
    {
      slaMode: data.slaMode,
      fetchedAtMs: data.fetchedAtMs,
      totalCount: data.totalCount,
      truncated: data.truncated,
      filters,
      agencies: data.agencies.filter((a) => a.isActive),
      analytics,
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
      },
    },
  );
}
