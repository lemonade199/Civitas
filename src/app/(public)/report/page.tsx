import { RoutePlaceholder } from "@/components/shared/route-placeholder";

export default function ReportPage() {
  return (
    <RoutePlaceholder
      title="Buat Laporan Publik"
      route="/report"
      access="Public"
      description="Form pelaporan warga tanpa login dengan auto-triage, deteksi duplikat, dan unggah bukti."
    />
  );
}
