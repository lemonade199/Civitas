import "server-only";
import { NextResponse } from "next/server";
import { getCurrentStaff, type AuthenticatedStaff } from "@/lib/auth/session";
import { isSameOriginRequest } from "@/lib/server/origin";
import { checkDistributedRateLimitByKey } from "@/lib/server/rate-limit-distributed";
import { runWithAuditChainRetry } from "@/lib/server/officer";
import { fetchAllPages } from "@/lib/server/pagination";
import { getRuntimeSettings } from "@/lib/server/settings";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured } from "@/lib/supabase/env";
import { getSlaMetrics, type SlaMode } from "@/lib/sla";
import type { TrendPoint } from "@/components/shared/simple-charts";
import type { TicketPriority, TicketStatus, UserRole } from "@/types/database";

export interface AdminTicketRow {
  id: string;
  trackingCode: string;
  title: string;
  description: string;
  category: string;
  locationText: string;
  priority: TicketPriority;
  status: TicketStatus;
  urgencyScore: number;
  triageReason: string | null;
  matchedKeywords: string[];
  agencyId: string;
  agencyName: string;
  agencyCode: string;
  isAnonymous: boolean;
  slaDurationMinutes: number;
  slaDeadline: string;
  isEscalated: boolean;
  escalatedAt: string | null;
  escalationReason: string | null;
  transferCount: number;
  supportCount: number;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminAgencyOption {
  id: string;
  name: string;
  code: string;
  isActive: boolean;
}

export interface AdminDashboardData {
  configured: boolean;
  loadError: boolean;
  slaMode: SlaMode;
  cronConfigured: boolean;
  fetchedAtMs: number;
  stats: {
    totalTickets: number;
    totalAgencies: number;
    activeAgencies: number;
    totalStaff: number;
    activeStaff: number;
    activeTickets: number;
    completedTickets: number;
    overdueTickets: number;
    escalatedTickets: number;
    pendingEscalationTickets: number;
  };
  trend: TrendPoint[];
  statusCounts: Record<TicketStatus, number>;
  agencyPerformance: Array<{
    id: string;
    name: string;
    code: string;
    totalTickets: number;
    completedTickets: number;
    onTimePct: number;
  }>;
  escalatedAlerts: AdminTicketRow[];
  recentTickets: AdminTicketRow[];
}

export interface AdminTicketsQueryOptions {
  page?: number;
  pageSize?: number;
  q?: string;
  agencyId?: string;
  status?: string;
  priority?: string;
  sla?: string;
}

export interface AdminTicketsData {
  configured: boolean;
  loadError: boolean;
  slaMode: SlaMode;
  fetchedAtMs: number;
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  truncated: boolean;
  tickets: AdminTicketRow[];
  agencies: AdminAgencyOption[];
}

export interface AdminSlaData {
  configured: boolean;
  loadError: boolean;
  slaMode: SlaMode;
  fetchedAtMs: number;
  tickets: AdminTicketRow[];
  agencies: AdminAgencyOption[];
}

export interface AdminEscalationsData {
  configured: boolean;
  loadError: boolean;
  slaMode: SlaMode;
  cronConfigured: boolean;
  fetchedAtMs: number;
  pendingOverdueCount: number;
  escalatedTickets: AdminTicketRow[];
  agencies: AdminAgencyOption[];
}

export interface AdminAgencySummaryRow {
  id: string;
  name: string;
  code: string;
  description: string | null;
  isActive: boolean;
  createdAt: string;
  staffCount: number;
  ticketCount: number;
  activeTicketCount: number;
  completedTicketCount: number;
  onTimePct: number;
}

export interface AdminAgenciesData {
  configured: boolean;
  loadError: boolean;
  slaMode: SlaMode;
  agencies: AdminAgencySummaryRow[];
}

export interface AdminUserRow {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  agencyId: string | null;
  agencyName: string | null;
  agencyCode: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface AdminUsersData {
  configured: boolean;
  loadError: boolean;
  currentAdminId: string;
  users: AdminUserRow[];
  agencies: AdminAgencyOption[];
}

export interface AdminTriageRuleRow {
  id: string;
  keyword: string;
  category: string;
  agencyId: string;
  agencyName: string;
  agencyCode: string;
  priority: TicketPriority;
  urgencyScore: number;
  slaMinutes: number;
  isActive: boolean;
  createdAt: string;
}

export interface AdminTriageRulesData {
  configured: boolean;
  loadError: boolean;
  rules: AdminTriageRuleRow[];
  agencies: AdminAgencyOption[];
}

export interface AdminSettingsData {
  configured: boolean;
  loadError: boolean;
  slaMode: SlaMode;
  publicRateLimitPerMin: number;
  updatedAt: string | null;
  updatedByName: string | null;
  cronConfigured: boolean;
}

export interface EscalationRunResult {
  ok: boolean;
  configured: boolean;
  checked: number;
  escalated: number;
  alreadyEscalated: number;
  skipped: number;
  failed: number;
  hasMore: boolean;
  escalatedCodes: string[];
  ranAt: string;
}

interface RawAdminTicketRow {
  id: string;
  tracking_code: string;
  title: string;
  description: string;
  category: string;
  location_text: string;
  priority: TicketPriority;
  status: TicketStatus;
  urgency_score: number;
  triage_reason: string | null;
  matched_keywords: string[] | null;
  agency_id: string;
  is_anonymous: boolean;
  sla_duration_minutes: number;
  sla_deadline: string;
  is_escalated: boolean;
  escalated_at: string | null;
  escalation_reason: string | null;
  transfer_count: number;
  support_count: number;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
  agencies: { name: string; code: string } | { name: string; code: string }[] | null;
}

function mapAdminTicketRow(row: RawAdminTicketRow): AdminTicketRow {
  const ag = Array.isArray(row.agencies)
    ? row.agencies[0] ?? null
    : row.agencies;
  return {
    id: row.id,
    trackingCode: row.tracking_code,
    title: row.title,
    description: row.description,
    category: row.category,
    locationText: row.location_text,
    priority: row.priority,
    status: row.status,
    urgencyScore: row.urgency_score,
    triageReason: row.triage_reason,
    matchedKeywords: row.matched_keywords ?? [],
    agencyId: row.agency_id,
    agencyName: ag?.name ?? "-",
    agencyCode: ag?.code ?? "-",
    isAnonymous: row.is_anonymous,
    slaDurationMinutes: row.sla_duration_minutes,
    slaDeadline: row.sla_deadline,
    isEscalated: row.is_escalated,
    escalatedAt: row.escalated_at,
    escalationReason: row.escalation_reason,
    transferCount: row.transfer_count,
    supportCount: row.support_count,
    completedAt: row.completed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function getWibDayKey(isoOrMs: string | number): string {
  const ms = typeof isoOrMs === "number" ? isoOrMs : Date.parse(isoOrMs);
  if (Number.isNaN(ms)) return "";
  const wib = new Date(ms + 7 * 60 * 60 * 1000);
  return wib.toISOString().slice(0, 10);
}

function getWibWeekdayLabel(ms: number): string {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    weekday: "short",
  }).format(new Date(ms));
}

function buildSevenDayTrend(
  tickets: AdminTicketRow[],
  nowMs: number,
): TrendPoint[] {
  const dayBuckets: Array<{ key: string; label: string }> = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const dayMs = nowMs - offset * 24 * 60 * 60 * 1000;
    dayBuckets.push({
      key: getWibDayKey(dayMs),
      label: getWibWeekdayLabel(dayMs),
    });
  }

  const incomingMap = new Map<string, number>();
  const resolvedMap = new Map<string, number>();
  for (const t of tickets) {
    const createdKey = getWibDayKey(t.createdAt);
    if (createdKey) {
      incomingMap.set(createdKey, (incomingMap.get(createdKey) ?? 0) + 1);
    }
    if (t.status === "COMPLETED" && t.completedAt) {
      const doneKey = getWibDayKey(t.completedAt);
      if (doneKey) {
        resolvedMap.set(doneKey, (resolvedMap.get(doneKey) ?? 0) + 1);
      }
    }
  }

  return dayBuckets.map((b) => ({
    label: b.label,
    incoming: incomingMap.get(b.key) ?? 0,
    resolved: resolvedMap.get(b.key) ?? 0,
  }));
}

export function isCronConfigured(): boolean {
  return Boolean(
    process.env.CRON_SECRET && process.env.CRON_SECRET.trim().length >= 32,
  );
}

export async function requireAdminApiRequest(
  request: Request,
  rateScope: string,
  limitPerMin: number = 30,
): Promise<
  { ok: true; staff: AuthenticatedStaff } | { ok: false; response: NextResponse }
> {
  const noStore = { "Cache-Control": "no-store" };

  if (!isSameOriginRequest(request)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Permintaan lintas situs tidak diizinkan." },
        { status: 403, headers: noStore },
      ),
    };
  }

  if (!isSupabaseAdminConfigured()) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Layanan backend belum tersedia." },
        { status: 503, headers: noStore },
      ),
    };
  }

  const staff = await getCurrentStaff();
  if (!staff) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Autentikasi diperlukan." },
        { status: 401, headers: noStore },
      ),
    };
  }

  if (!staff.isActive || staff.role !== "ADMIN") {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Hanya Administrator yang berwenang melakukan aksi ini." },
        { status: 403, headers: noStore },
      ),
    };
  }

  const rate = await checkDistributedRateLimitByKey(
    `${rateScope}:${staff.id}`,
    limitPerMin,
  );
  if (!rate.allowed) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Terlalu banyak permintaan. Coba sebentar lagi." },
        {
          status: 429,
          headers: {
            ...noStore,
            "Retry-After": String(rate.retryAfterSeconds),
          },
        },
      ),
    };
  }

  return { ok: true, staff };
}

export async function runAutomaticEscalation(
  actorId: string | null,
): Promise<EscalationRunResult> {
  const ranAt = new Date().toISOString();
  if (!isSupabaseAdminConfigured()) {
    return {
      ok: false,
      configured: false,
      checked: 0,
      escalated: 0,
      alreadyEscalated: 0,
      skipped: 0,
      failed: 0,
      hasMore: false,
      escalatedCodes: [],
      ranAt,
    };
  }

  const admin = createAdminClient();
  const BATCH_SIZE = 100;
  const MAX_BATCHES = 3;

  let checked = 0;
  let escalated = 0;
  let alreadyEscalated = 0;
  let skipped = 0;
  let failed = 0;
  let hasMore = false;
  const escalatedCodes: string[] = [];

  for (let batch = 0; batch < MAX_BATCHES; batch += 1) {
    const { data: candidates, error } = await admin
      .from("tickets")
      .select("id, tracking_code, sla_deadline, sla_duration_minutes")
      .in("status", ["NEW", "ACCEPTED", "IN_PROGRESS"])
      .eq("is_escalated", false)
      .lte("sla_deadline", ranAt)
      .order("sla_deadline", { ascending: true })
      .limit(BATCH_SIZE)
      .returns<
        Array<{
          id: string;
          tracking_code: string;
          sla_deadline: string;
          sla_duration_minutes: number;
        }>
      >();

    if (error || !candidates) {
      return {
        ok: false,
        configured: true,
        checked,
        escalated,
        alreadyEscalated,
        skipped,
        failed: failed + 1,
        hasMore: false,
        escalatedCodes,
        ranAt,
      };
    }

    if (candidates.length === 0) {
      break;
    }

    checked += candidates.length;
    let batchProgressed = 0;

    for (const ticket of candidates) {
      const reason = "Melewati batas waktu SLA 100%";
      const payload = {
        source: actorId ? "admin_manual_run" : "scheduler",
        sla_deadline: ticket.sla_deadline,
        reason,
      };

      const { data: rows, error: rpcErr, conflict } =
        await runWithAuditChainRetry({
          ticketId: ticket.id,
          actorId,
          eventType: "ESCALATED",
          payload,
          execute: async ({ expectedSeq, prevHash, currentHash, nowIso }) => {
            const res = await admin.rpc("admin_escalate_ticket_atomic", {
              p_ticket_id: ticket.id,
              p_actor_id: actorId,
              p_reason: reason,
              p_audit_payload: payload,
              p_prev_hash: prevHash,
              p_current_hash: currentHash,
              p_expected_seq: expectedSeq,
              p_now: nowIso,
            });
            return {
              data: res.data as Array<{ result_status: string }> | null,
              error: res.error
                ? { code: res.error.code, message: res.error.message }
                : null,
            };
          },
        });

      if (conflict || rpcErr || !rows || rows.length === 0) {
        failed += 1;
        continue;
      }

      const status = rows[0].result_status;
      if (status === "OK") {
        escalated += 1;
        batchProgressed += 1;
        escalatedCodes.push(ticket.tracking_code);
      } else if (status === "ALREADY_ESCALATED") {
        alreadyEscalated += 1;
        batchProgressed += 1;
      } else {
        skipped += 1;
      }
    }

    if (candidates.length < BATCH_SIZE || batchProgressed === 0) {
      break;
    }
    if (batch === MAX_BATCHES - 1) {
      hasMore = true;
    }
  }

  return {
    ok: failed === 0,
    configured: true,
    checked,
    escalated,
    alreadyEscalated,
    skipped,
    failed,
    hasMore,
    escalatedCodes,
    ranAt,
  };
}

const TICKET_SELECT_FIELDS =
  "id, tracking_code, title, description, category, location_text, priority, status, urgency_score, triage_reason, matched_keywords, agency_id, is_anonymous, sla_duration_minutes, sla_deadline, is_escalated, escalated_at, escalation_reason, transfer_count, support_count, completed_at, created_at, updated_at, agencies(name, code)";

export async function getAdminDashboardData(): Promise<AdminDashboardData> {
  const fetchedAtMs = Date.now();
  const cronConfigured = isCronConfigured();
  const emptyCounts: Record<TicketStatus, number> = {
    NEW: 0,
    ACCEPTED: 0,
    IN_PROGRESS: 0,
    COMPLETED: 0,
    REJECTED: 0,
  };

  if (!isSupabaseAdminConfigured()) {
    return {
      configured: false,
      loadError: false,
      slaMode: "CALENDAR",
      cronConfigured,
      fetchedAtMs,
      stats: {
        totalTickets: 0,
        totalAgencies: 0,
        activeAgencies: 0,
        totalStaff: 0,
        activeStaff: 0,
        activeTickets: 0,
        completedTickets: 0,
        overdueTickets: 0,
        escalatedTickets: 0,
        pendingEscalationTickets: 0,
      },
      trend: buildSevenDayTrend([], fetchedAtMs),
      statusCounts: emptyCounts,
      agencyPerformance: [],
      escalatedAlerts: [],
      recentTickets: [],
    };
  }

  const admin = createAdminClient();
  const settings = await getRuntimeSettings(admin);

  const [ticketsRes, agenciesRes, profilesRes] = await Promise.all([
    fetchAllPages<RawAdminTicketRow>((from, to) =>
      admin
        .from("tickets")
        .select(TICKET_SELECT_FIELDS)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(from, to)
        .returns<RawAdminTicketRow[]>(),
    ),
    admin
      .from("agencies")
      .select("id, name, code, is_active")
      .order("name", { ascending: true })
      .returns<
        Array<{ id: string; name: string; code: string; is_active: boolean }>
      >(),
    admin
      .from("profiles")
      .select("id, is_active")
      .returns<Array<{ id: string; is_active: boolean }>>(),
  ]);

  if (ticketsRes.error || agenciesRes.error || profilesRes.error) {
    return {
      configured: true,
      loadError: true,
      slaMode: settings.slaMode,
      cronConfigured,
      fetchedAtMs,
      stats: {
        totalTickets: 0,
        totalAgencies: 0,
        activeAgencies: 0,
        totalStaff: 0,
        activeStaff: 0,
        activeTickets: 0,
        completedTickets: 0,
        overdueTickets: 0,
        escalatedTickets: 0,
        pendingEscalationTickets: 0,
      },
      trend: buildSevenDayTrend([], fetchedAtMs),
      statusCounts: emptyCounts,
      agencyPerformance: [],
      escalatedAlerts: [],
      recentTickets: [],
    };
  }

  const tickets = (ticketsRes.data ?? []).map(mapAdminTicketRow);
  const agencies = agenciesRes.data ?? [];
  const profiles = profilesRes.data ?? [];

  const statusCounts: Record<TicketStatus, number> = { ...emptyCounts };
  let activeTickets = 0;
  let completedTickets = 0;
  let overdueTickets = 0;
  let escalatedTickets = 0;
  let pendingEscalationTickets = 0;

  for (const t of tickets) {
    statusCounts[t.status] += 1;
    const isOpen = t.status !== "COMPLETED" && t.status !== "REJECTED";
    if (isOpen) activeTickets += 1;
    if (t.status === "COMPLETED") completedTickets += 1;
    if (t.isEscalated) escalatedTickets += 1;

    const sla = getSlaMetrics(t, fetchedAtMs, settings.slaMode);
    if (isOpen && sla.health === "OVERDUE") {
      overdueTickets += 1;
      if (!t.isEscalated) pendingEscalationTickets += 1;
    }
  }

  const agencyPerformance = agencies.map((ag) => {
    const agTickets = tickets.filter((t) => t.agencyId === ag.id);
    const done = agTickets.filter((t) => t.status === "COMPLETED");
    const onTime = done.filter(
      (t) =>
        getSlaMetrics(t, fetchedAtMs, settings.slaMode).health ===
        "COMPLETED_ONTIME",
    ).length;
    const onTimePct =
      done.length > 0 ? Math.round((onTime / done.length) * 100) : 0;
    return {
      id: ag.id,
      name: ag.name,
      code: ag.code,
      totalTickets: agTickets.length,
      completedTickets: done.length,
      onTimePct,
    };
  });

  const escalatedAlerts = tickets
    .filter((t) => t.isEscalated)
    .sort((a, b) => Date.parse(b.escalatedAt ?? b.updatedAt) - Date.parse(a.escalatedAt ?? a.updatedAt))
    .slice(0, 5);

  return {
    configured: true,
    loadError: false,
    slaMode: settings.slaMode,
    cronConfigured,
    fetchedAtMs,
    stats: {
      totalTickets: tickets.length,
      totalAgencies: agencies.length,
      activeAgencies: agencies.filter((a) => a.is_active).length,
      totalStaff: profiles.length,
      activeStaff: profiles.filter((p) => p.is_active).length,
      activeTickets,
      completedTickets,
      overdueTickets,
      escalatedTickets,
      pendingEscalationTickets,
    },
    trend: buildSevenDayTrend(tickets, fetchedAtMs),
    statusCounts,
    agencyPerformance,
    escalatedAlerts,
    recentTickets: tickets.slice(0, 5),
  };
}

const VALID_TICKET_STATUSES = new Set<TicketStatus>([
  "NEW",
  "ACCEPTED",
  "IN_PROGRESS",
  "COMPLETED",
  "REJECTED",
]);
const VALID_TICKET_PRIORITIES = new Set<TicketPriority>([
  "LOW",
  "MEDIUM",
  "HIGH",
  "EMERGENCY",
]);
const TICKET_UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function sanitizePostgrestSearch(raw: string | undefined): string {
  return (raw ?? "").replace(/[,()%*\\]/g, " ").trim().slice(0, 100);
}

export async function getAdminTicketsData(
  options: AdminTicketsQueryOptions = {},
): Promise<AdminTicketsData> {
  const fetchedAtMs = Date.now();
  const pageSize = Math.min(Math.max(options.pageSize ?? 10, 1), 100);
  const requestedPage = Math.max(options.page ?? 1, 1);

  if (!isSupabaseAdminConfigured()) {
    return {
      configured: false,
      loadError: false,
      slaMode: "CALENDAR",
      fetchedAtMs,
      page: 1,
      pageSize,
      totalCount: 0,
      totalPages: 1,
      truncated: false,
      tickets: [],
      agencies: [],
    };
  }

  const admin = createAdminClient();
  const settings = await getRuntimeSettings(admin);
  const safeQ = sanitizePostgrestSearch(options.q);
  const agencyId =
    options.agencyId && TICKET_UUID_RE.test(options.agencyId)
      ? options.agencyId
      : null;
  const status =
    options.status && VALID_TICKET_STATUSES.has(options.status as TicketStatus)
      ? (options.status as TicketStatus)
      : null;
  const priority =
    options.priority &&
    VALID_TICKET_PRIORITIES.has(options.priority as TicketPriority)
      ? (options.priority as TicketPriority)
      : null;
  const sla = options.sla ?? "ALL";
  const nowIso = new Date(fetchedAtMs).toISOString();

  const applyBaseFilters = <T,>(query: T): T => {
    let q = query as ReturnType<
      ReturnType<typeof admin.from>["select"]
    >;
    if (agencyId) q = q.eq("agency_id", agencyId);
    if (status) q = q.eq("status", status);
    if (priority) q = q.eq("priority", priority);
    if (safeQ) {
      q = q.or(
        `tracking_code.ilike.%${safeQ}%,title.ilike.%${safeQ}%,location_text.ilike.%${safeQ}%`,
      );
    }
    if (sla === "ESCALATED") {
      q = q.eq("is_escalated", true);
    } else if (sla === "OVERDUE") {
      q = q
        .in("status", ["NEW", "ACCEPTED", "IN_PROGRESS"])
        .lte("sla_deadline", nowIso);
    }
    return q as T;
  };

  const agenciesPromise = admin
    .from("agencies")
    .select("id, name, code, is_active")
    .order("name", { ascending: true })
    .returns<
      Array<{ id: string; name: string; code: string; is_active: boolean }>
    >();

  if (sla === "SAFE" || sla === "WARNING") {
    const [ticketsRes, agenciesRes] = await Promise.all([
      fetchAllPages<RawAdminTicketRow>((from, to) =>
        applyBaseFilters(
          admin
            .from("tickets")
            .select(TICKET_SELECT_FIELDS)
            .in("status", ["NEW", "ACCEPTED", "IN_PROGRESS"])
            .gt("sla_deadline", nowIso)
            .order("created_at", { ascending: false })
            .order("id", { ascending: false })
            .range(from, to),
        ).returns<RawAdminTicketRow[]>(),
      ),
      agenciesPromise,
    ]);

    if (ticketsRes.error || agenciesRes.error) {
      return {
        configured: true,
        loadError: true,
        slaMode: settings.slaMode,
        fetchedAtMs,
        page: 1,
        pageSize,
        totalCount: 0,
        totalPages: 1,
        truncated: false,
        tickets: [],
        agencies: [],
      };
    }

    const filteredRows = ticketsRes.data
      .map(mapAdminTicketRow)
      .filter(
        (row) => getSlaMetrics(row, fetchedAtMs, settings.slaMode).health === sla,
      );
    const totalCount = filteredRows.length;
    const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
    const safePage = Math.min(requestedPage, totalPages);
    const pagedRows = filteredRows.slice(
      (safePage - 1) * pageSize,
      safePage * pageSize,
    );

    return {
      configured: true,
      loadError: false,
      slaMode: settings.slaMode,
      fetchedAtMs,
      page: safePage,
      pageSize,
      totalCount,
      totalPages,
      truncated: ticketsRes.truncated,
      tickets: pagedRows,
      agencies: (agenciesRes.data ?? []).map((a) => ({
        id: a.id,
        name: a.name,
        code: a.code,
        isActive: a.is_active,
      })),
    };
  }

  const from = (requestedPage - 1) * pageSize;
  const to = from + pageSize - 1;

  const [ticketsRes, agenciesRes] = await Promise.all([
    applyBaseFilters(
      admin
        .from("tickets")
        .select(TICKET_SELECT_FIELDS, { count: "exact" })
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(from, to),
    ).returns<RawAdminTicketRow[]>(),
    agenciesPromise,
  ]);

  if (ticketsRes.error || agenciesRes.error) {
    return {
      configured: true,
      loadError: true,
      slaMode: settings.slaMode,
      fetchedAtMs,
      page: 1,
      pageSize,
      totalCount: 0,
      totalPages: 1,
      truncated: false,
      tickets: [],
      agencies: [],
    };
  }

  const totalCount = ticketsRes.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const safePage = Math.min(requestedPage, totalPages);

  return {
    configured: true,
    loadError: false,
    slaMode: settings.slaMode,
    fetchedAtMs,
    page: safePage,
    pageSize,
    totalCount,
    totalPages,
    truncated: false,
    tickets: (ticketsRes.data ?? []).map(mapAdminTicketRow),
    agencies: (agenciesRes.data ?? []).map((a) => ({
      id: a.id,
      name: a.name,
      code: a.code,
      isActive: a.is_active,
    })),
  };
}

export async function getAdminSlaData(): Promise<AdminSlaData> {
  const fetchedAtMs = Date.now();
  if (!isSupabaseAdminConfigured()) {
    return {
      configured: false,
      loadError: false,
      slaMode: "CALENDAR",
      fetchedAtMs,
      tickets: [],
      agencies: [],
    };
  }

  const admin = createAdminClient();
  const settings = await getRuntimeSettings(admin);

  const [ticketsRes, agenciesRes] = await Promise.all([
    fetchAllPages<RawAdminTicketRow>((from, to) =>
      admin
        .from("tickets")
        .select(TICKET_SELECT_FIELDS)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(from, to)
        .returns<RawAdminTicketRow[]>(),
    ),
    admin
      .from("agencies")
      .select("id, name, code, is_active")
      .order("name", { ascending: true })
      .returns<
        Array<{ id: string; name: string; code: string; is_active: boolean }>
      >(),
  ]);

  if (ticketsRes.error || agenciesRes.error) {
    return {
      configured: true,
      loadError: true,
      slaMode: settings.slaMode,
      fetchedAtMs,
      tickets: [],
      agencies: [],
    };
  }

  return {
    configured: true,
    loadError: false,
    slaMode: settings.slaMode,
    fetchedAtMs,
    tickets: ticketsRes.data.map(mapAdminTicketRow),
    agencies: (agenciesRes.data ?? []).map((a) => ({
      id: a.id,
      name: a.name,
      code: a.code,
      isActive: a.is_active,
    })),
  };
}

export async function getAdminEscalationsData(): Promise<AdminEscalationsData> {
  const fetchedAtMs = Date.now();
  const cronConfigured = isCronConfigured();
  if (!isSupabaseAdminConfigured()) {
    return {
      configured: false,
      loadError: false,
      slaMode: "CALENDAR",
      cronConfigured,
      fetchedAtMs,
      pendingOverdueCount: 0,
      escalatedTickets: [],
      agencies: [],
    };
  }

  const admin = createAdminClient();
  const settings = await getRuntimeSettings(admin);
  const nowIso = new Date(fetchedAtMs).toISOString();

  const [escalatedRes, pendingRes, agenciesRes] = await Promise.all([
    fetchAllPages<RawAdminTicketRow>((from, to) =>
      admin
        .from("tickets")
        .select(TICKET_SELECT_FIELDS)
        .eq("is_escalated", true)
        .order("escalated_at", { ascending: false, nullsFirst: false })
        .order("sla_deadline", { ascending: true })
        .order("id", { ascending: false })
        .range(from, to)
        .returns<RawAdminTicketRow[]>(),
    ),
    admin
      .from("tickets")
      .select("id", { count: "exact", head: true })
      .in("status", ["NEW", "ACCEPTED", "IN_PROGRESS"])
      .eq("is_escalated", false)
      .lte("sla_deadline", nowIso),
    admin
      .from("agencies")
      .select("id, name, code, is_active")
      .order("name", { ascending: true })
      .returns<
        Array<{ id: string; name: string; code: string; is_active: boolean }>
      >(),
  ]);

  if (escalatedRes.error || pendingRes.error || agenciesRes.error) {
    return {
      configured: true,
      loadError: true,
      slaMode: settings.slaMode,
      cronConfigured,
      fetchedAtMs,
      pendingOverdueCount: 0,
      escalatedTickets: [],
      agencies: [],
    };
  }

  return {
    configured: true,
    loadError: false,
    slaMode: settings.slaMode,
    cronConfigured,
    fetchedAtMs,
    pendingOverdueCount: pendingRes.count ?? 0,
    escalatedTickets: (escalatedRes.data ?? []).map(mapAdminTicketRow),
    agencies: (agenciesRes.data ?? []).map((a) => ({
      id: a.id,
      name: a.name,
      code: a.code,
      isActive: a.is_active,
    })),
  };
}

export async function getAdminAgenciesData(): Promise<AdminAgenciesData> {
  if (!isSupabaseAdminConfigured()) {
    return {
      configured: false,
      loadError: false,
      slaMode: "CALENDAR",
      agencies: [],
    };
  }

  const admin = createAdminClient();
  const settings = await getRuntimeSettings(admin);

  const [agenciesRes, profilesRes, ticketsRes] = await Promise.all([
    admin
      .from("agencies")
      .select("id, name, code, description, is_active, created_at")
      .order("name", { ascending: true })
      .returns<
        Array<{
          id: string;
          name: string;
          code: string;
          description: string | null;
          is_active: boolean;
          created_at: string;
        }>
      >(),
    admin
      .from("profiles")
      .select("id, agency_id, is_active")
      .returns<Array<{ id: string; agency_id: string | null; is_active: boolean }>>(),
    fetchAllPages<{
      id: string;
      agency_id: string;
      status: TicketStatus;
      created_at: string;
      sla_deadline: string;
      sla_duration_minutes: number;
      completed_at: string | null;
      updated_at: string;
    }>((from, to) =>
      admin
        .from("tickets")
        .select(
          "id, agency_id, status, created_at, sla_deadline, sla_duration_minutes, completed_at, updated_at",
        )
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(from, to)
        .returns<
          Array<{
            id: string;
            agency_id: string;
            status: TicketStatus;
            created_at: string;
            sla_deadline: string;
            sla_duration_minutes: number;
            completed_at: string | null;
            updated_at: string;
          }>
        >(),
    ),
  ]);

  if (agenciesRes.error || profilesRes.error || ticketsRes.error) {
    return {
      configured: true,
      loadError: true,
      slaMode: settings.slaMode,
      agencies: [],
    };
  }

  const nowMs = Date.now();
  const profiles = profilesRes.data ?? [];
  const tickets = ticketsRes.data ?? [];

  const rows: AdminAgencySummaryRow[] = (agenciesRes.data ?? []).map((ag) => {
    const agProfiles = profiles.filter((p) => p.agency_id === ag.id);
    const agTickets = tickets.filter((t) => t.agency_id === ag.id);
    const active = agTickets.filter(
      (t) =>
        t.status === "NEW" ||
        t.status === "ACCEPTED" ||
        t.status === "IN_PROGRESS",
    );
    const done = agTickets.filter((t) => t.status === "COMPLETED");
    const onTime = done.filter(
      (t) =>
        getSlaMetrics(
          {
            createdAt: t.created_at,
            slaDeadline: t.sla_deadline,
            slaDurationMinutes: t.sla_duration_minutes,
            status: t.status,
            completedAt: t.completed_at,
            updatedAt: t.updated_at,
          },
          nowMs,
          settings.slaMode,
        ).health === "COMPLETED_ONTIME",
    ).length;

    return {
      id: ag.id,
      name: ag.name,
      code: ag.code,
      description: ag.description,
      isActive: ag.is_active,
      createdAt: ag.created_at,
      staffCount: agProfiles.length,
      ticketCount: agTickets.length,
      activeTicketCount: active.length,
      completedTicketCount: done.length,
      onTimePct: done.length > 0 ? Math.round((onTime / done.length) * 100) : 0,
    };
  });

  return {
    configured: true,
    loadError: false,
    slaMode: settings.slaMode,
    agencies: rows,
  };
}

export async function getAdminUsersData(
  currentAdminId: string,
): Promise<AdminUsersData> {
  if (!isSupabaseAdminConfigured()) {
    return {
      configured: false,
      loadError: false,
      currentAdminId,
      users: [],
      agencies: [],
    };
  }

  const admin = createAdminClient();
  const [profilesRes, agenciesRes, authUsersRes] = await Promise.all([
    admin
      .from("profiles")
      .select(
        "id, full_name, role, agency_id, is_active, created_at, agencies(name, code)",
      )
      .order("created_at", { ascending: false })
      .returns<
        Array<{
          id: string;
          full_name: string;
          role: UserRole;
          agency_id: string | null;
          is_active: boolean;
          created_at: string;
          agencies:
            | { name: string; code: string }
            | { name: string; code: string }[]
            | null;
        }>
      >(),
    admin
      .from("agencies")
      .select("id, name, code, is_active")
      .order("name", { ascending: true })
      .returns<
        Array<{ id: string; name: string; code: string; is_active: boolean }>
      >(),
    admin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
  ]);

  if (profilesRes.error || agenciesRes.error || authUsersRes.error) {
    return {
      configured: true,
      loadError: true,
      currentAdminId,
      users: [],
      agencies: [],
    };
  }

  const emailMap = new Map<string, string>(
    (authUsersRes.data?.users ?? []).map((u) => [u.id, u.email ?? "-"]),
  );

  const users: AdminUserRow[] = (profilesRes.data ?? []).map((p) => {
    const ag = Array.isArray(p.agencies) ? p.agencies[0] ?? null : p.agencies;
    return {
      id: p.id,
      fullName: p.full_name,
      email: emailMap.get(p.id) ?? "-",
      role: p.role,
      agencyId: p.agency_id,
      agencyName: ag?.name ?? null,
      agencyCode: ag?.code ?? null,
      isActive: p.is_active,
      createdAt: p.created_at,
    };
  });

  return {
    configured: true,
    loadError: false,
    currentAdminId,
    users,
    agencies: (agenciesRes.data ?? []).map((a) => ({
      id: a.id,
      name: a.name,
      code: a.code,
      isActive: a.is_active,
    })),
  };
}

export async function getAdminTriageRulesData(): Promise<AdminTriageRulesData> {
  if (!isSupabaseAdminConfigured()) {
    return {
      configured: false,
      loadError: false,
      rules: [],
      agencies: [],
    };
  }

  const admin = createAdminClient();
  const [rulesRes, agenciesRes] = await Promise.all([
    admin
      .from("triage_rules")
      .select(
        "id, keyword, category, agency_id, priority, urgency_score, sla_minutes, is_active, created_at, agencies(name, code)",
      )
      .order("urgency_score", { ascending: false })
      .order("keyword", { ascending: true })
      .returns<
        Array<{
          id: string;
          keyword: string;
          category: string;
          agency_id: string;
          priority: TicketPriority;
          urgency_score: number;
          sla_minutes: number;
          is_active: boolean;
          created_at: string;
          agencies:
            | { name: string; code: string }
            | { name: string; code: string }[]
            | null;
        }>
      >(),
    admin
      .from("agencies")
      .select("id, name, code, is_active")
      .order("name", { ascending: true })
      .returns<
        Array<{ id: string; name: string; code: string; is_active: boolean }>
      >(),
  ]);

  if (rulesRes.error || agenciesRes.error) {
    return {
      configured: true,
      loadError: true,
      rules: [],
      agencies: [],
    };
  }

  const rules: AdminTriageRuleRow[] = (rulesRes.data ?? []).map((r) => {
    const ag = Array.isArray(r.agencies) ? r.agencies[0] ?? null : r.agencies;
    return {
      id: r.id,
      keyword: r.keyword,
      category: r.category,
      agencyId: r.agency_id,
      agencyName: ag?.name ?? "-",
      agencyCode: ag?.code ?? "-",
      priority: r.priority,
      urgencyScore: r.urgency_score,
      slaMinutes: r.sla_minutes,
      isActive: r.is_active,
      createdAt: r.created_at,
    };
  });

  return {
    configured: true,
    loadError: false,
    rules,
    agencies: (agenciesRes.data ?? []).map((a) => ({
      id: a.id,
      name: a.name,
      code: a.code,
      isActive: a.is_active,
    })),
  };
}

export async function getAdminSettingsData(): Promise<AdminSettingsData> {
  const cronConfigured = isCronConfigured();
  if (!isSupabaseAdminConfigured()) {
    return {
      configured: false,
      loadError: false,
      slaMode: "CALENDAR",
      publicRateLimitPerMin: 5,
      updatedAt: null,
      updatedByName: null,
      cronConfigured,
    };
  }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("system_settings")
    .select("key, value, updated_at, profiles(full_name)")
    .in("key", ["sla_mode", "public_rate_limit_per_min"])
    .returns<
      Array<{
        key: string;
        value: unknown;
        updated_at: string;
        profiles: { full_name: string } | { full_name: string }[] | null;
      }>
    >();

  if (error) {
    return {
      configured: true,
      loadError: true,
      slaMode: "CALENDAR",
      publicRateLimitPerMin: 5,
      updatedAt: null,
      updatedByName: null,
      cronConfigured,
    };
  }

  let slaMode: SlaMode = "CALENDAR";
  let publicRateLimitPerMin = 5;
  let updatedAt: string | null = null;
  let updatedByName: string | null = null;

  for (const row of data ?? []) {
    if (row.key === "sla_mode" && row.value === "BUSINESS") {
      slaMode = "BUSINESS";
    }
    if (
      row.key === "public_rate_limit_per_min" &&
      typeof row.value === "number" &&
      row.value > 0
    ) {
      publicRateLimitPerMin = row.value;
    }
    if (!updatedAt || Date.parse(row.updated_at) > Date.parse(updatedAt)) {
      updatedAt = row.updated_at;
      const pr = Array.isArray(row.profiles)
        ? row.profiles[0] ?? null
        : row.profiles;
      updatedByName = pr?.full_name ?? null;
    }
  }

  return {
    configured: true,
    loadError: false,
    slaMode,
    publicRateLimitPerMin,
    updatedAt,
    updatedByName,
    cronConfigured,
  };
}
