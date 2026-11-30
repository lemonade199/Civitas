import { RoutePlaceholder } from "@/components/shared/route-placeholder";

export default function AdminDashboardPage() {
  return (
    <RoutePlaceholder
      title="Dashboard Admin"
      route="/admin"
      access="Admin"
      description="Ringkasan pengawasan lintas instansi, tiket terlambat (escalated), dan kontrol platform."
    />
  );
}
