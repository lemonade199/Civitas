import { requireStaff } from "@/lib/auth/session";
import { getAdminTriageRulesData } from "@/lib/server/admin";
import { AdminTriageRulesView } from "./admin-triage-rules-view";

export const dynamic = "force-dynamic";

export default async function AdminTriageRulesPage() {
  await requireStaff(["ADMIN"]);
  const data = await getAdminTriageRulesData();
  return <AdminTriageRulesView data={data} />;
}
