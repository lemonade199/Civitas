import { requireStaff } from "@/lib/auth/session";
import { getAdminTicketsData } from "@/lib/server/admin";
import { AdminTicketsView } from "./admin-tickets-view";

export const dynamic = "force-dynamic";

export default async function AdminTicketsPage() {
  await requireStaff(["ADMIN"]);
  const data = await getAdminTicketsData();
  return <AdminTicketsView data={data} />;
}
