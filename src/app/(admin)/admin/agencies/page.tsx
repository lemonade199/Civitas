import { RoutePlaceholder } from "@/components/shared/route-placeholder";

export default function AdminAgenciesPage() {
  return (
    <RoutePlaceholder
      title="Manajemen Instansi"
      route="/admin/agencies"
      access="Admin"
      description="Pengelolaan daftar instansi layanan publik dan aturan auto-triage."
    />
  );
}
