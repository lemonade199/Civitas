import { RoutePlaceholder } from "@/components/shared/route-placeholder";

export default function AdminUsersPage() {
  return (
    <RoutePlaceholder
      title="Manajemen Petugas"
      route="/admin/users"
      access="Admin"
      description="Pengelolaan akun petugas dan admin beserta penugasan instansinya."
    />
  );
}
