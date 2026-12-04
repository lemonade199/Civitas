import { requireStaff } from "@/lib/auth/session";
import { getAdminAuditLogsData } from "@/lib/server/audit-logs";
import { AdminAuditLogsView } from "./admin-audit-logs-view";

export const dynamic = "force-dynamic";

export default async function AdminAuditLogsPage() {
  await requireStaff(["ADMIN"]);
  const data = await getAdminAuditLogsData();
  return <AdminAuditLogsView data={data} />;
}
