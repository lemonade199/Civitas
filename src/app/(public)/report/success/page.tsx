import { RoutePlaceholder } from "@/components/shared/route-placeholder";

export default function ReportSuccessPage() {
  return (
    <RoutePlaceholder
      title="Laporan Berhasil Dikirim"
      route="/report/success"
      access="Public"
      description="Ringkasan hasil pengiriman laporan, tracking code unik, kategori, prioritas, dan instansi tujuan."
    />
  );
}
