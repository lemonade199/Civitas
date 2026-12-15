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
  const admin = createAdminClient();

  const [logsRes, ticketsRes] = await Promise.all([
    admin
      .from("audit_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(500),
    admin.from("tickets").select("id, tracking_code"),
  ]);

  if (logsRes.error) {
    return feError("Gagal memuat audit events.", 500, "DB_ERROR", request);
  }

  const codeMap = new Map<string, string>();
  for (const t of (ticketsRes.data ?? []) as Array<{ id: string; tracking_code: string }>) {
    codeMap.set(t.id, t.tracking_code);
  }

  const events = await hydrateFeAuditEvents(
    (logsRes.data ?? []) as AuditLog[],
    codeMap,
    staff,
  );

  return feJson(events, 200, request);
}
