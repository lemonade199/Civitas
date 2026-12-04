import { requireStaff } from "@/lib/auth/session";
import { getAdminDashboardData } from "@/lib/server/admin";
import { AdminDashboardView } from "./admin-dashboard-view";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  await requireStaff(["ADMIN"]);
  const data = await getAdminDashboardData();
  return <AdminDashboardView data={data} />;
}
