import { requireStaff } from "@/lib/auth/session";
import { getOfficerTicketsList } from "@/lib/server/officer";
import { OfficerTicketsView } from "./officer-tickets-view";

export const dynamic = "force-dynamic";

function firstParam(val: string | string[] | undefined): string {
  return (Array.isArray(val) ? val[0] : val)?.trim() ?? "";
}

export default async function OfficerTicketsPage({
  searchParams,
}: {
  searchParams: Promise<{
    page?: string | string[];
    q?: string | string[];
    category?: string | string[];
    status?: string | string[];
    priority?: string | string[];
    sla?: string | string[];
    sort?: string | string[];
  }>;
}) {
  const staff = await requireStaff(["OFFICER", "ADMIN"]);
  const sp = await searchParams;
  const pageRaw = Number.parseInt(firstParam(sp.page), 10);
  const page = Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1;
  const q = firstParam(sp.q);
  const category = firstParam(sp.category) || "ALL";
  const status = firstParam(sp.status) || "ALL";
  const priority = firstParam(sp.priority) || "ALL";
  const sla = firstParam(sp.sla) || "ALL";
  const rawSort = firstParam(sp.sort);
  const sort: "DATE_DESC" | "SLA_ASC" | "URGENCY_DESC" =
    rawSort === "SLA_ASC" || rawSort === "URGENCY_DESC"
      ? rawSort
      : "DATE_DESC";

  const data = await getOfficerTicketsList(staff, {
    page,
    pageSize: 8,
    q,
    category,
    status,
    priority,
    sla,
    sort,
  });

  return (
    <OfficerTicketsView
      key={`${status}:${sla}:${category}:${priority}:${sort}:${page}:${q}`}
      data={data}
      initialFilters={{ q, category, status, priority, sla, sort }}
    />
  );
}
