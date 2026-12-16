import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured } from "@/lib/supabase/env";
import {
  feError,
  feJson,
  feOptions,
  getBearerStaff,
  hydrateFeAuditEvents,
} from "@/lib/server/fe-adapter";
import type { AuditLog } from "@/types/database";

export function OPTIONS(request: Request) {
  return feOptions(request);
}

export async function GET(request: Request) {
  if (!isSupabaseAdminConfigured()) {
    return feError("Backend belum dikonfigurasi.", 503, "UNCONFIGURED", request);
  }

  const staff = await getBearerStaff(request);
  if (staff && staff.role !== "ADMIN" && !staff.agencyId) {
    return feJson([], 200, request);
  }

  const admin = createAdminClient();
  const ticketsRes = await admin
    .from("tickets")
    .select("id, tracking_code, agency_id");

  if (ticketsRes.error) {
    return feError("Gagal memuat audit events.", 500, "DB_ERROR", request);
  }

  const codeMap = new Map<string, string>();
  const agencyMap = new Map<string, string>();
  const allowedTicketIds: string[] = [];

  for (const t of (ticketsRes.data ?? []) as Array<{
    id: string;
    tracking_code: string;
    agency_id: string;
  }>) {
    codeMap.set(t.id, t.tracking_code);
    agencyMap.set(t.id, t.agency_id);
    if (staff && staff.role !== "ADMIN" && t.agency_id === staff.agencyId) {
      allowedTicketIds.push(t.id);
    }
  }

  if (staff && staff.role !== "ADMIN" && allowedTicketIds.length === 0) {
    return feJson([], 200, request);
  }

  let logsQuery = admin
    .from("audit_logs")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(500);

  if (staff && staff.role !== "ADMIN") {
    logsQuery = logsQuery.in("ticket_id", allowedTicketIds);
  }

  const logsRes = await logsQuery;
  if (logsRes.error) {
    return feError("Gagal memuat audit events.", 500, "DB_ERROR", request);
  }

  const events = await hydrateFeAuditEvents(
    (logsRes.data ?? []) as AuditLog[],
    codeMap,
    staff,
    agencyMap,
  );

  return feJson(events, 200, request);
}
