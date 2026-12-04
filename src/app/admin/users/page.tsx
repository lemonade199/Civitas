import { requireStaff } from "@/lib/auth/session";
import { getAdminUsersData } from "@/lib/server/admin";
import { AdminUsersView } from "./admin-users-view";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const staff = await requireStaff(["ADMIN"]);
  const data = await getAdminUsersData(staff.id);
  return <AdminUsersView data={data} />;
}
