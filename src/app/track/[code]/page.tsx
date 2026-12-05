import { headers } from "next/headers";
import Link from "next/link";
import { getPublicTicketByCode } from "@/lib/server/public-tracking";
import { checkDistributedRateLimitFromHeaders } from "@/lib/server/rate-limit-distributed";
import { TrackDetailView } from "./track-detail-view";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function TrackDetailPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const rate = await checkDistributedRateLimitFromHeaders(
    "track-ssr",
    await headers(),
    30,
  );
  if (!rate.allowed) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <Card>
          <CardHeader>
            <h1 className="text-2xl font-semibold leading-none tracking-tight text-destructive">
              Terlalu Banyak Permintaan
            </h1>
            <CardDescription>
              Permintaan pelacakan dari perangkat Anda melebihi batas sementara.
              Silakan coba lagi dalam {rate.retryAfterSeconds} detik.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <Button asChild>
              <Link href="/track">Kembali ke Pencarian</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const { code } = await params;
  const result = await getPublicTicketByCode(code);

  if (result.status !== "found") {
    const title =
      result.status === "unconfigured"
        ? "Layanan Pelacakan Belum Tersedia"
        : result.status === "invalid_code"
          ? "Format Kode Tracking Tidak Valid"
          : result.status === "error"
            ? "Gagal Memuat Laporan"
            : "Laporan Tidak Ditemukan";

    const safeDisplayCode =
      result.code.length > 40 ? `${result.code.slice(0, 40)}…` : result.code;

    const description =
      result.status === "unconfigured"
        ? "Layanan pelacakan database belum aktif di lingkungan ini. Silakan kembali ke halaman pencarian atau coba portal Demo."
        : result.status === "invalid_code"
          ? `Kode "${safeDisplayCode}" tidak sesuai format standar (contoh: CIV-2026-ABC234).`
          : result.status === "error"
            ? "Terjadi kesalahan saat mengambil data laporan dari server. Silakan coba beberapa saat lagi."
            : `Kode tracking ${safeDisplayCode} tidak terdaftar di sistem.`;

    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <Card>
          <CardHeader>
            <h1
              className={`text-2xl font-semibold leading-none tracking-tight ${
                result.status === "unconfigured"
                  ? "text-primary"
                  : "text-destructive"
              }`}
            >
              {title}
            </h1>
            <CardDescription className="break-all">{description}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <Button asChild>
              <Link href="/track">Kembali ke Pencarian</Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/report">Buat Laporan Baru</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <TrackDetailView
      key={result.detail.ticket.trackingCode}
      detail={result.detail}
      initialNowMs={result.fetchedAtMs}
      slaMode={result.slaMode}
    />
  );
}
