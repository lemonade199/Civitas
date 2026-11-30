import { RoutePlaceholder } from "@/components/shared/route-placeholder";

export default function AdminAuditLogsPage() {
  return (
    <RoutePlaceholder
      title="Audit Log Kriptografis"
      route="/admin/audit-logs"
      access="Admin"
      description="Inspeksi dan verifikasi integritas hash chain SHA-256 pada riwayat event tiket."
    />
  );
}
