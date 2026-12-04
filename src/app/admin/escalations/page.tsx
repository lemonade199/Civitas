import { requireStaff } from "@/lib/auth/session";
import { getAdminEscalationsData } from "@/lib/server/admin";
import { AdminEscalationsView } from "./admin-escalations-view";

export const dynamic = "force-dynamic";

export default async function AdminEscalationsPage() {
  await requireStaff(["ADMIN"]);
  const data = await getAdminEscalationsData();
  return <AdminEscalationsView data={data} />;
}
