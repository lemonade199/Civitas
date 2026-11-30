import { RoutePlaceholder } from "@/components/shared/route-placeholder";

export default function OfficerDashboardPage() {
  return (
    <RoutePlaceholder
      title="Dashboard Petugas"
      route="/officer"
      access="Officer"
      description="Antrean tiket instansi, filter status/prioritas/SLA, dan pemantauan tenggat waktu."
    />
  );
}
