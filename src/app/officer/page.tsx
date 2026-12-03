import { requireStaff } from "@/lib/auth/session";
import { getOfficerDashboardData } from "@/lib/server/officer";
import { OfficerDashboardView } from "./officer-dashboard-view";

export const dynamic = "force-dynamic";

export default async function OfficerDashboardPage() {
  const staff = await requireStaff(["OFFICER", "ADMIN"]);
  const data = await getOfficerDashboardData(staff);
  return <OfficerDashboardView data={data} />;
}
