import { requireStaff } from "@/lib/auth/session";
import { getOfficerTicketsList } from "@/lib/server/officer";
import { OfficerTicketsView } from "./officer-tickets-view";

export const dynamic = "force-dynamic";

export default async function OfficerTicketsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string | string[]; sla?: string | string[] }>;
}) {
  const staff = await requireStaff(["OFFICER", "ADMIN"]);
  const sp = await searchParams;
  const rawStatus = Array.isArray(sp.status) ? sp.status[0] : sp.status;
  const rawSla = Array.isArray(sp.sla) ? sp.sla[0] : sp.sla;

  const data = await getOfficerTicketsList(staff);

  return (
    <OfficerTicketsView
      key={`${rawStatus ?? "ALL"}:${rawSla ?? "ALL"}`}
      data={data}
      initialStatus={rawStatus ?? "ALL"}
      initialSla={rawSla ?? "ALL"}
    />
  );
}
