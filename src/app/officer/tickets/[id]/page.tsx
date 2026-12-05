import Link from "next/link";
import { requireStaff } from "@/lib/auth/session";
import { getOfficerTicketDetail } from "@/lib/server/officer";
import { OfficerTicketDetailView } from "./officer-ticket-detail-view";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function OfficerTicketDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const staff = await requireStaff(["OFFICER", "ADMIN"]);
  const { id } = await params;
  const result = await getOfficerTicketDetail(staff, id);

  if (result.status !== "found") {
    const title =
      result.status === "unconfigured"
        ? "Layanan Database Belum Aktif"
        : result.status === "forbidden"
          ? "Akses Tiket Ditolak"
          : result.status === "error"
            ? "Gagal Memuat Tiket"
            : "Tiket Tidak Ditemukan";

    const description =
      result.status === "unconfigured"
        ? "Detail tiket membutuhkan konfigurasi database aktif."
        : result.status === "forbidden"
          ? "Tiket ini berada di bawah instansi lain dan tidak dapat diakses."
          : result.status === "error"
            ? "Terjadi gangguan saat memuat detail tiket dari server."
            : "Tiket tidak ditemukan atau ID tidak valid.";

    return (
      <Card>
        <CardHeader>
          <h1 className="text-xl font-semibold text-destructive">{title}</h1>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild>
            <Link href="/officer/tickets">Kembali ke Daftar Tiket</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <OfficerTicketDetailView
      key={`${result.detail.ticket.id}:${result.detail.ticket.status}:${result.detail.ticket.agencyId}`}
      detail={result.detail}
      initialNowMs={result.fetchedAtMs}
      staffRole={staff.role}
      slaMode={result.slaMode}
    />
  );
}
