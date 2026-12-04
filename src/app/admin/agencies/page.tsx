import { requireStaff } from "@/lib/auth/session";
import { getAdminAgenciesData } from "@/lib/server/admin";
import { AdminAgenciesView } from "./admin-agencies-view";

export const dynamic = "force-dynamic";

export default async function AdminAgenciesPage() {
  await requireStaff(["ADMIN"]);
  const data = await getAdminAgenciesData();
  return <AdminAgenciesView data={data} />;
}
