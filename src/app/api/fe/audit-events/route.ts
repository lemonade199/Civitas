import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured } from "@/lib/supabase/env";
import { checkDistributedRateLimit } from "@/lib/server/rate-limit-distributed";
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

  const rate = await checkDistributedRateLimit("fe-audit-events", request, 30);
  if (!rate.allowed) {
    return feError(
      "Terlalu banyak permintaan audit events. Coba lagi sebentar.",
      429,
      "RATE_LIMITED",
      request,
    );
  }

  const staff = await getBearerStaff(request);
  if (staff && staff.role !== "ADMIN" && !staff.agencyId) {
    return feJson([], 200, request);
  }

  const admin = createAdminClient();
  const codeMap = new Map<string, string>();
  const agencyMap = new Map<string, string>();
  let logs: AuditLog[] = [];

  if (staff && staff.role !== "ADMIN" && staff.agencyId) {
    const ticketsRes = await admin
      .from("tickets")
      .select("id, tracking_code, agency_id")
      .eq("agency_id", staff.agencyId)
      .order("created_at", { ascending: false })
      .limit(500);

    if (ticketsRes.error) {
      return feError("Gagal memuat audit events.", 500, "DB_ERROR", request);
    }

    const allowedTicketIds: string[] = [];
    for (const t of (ticketsRes.data ?? []) as Array<{
      id: string;
      tracking_code: string;
      agency_id: string;
    }>) {
      codeMap.set(t.id, t.tracking_code);
      agencyMap.set(t.id, t.agency_id);
      allowedTicketIds.push(t.id);
    }

    if (allowedTicketIds.length === 0) {
      return feJson([], 200, request);
    }

    const logsRes = await admin
      .from("audit_logs")
      .select("*")
      .in("ticket_id", allowedTicketIds)
      .order("created_at", { ascending: false })
      .limit(500);

    if (logsRes.error) {
      return feError("Gagal memuat audit events.", 500, "DB_ERROR", request);
    }
    logs = (logsRes.data ?? []) as AuditLog[];
  } else {
    const logsRes = await admin
      .from("audit_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(500);

    if (logsRes.error) {
      return feError("Gagal memuat audit events.", 500, "DB_ERROR", request);
    }

    logs = (logsRes.data ?? []) as AuditLog[];
    if (logs.length === 0) {
      return feJson([], 200, request);
    }

    const uniqueTicketIds = [...new Set(logs.map((l) => l.ticket_id))];
    const ticketsRes = await admin
      .from("tickets")
      .select("id, tracking_code, agency_id")
      .in("id", uniqueTicketIds);

    if (ticketsRes.error) {
      return feError("Gagal memuat audit events.", 500, "DB_ERROR", request);
    }

    for (const t of (ticketsRes.data ?? []) as Array<{
      id: string;
      tracking_code: string;
      agency_id: string;
    }>) {
      codeMap.set(t.id, t.tracking_code);
      agencyMap.set(t.id, t.agency_id);
    }
  }

  const events = await hydrateFeAuditEvents(
    logs,
    codeMap,
    staff,
    agencyMap,
  );

  return feJson(events, 200, request);
}
