import { RoutePlaceholder } from "@/components/shared/route-placeholder";

export default function AdminTicketsPage() {
  return (
    <RoutePlaceholder
      title="Manajemen Laporan Admin"
      route="/admin/tickets"
      access="Admin"
      description="Pengelolaan seluruh tiket lintas instansi, eskalasi, dan penyesuaian SLA."
    />
  );
}
