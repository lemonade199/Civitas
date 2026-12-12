import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured } from "@/lib/supabase/env";
import type { AuthenticatedStaff } from "@/lib/auth/session";
import { GENESIS_HASH, computeAuditHash } from "@/lib/server/audit";
import { fetchAllPages } from "@/lib/server/pagination";
import { getRuntimeSettings } from "@/lib/server/settings";
import { getEventTypeLabel } from "@/lib/public-tracking";
import { getSlaMetrics, type SlaMode } from "@/lib/sla";
import { UUID_REGEX } from "@/lib/validations/officer";
import type { TrendPoint } from "@/components/shared/simple-charts";
import type {
  EvidenceKind,
  TicketPriority,
  TicketStatus,
  UserRole,
} from "@/types/database";

export interface OfficerTicketRow {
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
  transferCount: number;
  supportCount: number;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OfficerDashboardData {
  configured: boolean;
  loadError: boolean;
  slaMode: SlaMode;
  agencyName: string;
  fetchedAtMs: number;
  stats: {
    total: number;
    baru: number;
    diterima: number;
    diproses: number;
    selesai: number;
    terlambat: number;
    mendekati: number;
    avgCompletionLabel: string;
  };
  tickets: OfficerTicketRow[];
  trend: TrendPoint[];
}

export interface OfficerTicketEventItem {
  id: string;
  eventType: string;
  eventLabel: string;
  publicNote: string | null;
  internalNote: string | null;
  actorLabel: string;
  createdAt: string;
}

export interface OfficerTicketEvidenceItem {
  id: string;
  kind: EvidenceKind;
  isPublic: boolean;
  fileName: string;
  mimeType: string;
  fileSize: number;
  uploadedAt: string;
  signedUrl: string | null;
}

export interface OfficerTicketTransferItem {
  id: string;
  fromAgencyName: string;
  toAgencyName: string;
  reason: string;
  createdAt: string;
}

export interface OfficerTicketDetail {
  ticket: OfficerTicketRow;
  reporter: {
    name: string | null;
    contact: string | null;
  } | null;
  events: OfficerTicketEventItem[];
  evidence: OfficerTicketEvidenceItem[];
  transfers: OfficerTicketTransferItem[];
  audit: {
    totalEvents: number;
    latestSequence: number;
    latestHashPrefix: string | null;
  };
  agencies: Array<{ id: string; name: string; code: string }>;
}

export type OfficerDetailResult =
  | { status: "unconfigured" }
  | { status: "not_found" }
  | { status: "forbidden" }
  | { status: "error" }
  | {
      status: "found";
      detail: OfficerTicketDetail;
      fetchedAtMs: number;
      slaMode: SlaMode;
    };

interface RawTicketJoinRow {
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
  transfer_count: number;
  support_count: number;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
  agencies: { name: string; code: string } | { name: string; code: string }[] | null;
}

interface RawOfficerEventRow {
  id: string;
  event_type: string;
  public_note: string | null;
  internal_note: string | null;
  created_at: string;
  profiles:
    | { full_name: string; role: UserRole }
    | { full_name: string; role: UserRole }[]
    | null;
}

interface RawEvidenceRow {
  id: string;
  kind: EvidenceKind;
  is_public: boolean;
  storage_path: string;
  file_name: string;
  mime_type: string;
  file_size: number;
  uploaded_at: string;
}

interface RawTransferRow {
  id: string;
  from_agency_id: string;
  to_agency_id: string;
  reason: string;
  created_at: string;
}

function mapTicketRow(row: RawTicketJoinRow): OfficerTicketRow {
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
  tickets: OfficerTicketRow[],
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

async function fetchScopedTickets(
  staff: AuthenticatedStaff,
): Promise<{ tickets: OfficerTicketRow[]; loadError: boolean } | null> {
  if (!isSupabaseAdminConfigured()) return null;
  if (staff.role !== "ADMIN" && !staff.agencyId) {
    return { tickets: [], loadError: false };
  }

  const admin = createAdminClient();
  const { data, error } = await fetchAllPages<RawTicketJoinRow>((from, to) => {
    let query = admin
      .from("tickets")
      .select(
        "id, tracking_code, title, description, category, location_text, priority, status, urgency_score, triage_reason, matched_keywords, agency_id, is_anonymous, sla_duration_minutes, sla_deadline, is_escalated, transfer_count, support_count, completed_at, created_at, updated_at, agencies(name, code)",
      )
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, to);

    if (staff.role !== "ADMIN" && staff.agencyId) {
      query = query.eq("agency_id", staff.agencyId);
    }

    return query.returns<RawTicketJoinRow[]>();
  });

  if (error) {
    return { tickets: [], loadError: true };
  }
  return { tickets: data.map(mapTicketRow), loadError: false };
}

export async function getOfficerDashboardData(
  staff: AuthenticatedStaff,
): Promise<OfficerDashboardData> {
  const fetchedAtMs = Date.now();
  const scoped = await fetchScopedTickets(staff);
  const agencyName =
    staff.agencyName ??
    (staff.role === "ADMIN" ? "Semua Instansi" : "Instansi");

  if (scoped === null) {
    return {
      configured: false,
      loadError: false,
      slaMode: "CALENDAR",
      agencyName,
      fetchedAtMs,
      stats: {
        total: 0,
        baru: 0,
        diterima: 0,
        diproses: 0,
        selesai: 0,
        terlambat: 0,
        mendekati: 0,
        avgCompletionLabel: "-",
      },
      tickets: [],
      trend: buildSevenDayTrend([], fetchedAtMs),
    };
  }

  const settings = await getRuntimeSettings(createAdminClient());
  const rows = scoped.tickets;

  let baru = 0;
  let diterima = 0;
  let diproses = 0;
  let selesai = 0;
  let terlambat = 0;
  let mendekati = 0;
  let completedDurationMs = 0;
  let completedDurationCount = 0;

  for (const t of rows) {
    if (t.status === "NEW") baru += 1;
    else if (t.status === "ACCEPTED") diterima += 1;
    else if (t.status === "IN_PROGRESS") diproses += 1;
    else if (t.status === "COMPLETED") {
      selesai += 1;
      if (t.completedAt) {
        const diff = Date.parse(t.completedAt) - Date.parse(t.createdAt);
        if (Number.isFinite(diff) && diff >= 0) {
          completedDurationMs += diff;
          completedDurationCount += 1;
        }
      }
    }

    const sla = getSlaMetrics(t, fetchedAtMs, settings.slaMode);
    if (sla.health === "OVERDUE") terlambat += 1;
    else if (sla.health === "WARNING") mendekati += 1;
  }

  let avgCompletionLabel = "-";
  if (completedDurationCount > 0) {
    const avgHours = Math.round(
      completedDurationMs / completedDurationCount / 3_600_000,
    );
    avgCompletionLabel = avgHours < 1 ? "< 1 jam" : `${avgHours} jam`;
  }

  return {
    configured: true,
    loadError: scoped.loadError,
    slaMode: settings.slaMode,
    agencyName,
    fetchedAtMs,
    stats: {
      total: rows.length,
      baru,
      diterima,
      diproses,
      selesai,
      terlambat,
      mendekati,
      avgCompletionLabel,
    },
    tickets: rows,
    trend: buildSevenDayTrend(rows, fetchedAtMs),
  };
}

export interface OfficerTicketsQueryOptions {
  page?: number;
  pageSize?: number;
  q?: string;
  category?: string;
  status?: string;
  priority?: string;
  sla?: string;
  sort?: "DATE_DESC" | "SLA_ASC" | "URGENCY_DESC";
}

const VALID_OFFICER_STATUSES = new Set<TicketStatus>([
  "NEW",
  "ACCEPTED",
  "IN_PROGRESS",
  "COMPLETED",
  "REJECTED",
]);
const VALID_OFFICER_PRIORITIES = new Set<TicketPriority>([
  "LOW",
  "MEDIUM",
  "HIGH",
  "EMERGENCY",
]);

function sanitizeOfficerSearch(raw: string | undefined): string {
  return (raw ?? "").replace(/[,()%*\\]/g, " ").trim().slice(0, 100);
}

export async function getOfficerTicketsList(
  staff: AuthenticatedStaff,
  options: OfficerTicketsQueryOptions = {},
): Promise<{
  configured: boolean;
  loadError: boolean;
  slaMode: SlaMode;
  agencyName: string;
  fetchedAtMs: number;
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  tickets: OfficerTicketRow[];
}> {
  const fetchedAtMs = Date.now();
  const pageSize = Math.min(Math.max(options.pageSize ?? 8, 1), 100);
  const requestedPage = Math.max(options.page ?? 1, 1);
  const agencyName =
    staff.agencyName ??
    (staff.role === "ADMIN" ? "Semua Instansi" : "Instansi");

  if (!isSupabaseAdminConfigured()) {
    return {
      configured: false,
      loadError: false,
      slaMode: "CALENDAR",
      agencyName,
      fetchedAtMs,
      page: 1,
      pageSize,
      totalCount: 0,
      totalPages: 1,
      tickets: [],
    };
  }

  if (staff.role !== "ADMIN" && !staff.agencyId) {
    return {
      configured: true,
      loadError: false,
      slaMode: "CALENDAR",
      agencyName,
      fetchedAtMs,
      page: 1,
      pageSize,
      totalCount: 0,
      totalPages: 1,
      tickets: [],
    };
  }

  const admin = createAdminClient();
  const settings = await getRuntimeSettings(admin);
  const safeQ = sanitizeOfficerSearch(options.q);
  const category =
    options.category && options.category !== "ALL" ? options.category : null;
  const status =
    options.status && VALID_OFFICER_STATUSES.has(options.status as TicketStatus)
      ? (options.status as TicketStatus)
      : null;
  const priority =
    options.priority &&
    VALID_OFFICER_PRIORITIES.has(options.priority as TicketPriority)
      ? (options.priority as TicketPriority)
      : null;
  const sla = options.sla ?? "ALL";
  const sort = options.sort ?? "DATE_DESC";
  const nowIso = new Date(fetchedAtMs).toISOString();

  const applyFiltersAndSort = <T,>(query: T): T => {
    let q = query as ReturnType<
      ReturnType<typeof admin.from>["select"]
    >;
    if (staff.role !== "ADMIN" && staff.agencyId) {
      q = q.eq("agency_id", staff.agencyId);
    }
    if (category) q = q.eq("category", category);
    if (status) q = q.eq("status", status);
    if (priority) q = q.eq("priority", priority);
    if (safeQ) {
      q = q.or(
        `tracking_code.ilike.%${safeQ}%,title.ilike.%${safeQ}%,location_text.ilike.%${safeQ}%`,
      );
    }
    if (sla === "OVERDUE") {
      q = q
        .in("status", ["NEW", "ACCEPTED", "IN_PROGRESS"])
        .lte("sla_deadline", nowIso);
    }
    if (sort === "SLA_ASC") {
      q = q.order("sla_deadline", { ascending: true });
    } else if (sort === "URGENCY_DESC") {
      q = q.order("urgency_score", { ascending: false });
    } else {
      q = q.order("created_at", { ascending: false });
    }
    q = q.order("id", { ascending: false });
    return q as T;
  };

  const selectFields =
    "id, tracking_code, title, description, category, location_text, priority, status, urgency_score, triage_reason, matched_keywords, agency_id, is_anonymous, sla_duration_minutes, sla_deadline, is_escalated, transfer_count, support_count, completed_at, created_at, updated_at, agencies(name, code)";

  if (sla === "SAFE" || sla === "WARNING") {
    const ticketsRes = await fetchAllPages<RawTicketJoinRow>((from, to) =>
      applyFiltersAndSort(
        admin
          .from("tickets")
          .select(selectFields)
          .in("status", ["NEW", "ACCEPTED", "IN_PROGRESS"])
          .gt("sla_deadline", nowIso)
          .range(from, to),
      ).returns<RawTicketJoinRow[]>(),
    );

    if (ticketsRes.error) {
      return {
        configured: true,
        loadError: true,
        slaMode: settings.slaMode,
        agencyName,
        fetchedAtMs,
        page: 1,
        pageSize,
        totalCount: 0,
        totalPages: 1,
        tickets: [],
      };
    }

    const filteredRows = ticketsRes.data
      .map(mapTicketRow)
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
      agencyName,
      fetchedAtMs,
      page: safePage,
      pageSize,
      totalCount,
      totalPages,
      tickets: pagedRows,
    };
  }

  const from = (requestedPage - 1) * pageSize;
  const to = from + pageSize - 1;
  const { data, count, error } = await applyFiltersAndSort(
    admin
      .from("tickets")
      .select(selectFields, { count: "exact" })
      .range(from, to),
  ).returns<RawTicketJoinRow[]>();

  if (error) {
    return {
      configured: true,
      loadError: true,
      slaMode: settings.slaMode,
      agencyName,
      fetchedAtMs,
      page: 1,
      pageSize,
      totalCount: 0,
      totalPages: 1,
      tickets: [],
    };
  }

  const totalCount = count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const safePage = Math.min(requestedPage, totalPages);

  return {
    configured: true,
    loadError: false,
    slaMode: settings.slaMode,
    agencyName,
    fetchedAtMs,
    page: safePage,
    pageSize,
    totalCount,
    totalPages,
    tickets: (data ?? []).map(mapTicketRow),
  };
}

export async function getOfficerTicketDetail(
  staff: AuthenticatedStaff,
  ticketId: string,
): Promise<OfficerDetailResult> {
  if (!isSupabaseAdminConfigured()) {
    return { status: "unconfigured" };
  }
  if (!UUID_REGEX.test(ticketId)) {
    return { status: "not_found" };
  }

  const admin = createAdminClient();
  const { data: ticketRow, error: ticketError } = await admin
    .from("tickets")
    .select(
      "id, tracking_code, title, description, category, location_text, priority, status, urgency_score, triage_reason, matched_keywords, agency_id, is_anonymous, sla_duration_minutes, sla_deadline, is_escalated, transfer_count, support_count, completed_at, created_at, updated_at, agencies(name, code)",
    )
    .eq("id", ticketId)
    .maybeSingle<RawTicketJoinRow>();

  if (ticketError) {
    return { status: "error" };
  }
  if (!ticketRow) {
    return { status: "not_found" };
  }

  if (
    staff.role !== "ADMIN" &&
    (!staff.agencyId || ticketRow.agency_id !== staff.agencyId)
  ) {
    return { status: "forbidden" };
  }

  const [
    settings,
    reporterRes,
    eventsRes,
    evidenceRes,
    transfersRes,
    auditCountRes,
    auditLatestRes,
    agenciesRes,
  ] = await Promise.all([
    getRuntimeSettings(admin),
    ticketRow.is_anonymous
      ? Promise.resolve({ data: null, error: null })
      : admin
          .from("ticket_reporters")
          .select("reporter_name, reporter_contact")
          .eq("ticket_id", ticketRow.id)
          .maybeSingle<{
            reporter_name: string | null;
            reporter_contact: string | null;
          }>(),
    admin
      .from("ticket_events")
      .select(
        "id, event_type, public_note, internal_note, created_at, profiles(full_name, role)",
      )
      .eq("ticket_id", ticketRow.id)
      .order("created_at", { ascending: true })
      .order("id", { ascending: true })
      .returns<RawOfficerEventRow[]>(),
    admin
      .from("ticket_evidence")
      .select(
        "id, kind, is_public, storage_path, file_name, mime_type, file_size, uploaded_at",
      )
      .eq("ticket_id", ticketRow.id)
      .order("uploaded_at", { ascending: true })
      .returns<RawEvidenceRow[]>(),
    admin
      .from("ticket_transfers")
      .select("id, from_agency_id, to_agency_id, reason, created_at")
      .eq("ticket_id", ticketRow.id)
      .order("created_at", { ascending: true })
      .returns<RawTransferRow[]>(),
    admin
      .from("audit_logs")
      .select("id", { count: "exact", head: true })
      .eq("ticket_id", ticketRow.id),
    admin
      .from("audit_logs")
      .select("sequence_number, current_hash")
      .eq("ticket_id", ticketRow.id)
      .order("sequence_number", { ascending: false })
      .limit(1)
      .maybeSingle<{ sequence_number: number; current_hash: string }>(),
    admin
      .from("agencies")
      .select("id, name, code, is_active")
      .order("name", { ascending: true })
      .returns<
        Array<{ id: string; name: string; code: string; is_active: boolean }>
      >(),
  ]);

  if (eventsRes.error || evidenceRes.error || transfersRes.error) {
    return { status: "error" };
  }

  const agencyMap = new Map(
    (agenciesRes.data ?? []).map((a) => [a.id, a.name]),
  );

  const evidence: OfficerTicketEvidenceItem[] = await Promise.all(
    (evidenceRes.data ?? []).map(async (ev) => {
      let signedUrl: string | null = null;
      try {
        const { data: signedData } = await admin.storage
          .from("ticket-evidence")
          .createSignedUrl(
            ev.storage_path,
            300,
            ev.mime_type === "application/pdf"
              ? { download: ev.file_name }
              : undefined,
          );
        signedUrl = signedData?.signedUrl ?? null;
      } catch {
        signedUrl = null;
      }
      return {
        id: ev.id,
        kind: ev.kind,
        isPublic: ev.is_public,
        fileName: ev.file_name,
        mimeType: ev.mime_type,
        fileSize: ev.file_size,
        uploadedAt: ev.uploaded_at,
        signedUrl,
      };
    }),
  );

  const events: OfficerTicketEventItem[] = (eventsRes.data ?? []).map((row) => {
    const profile = Array.isArray(row.profiles)
      ? row.profiles[0] ?? null
      : row.profiles;
    const actorLabel = profile
      ? `${profile.full_name} (${profile.role})`
      : row.event_type === "TICKET_CREATED"
        ? "Pelapor"
        : "Sistem";

    let eventLabel = getEventTypeLabel(row.event_type);
    if (row.event_type === "NOTE_ADDED") {
      if (!row.public_note?.trim() && row.internal_note?.trim()) {
        eventLabel = "Catatan Internal";
      } else if (row.public_note?.trim() && row.internal_note?.trim()) {
        eventLabel = "Catatan Publik & Internal";
      }
    }

    return {
      id: row.id,
      eventType: row.event_type,
      eventLabel,
      publicNote: row.public_note,
      internalNote: row.internal_note,
      actorLabel,
      createdAt: row.created_at,
    };
  });

  const transfers: OfficerTicketTransferItem[] = (transfersRes.data ?? []).map(
    (tr) => ({
      id: tr.id,
      fromAgencyName: agencyMap.get(tr.from_agency_id) ?? "-",
      toAgencyName: agencyMap.get(tr.to_agency_id) ?? "-",
      reason: tr.reason,
      createdAt: tr.created_at,
    }),
  );

  const latestHash = auditLatestRes.data?.current_hash ?? null;

  return {
    status: "found",
    fetchedAtMs: Date.now(),
    slaMode: settings.slaMode,
    detail: {
      ticket: mapTicketRow(ticketRow),
      reporter:
        !ticketRow.is_anonymous && reporterRes.data
          ? {
              name: reporterRes.data.reporter_name,
              contact: reporterRes.data.reporter_contact,
            }
          : null,
      events,
      evidence,
      transfers,
      audit: {
        totalEvents: auditCountRes.count ?? 0,
        latestSequence: auditLatestRes.data?.sequence_number ?? 0,
        latestHashPrefix: latestHash ? latestHash.slice(0, 12) : null,
      },
      agencies: (agenciesRes.data ?? [])
        .filter((a) => a.is_active)
        .map(({ id, name, code }) => ({ id, name, code })),
    },
  };
}

export async function getOfficerProfileSummary(
  staff: AuthenticatedStaff,
): Promise<{ total: number; active: number; completed: number }> {
  const scoped = await fetchScopedTickets(staff);
  if (!scoped) return { total: 0, active: 0, completed: 0 };
  const rows = scoped.tickets;
  const completed = rows.filter((t) => t.status === "COMPLETED").length;
  const active = rows.filter(
    (t) =>
      t.status === "NEW" ||
      t.status === "ACCEPTED" ||
      t.status === "IN_PROGRESS",
  ).length;
  return { total: rows.length, active, completed };
}

export async function authorizeOfficerTicket(
  staff: AuthenticatedStaff,
  ticketId: string,
): Promise<
  | {
      ok: true;
      ticket: { id: string; status: TicketStatus; agency_id: string };
    }
  | { ok: false; status: number; error: string }
> {
  if (!UUID_REGEX.test(ticketId)) {
    return { ok: false, status: 400, error: "ID tiket tidak valid." };
  }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("tickets")
    .select("id, status, agency_id")
    .eq("id", ticketId)
    .maybeSingle<{ id: string; status: TicketStatus; agency_id: string }>();

  if (error) {
    return { ok: false, status: 500, error: "Gagal memeriksa tiket." };
  }
  if (!data) {
    return { ok: false, status: 404, error: "Tiket tidak ditemukan." };
  }
  if (
    staff.role !== "ADMIN" &&
    (!staff.agencyId || data.agency_id !== staff.agencyId)
  ) {
    return {
      ok: false,
      status: 403,
      error: "Anda tidak berwenang mengakses tiket instansi lain.",
    };
  }

  return { ok: true, ticket: data };
}

export async function runWithAuditChainRetry<T>(params: {
  ticketId: string;
  actorId: string | null;
  eventType: string;
  payload:
    | Record<string, unknown>
    | ((
        attempt: number,
      ) => Record<string, unknown> | Promise<Record<string, unknown>>);
  execute: (ctx: {
    expectedSeq: number;
    prevHash: string;
    currentHash: string;
    nowIso: string;
    payload: Record<string, unknown>;
  }) => Promise<{ data: T | null; error: { code?: string; message: string } | null }>;
}): Promise<{
  data: T | null;
  error: { code?: string; message: string } | null;
  conflict?: boolean;
}> {
  const admin = createAdminClient();

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const { data: latestAudit, error: auditErr } = await admin
      .from("audit_logs")
      .select("sequence_number, current_hash")
      .eq("ticket_id", params.ticketId)
      .order("sequence_number", { ascending: false })
      .limit(1)
      .maybeSingle<{ sequence_number: number; current_hash: string }>();

    if (auditErr) {
      return {
        data: null,
        error: { code: auditErr.code, message: auditErr.message },
      };
    }

    const prevSeq = latestAudit?.sequence_number ?? 0;
    const prevHash = latestAudit?.current_hash ?? GENESIS_HASH;
    const expectedSeq = prevSeq + 1;
    const nowIso = new Date().toISOString();
    const attemptPayload =
      typeof params.payload === "function"
        ? await params.payload(attempt)
        : params.payload;
    const currentHash = computeAuditHash({
      ticketId: params.ticketId,
      actorId: params.actorId,
      prevHash,
      sequenceNumber: expectedSeq,
      eventType: params.eventType,
      payload: attemptPayload,
      createdAt: nowIso,
    });

    const result = await params.execute({
      expectedSeq,
      prevHash,
      currentHash,
      nowIso,
      payload: attemptPayload,
    });

    if (result.error?.code === "23505") {
      if (attempt < 4) {
        continue;
      }
      return {
        data: null,
        error: result.error,
        conflict: true,
      };
    }
    return result;
  }

  return {
    data: null,
    error: { message: "Konflik urutan audit trail." },
    conflict: true,
  };
}
