import { requireStaff } from "@/lib/auth/session";
import { getAdminSlaData } from "@/lib/server/admin";
import { AdminSlaView } from "./admin-sla-view";

export const dynamic = "force-dynamic";

export default async function AdminSlaMonitoringPage() {
  await requireStaff(["ADMIN"]);
  const data = await getAdminSlaData();
  return <AdminSlaView data={data} />;
}
