import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchAllPages } from "@/lib/server/pagination";
import { isSupabaseAdminConfigured } from "@/lib/supabase/env";
import { getRuntimeSettings } from "@/lib/server/settings";
import { getSlaMetrics, type SlaMode } from "@/lib/sla";
import type {
  TransparencyAgencyInfo,
  TransparencyTicketMetricRow,
} from "@/lib/transparency";
import type { TicketPriority, TicketStatus } from "@/types/database";

export interface TransparencyDashboardData {
  configured: boolean;
  loadError: boolean;
  slaMode: SlaMode;
  fetchedAtMs: number;
  totalCount: number;
  truncated: boolean;
  agencies: TransparencyAgencyInfo[];
  tickets: TransparencyTicketMetricRow[];
}

interface RawTransparencyTicketRow {
  id: string;
  agency_id: string;
  category: string;
  priority: TicketPriority;
  status: TicketStatus;
  sla_duration_minutes: number;
  sla_deadline: string;
  is_escalated: boolean;
  transfer_count: number;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

interface RawTransparencyAgencyRow {
  id: string;
  name: string;
  code: string;
  is_active: boolean;
}

interface RawFirstResponseEventRow {
  ticket_id: string;
  created_at: string;
}

const MAX_PUBLIC_ANALYTICS_TICKETS = 2000;
const RESPONSE_EVENT_TYPES = [
  "TICKET_RECEIVED",
  "STATUS_CHANGED",
  "COMPLETED",
  "REJECTED",
] as const;

export async function getPublicTransparencyData(): Promise<TransparencyDashboardData> {
  const fetchedAtMs = Date.now();
  if (!isSupabaseAdminConfigured()) {
    return {
      configured: false,
      loadError: false,
      slaMode: "CALENDAR",
      fetchedAtMs,
      totalCount: 0,
      truncated: false,
      agencies: [],
      tickets: [],
    };
  }

  const admin = createAdminClient();
  const settings = await getRuntimeSettings(admin);

  let exactTicketCount: number | null = null;
  const [agenciesRes, ticketsPageRes] = await Promise.all([
    admin
      .from("agencies")
      .select("id, name, code, is_active")
      .order("name", { ascending: true })
      .returns<RawTransparencyAgencyRow[]>(),
    fetchAllPages<RawTransparencyTicketRow>(
      async (from, to) => {
        const res = await admin
          .from("tickets")
          .select(
            "id, agency_id, category, priority, status, sla_duration_minutes, sla_deadline, is_escalated, transfer_count, completed_at, created_at, updated_at",
            from === 0 ? { count: "exact" } : undefined,
          )
          .order("created_at", { ascending: false })
          .range(from, to)
          .returns<RawTransparencyTicketRow[]>();
        if (from === 0 && typeof res.count === "number") {
          exactTicketCount = res.count;
        }
        return { data: res.data, error: res.error };
      },
      { maxRows: MAX_PUBLIC_ANALYTICS_TICKETS },
    ),
  ]);

  if (agenciesRes.error || ticketsPageRes.error) {
    return {
      configured: true,
      loadError: true,
      slaMode: settings.slaMode,
      fetchedAtMs,
      totalCount: 0,
      truncated: false,
      agencies: [],
      tickets: [],
    };
  }

  const rawTickets = ticketsPageRes.data;
  const totalCount = exactTicketCount ?? rawTickets.length;
  const truncated =
    ticketsPageRes.truncated || totalCount > rawTickets.length;

  const firstResponseMap = new Map<string, string>();
  const ticketIds = rawTickets.map((t) => t.id);

  for (let i = 0; i < ticketIds.length; i += 200) {
    const chunk = ticketIds.slice(i, i + 200);
    const { data: eventsData, error: eventsError } =
      await fetchAllPages<RawFirstResponseEventRow>((from, to) =>
        admin
          .from("ticket_events")
          .select("ticket_id, created_at")
          .in("ticket_id", chunk)
          .in("event_type", [...RESPONSE_EVENT_TYPES])
          .order("created_at", { ascending: true })
          .order("id", { ascending: true })
          .range(from, to)
          .returns<RawFirstResponseEventRow[]>(),
      );

    if (eventsError) {
      return {
        configured: true,
        loadError: true,
        slaMode: settings.slaMode,
        fetchedAtMs,
        totalCount: 0,
        truncated: false,
        agencies: [],
        tickets: [],
      };
    }

    for (const ev of eventsData) {
      if (!firstResponseMap.has(ev.ticket_id)) {
        firstResponseMap.set(ev.ticket_id, ev.created_at);
      }
    }
  }

  const agencies: TransparencyAgencyInfo[] = (agenciesRes.data ?? []).map(
    (ag) => ({
      id: ag.id,
      name: ag.name,
      code: ag.code,
      isActive: ag.is_active,
    }),
  );

  // Strip ticket UUID (`id`) and any identifying fields before returning public metrics.
  const tickets: TransparencyTicketMetricRow[] = rawTickets.map((row) => {
    const sla = getSlaMetrics(
      {
        createdAt: row.created_at,
        slaDeadline: row.sla_deadline,
        slaDurationMinutes: row.sla_duration_minutes,
        status: row.status,
        completedAt: row.completed_at,
        updatedAt: row.updated_at,
      },
      fetchedAtMs,
      settings.slaMode,
    );

    return {
      agencyId: row.agency_id,
      category: row.category,
      priority: row.priority,
      status: row.status,
      slaHealth: sla.health,
      isEscalated: row.is_escalated,
      transferCount: row.transfer_count,
      createdAt: row.created_at,
      completedAt: row.completed_at,
      firstResponseAt: firstResponseMap.get(row.id) ?? null,
    };
  });

  return {
    configured: true,
    loadError: false,
    slaMode: settings.slaMode,
    fetchedAtMs,
    totalCount,
    truncated,
    agencies,
    tickets,
  };
}
