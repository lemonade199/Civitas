import { RoutePlaceholder } from "@/components/shared/route-placeholder";

export default function TransparencyPage() {
  return (
    <RoutePlaceholder
      title="Dashboard Transparansi Publik"
      route="/transparency"
      access="Public"
      description="Statistik agregat kinerja instansi, ketepatan SLA, tren laporan, dan perbandingan instansi."
    />
  );
}
