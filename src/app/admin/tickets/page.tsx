import { requireStaff } from "@/lib/auth/session";
import { getAdminTicketsData } from "@/lib/server/admin";
import { AdminTicketsView } from "./admin-tickets-view";

export const dynamic = "force-dynamic";

function firstParam(val: string | string[] | undefined): string {
  return (Array.isArray(val) ? val[0] : val)?.trim() ?? "";
}

export default async function AdminTicketsPage({
  searchParams,
}: {
  searchParams: Promise<{
    page?: string | string[];
    q?: string | string[];
    agencyId?: string | string[];
    status?: string | string[];
    priority?: string | string[];
    sla?: string | string[];
  }>;
}) {
  await requireStaff(["ADMIN"]);
  const sp = await searchParams;
  const pageRaw = Number.parseInt(firstParam(sp.page), 10);
  const page = Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1;
  const q = firstParam(sp.q);
  const agencyId = firstParam(sp.agencyId) || "ALL";
  const status = firstParam(sp.status) || "ALL";
  const priority = firstParam(sp.priority) || "ALL";
  const sla = firstParam(sp.sla) || "ALL";

  const data = await getAdminTicketsData({
    page,
    pageSize: 10,
    q,
    agencyId,
    status,
    priority,
    sla,
  });

  return (
    <AdminTicketsView
      data={data}
      initialFilters={{ q, agencyId, status, priority, sla }}
    />
  );
}
