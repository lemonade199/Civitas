import { requireStaff } from "@/lib/auth/session";
import { getAdminSettingsData } from "@/lib/server/admin";
import { AdminSettingsView } from "./admin-settings-view";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  await requireStaff(["ADMIN"]);
  const data = await getAdminSettingsData();
  return <AdminSettingsView data={data} />;
}
