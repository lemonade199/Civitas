import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured } from "@/lib/supabase/env";
import {
  getAuditFailureLabel,
  runControlledTamperSimulation,
  verifyAuditChain,
  type AuditChainVerificationResult,
  type AuditEntryFailureReason,
  type AuditFailureReason,
  type AuditLogRecord,
  type AuditTamperSimulationResult,
} from "@/lib/server/audit";
import {
  getEventTypeLabel,
  sanitizeTrackingCodeParam,
} from "@/lib/public-tracking";
import type { TicketStatus, UserRole } from "@/types/database";

export interface AdminAuditTicketSummary {
  ticketId: string;
  trackingCode: string;
  title: string;
  status: TicketStatus;
  totalEvents: number;
  latestSequence: number;
  latestEventAt: string;
  valid: boolean;
  firstBrokenSequence: number | null;
  failureReason: AuditFailureReason | null;
}

export interface AdminAuditLogRow {
  id: string;
  ticketId: string;
  trackingCode: string;
  ticketTitle: string;
  sequenceNumber: number;
  eventType: string;
  eventLabel: string;
  payload: Record<string, unknown>;
  actorId: string | null;
  actorName: string;
  actorRole: UserRole | null;
  prevHash: string;
  currentHash: string;
  expectedHash: string | null;
  expectedPrevHash: string | null;
  valid: boolean;
  failureReason: AuditEntryFailureReason | null;
  createdAt: string;
}

export interface AdminAuditLogsData {
  configured: boolean;
  loadError: boolean;
  fetchedAtMs: number;
  totalAuditLogsCount: number;
  inspectedTicketCount: number;
  validChainsCount: number;
  brokenChainsCount: number;
  tickets: AdminAuditTicketSummary[];
  logs: AdminAuditLogRow[];
}

export interface PublicAuditStepSummary {
  sequenceNumber: number;
  eventType: string;
  eventLabel: string;
  valid: boolean;
  failureReason: AuditEntryFailureReason | null;
  failureLabel: string | null;
  createdAt: string;
  prevHashPrefix: string;
  currentHashPrefix: string;
}

export interface PublicAuditVerificationResponse {
  trackingCode: string;
  valid: boolean;
  totalEvents: number;
  verifiedEvents: number;
  firstBrokenSequence: number | null;
  failureReason: AuditFailureReason | null;
  failureLabel: string;
  latestSequence: number;
  latestHashPrefix: string | null;
  checkedAt: string;
  steps: PublicAuditStepSummary[];
}

export type PublicAuditVerificationLookup =
  | { status: "invalid_code" }
  | { status: "unconfigured" }
  | { status: "not_found" }
  | { status: "error" }
  | { status: "found"; verification: PublicAuditVerificationResponse };

interface RawAuditLogRow {
  id: string;
  ticket_id: string;
  sequence_number: number;
  event_type: string;
  payload: Record<string, unknown> | null;
  actor_id: string | null;
  prev_hash: string;
  current_hash: string;
  created_at: string;
}

interface RawTicketSummaryRow {
  id: string;
  tracking_code: string;
  title: string;
  status: TicketStatus;
  updated_at: string;
}

interface RawProfileRow {
  id: string;
  full_name: string;
  role: UserRole;
}

function toAuditRecord(row: RawAuditLogRow): AuditLogRecord {
  return {
    id: row.id,
    ticketId: row.ticket_id,
    sequenceNumber: row.sequence_number,
    eventType: row.event_type,
    payload: row.payload ?? {},
    actorId: row.actor_id,
    prevHash: row.prev_hash,
    currentHash: row.current_hash,
    createdAt: row.created_at,
  };
}

export async function getAdminAuditLogsData(): Promise<AdminAuditLogsData> {
  const fetchedAtMs = Date.now();
  if (!isSupabaseAdminConfigured()) {
    return {
      configured: false,
      loadError: false,
      fetchedAtMs,
      totalAuditLogsCount: 0,
      inspectedTicketCount: 0,
      validChainsCount: 0,
      brokenChainsCount: 0,
      tickets: [],
      logs: [],
    };
  }

  const admin = createAdminClient();

  const [countRes, ticketsRes] = await Promise.all([
    admin.from("audit_logs").select("id", { count: "exact", head: true }),
    admin
      .from("tickets")
      .select("id, tracking_code, title, status, updated_at")
      .order("updated_at", { ascending: false })
      .limit(60)
      .returns<RawTicketSummaryRow[]>(),
  ]);

  if (countRes.error || ticketsRes.error) {
    return {
      configured: true,
      loadError: true,
      fetchedAtMs,
      totalAuditLogsCount: 0,
      inspectedTicketCount: 0,
      validChainsCount: 0,
      brokenChainsCount: 0,
      tickets: [],
      logs: [],
    };
  }

  const ticketRows = ticketsRes.data ?? [];
  const totalAuditLogsCount = countRes.count ?? 0;
  if (ticketRows.length === 0) {
    return {
      configured: true,
      loadError: false,
      fetchedAtMs,
      totalAuditLogsCount,
      inspectedTicketCount: 0,
      validChainsCount: 0,
      brokenChainsCount: 0,
      tickets: [],
      logs: [],
    };
  }

  const ticketIds = ticketRows.map((t) => t.id);
  const { data: rawLogs, error: logsError } = await admin
    .from("audit_logs")
    .select(
      "id, ticket_id, sequence_number, event_type, payload, actor_id, prev_hash, current_hash, created_at",
    )
    .in("ticket_id", ticketIds)
    .order("ticket_id", { ascending: true })
    .order("sequence_number", { ascending: true })
    .returns<RawAuditLogRow[]>();

  if (logsError) {
    return {
      configured: true,
      loadError: true,
      fetchedAtMs,
      totalAuditLogsCount,
      inspectedTicketCount: 0,
      validChainsCount: 0,
      brokenChainsCount: 0,
      tickets: [],
      logs: [],
    };
  }

  const logsData = rawLogs ?? [];
  const actorIds = Array.from(
    new Set(
      logsData
        .map((row) => row.actor_id)
        .filter((id): id is string => typeof id === "string" && id.length > 0),
    ),
  );

  const actorMap = new Map<string, { fullName: string; role: UserRole }>();
  if (actorIds.length > 0) {
    const { data: profiles } = await admin
      .from("profiles")
      .select("id, full_name, role")
      .in("id", actorIds)
      .returns<RawProfileRow[]>();
    for (const p of profiles ?? []) {
      actorMap.set(p.id, { fullName: p.full_name, role: p.role });
    }
  }

  const ticketMap = new Map(ticketRows.map((t) => [t.id, t]));
  const groupedLogs = new Map<string, RawAuditLogRow[]>();
  for (const row of logsData) {
    const bucket = groupedLogs.get(row.ticket_id) ?? [];
    bucket.push(row);
    groupedLogs.set(row.ticket_id, bucket);
  }

  const ticketSummaries: AdminAuditTicketSummary[] = [];
  const enrichedLogs: AdminAuditLogRow[] = [];
  let validChainsCount = 0;
  let brokenChainsCount = 0;

  for (const ticket of ticketRows) {
    const rawChain = groupedLogs.get(ticket.id) ?? [];
    if (rawChain.length === 0) continue;

    const records = rawChain.map(toAuditRecord);
    const verification = verifyAuditChain(ticket.id, records);
    const checkById = new Map(verification.entries.map((e) => [e.id, e]));

    if (verification.valid) {
      validChainsCount += 1;
    } else {
      brokenChainsCount += 1;
    }

    const latestRecord = records[records.length - 1];
    ticketSummaries.push({
      ticketId: ticket.id,
      trackingCode: ticket.tracking_code,
      title: ticket.title,
      status: ticket.status,
      totalEvents: verification.totalEvents,
      latestSequence: verification.latestSequence,
      latestEventAt: latestRecord.createdAt,
      valid: verification.valid,
      firstBrokenSequence: verification.firstBrokenSequence,
      failureReason: verification.failureReason,
    });

    for (const row of rawChain) {
      const check = checkById.get(row.id);
      const actor = row.actor_id ? actorMap.get(row.actor_id) ?? null : null;
      const ticketMeta = ticketMap.get(row.ticket_id);

      enrichedLogs.push({
        id: row.id,
        ticketId: row.ticket_id,
        trackingCode: ticketMeta?.tracking_code ?? "-",
        ticketTitle: ticketMeta?.title ?? "-",
        sequenceNumber: row.sequence_number,
        eventType: row.event_type,
        eventLabel: getEventTypeLabel(row.event_type),
        payload: row.payload ?? {},
        actorId: row.actor_id,
        actorName: actor
          ? actor.fullName
          : row.event_type === "TICKET_CREATED"
            ? "Pelapor Publik"
            : "Sistem Otomatis",
        actorRole: actor?.role ?? null,
        prevHash: row.prev_hash,
        currentHash: row.current_hash,
        expectedHash: check?.expectedHash ?? null,
        expectedPrevHash: check?.expectedPrevHash ?? null,
        valid: check?.valid ?? false,
        failureReason: check?.failureReason ?? null,
        createdAt: row.created_at,
      });
    }
  }

  ticketSummaries.sort(
    (a, b) => Date.parse(b.latestEventAt) - Date.parse(a.latestEventAt),
  );
  enrichedLogs.sort((a, b) => {
    const timeDiff = Date.parse(b.createdAt) - Date.parse(a.createdAt);
    if (!Number.isNaN(timeDiff) && timeDiff !== 0) return timeDiff;
    return b.sequenceNumber - a.sequenceNumber;
  });

  return {
    configured: true,
    loadError: false,
    fetchedAtMs,
    totalAuditLogsCount,
    inspectedTicketCount: ticketSummaries.length,
    validChainsCount,
    brokenChainsCount,
    tickets: ticketSummaries,
    logs: enrichedLogs,
  };
}

export async function verifyTicketAuditById(ticketId: string): Promise<{
  found: boolean;
  trackingCode?: string;
  result?: AuditChainVerificationResult;
  checkedAt: string;
}> {
  const checkedAt = new Date().toISOString();
  const admin = createAdminClient();

  const [ticketRes, logsRes] = await Promise.all([
    admin
      .from("tickets")
      .select("id, tracking_code")
      .eq("id", ticketId)
      .maybeSingle<{ id: string; tracking_code: string }>(),
    admin
      .from("audit_logs")
      .select(
        "id, ticket_id, sequence_number, event_type, payload, actor_id, prev_hash, current_hash, created_at",
      )
      .eq("ticket_id", ticketId)
      .order("sequence_number", { ascending: true })
      .returns<RawAuditLogRow[]>(),
  ]);

  if (ticketRes.error || logsRes.error) {
    throw new Error("Gagal mengambil audit log tiket.");
  }
  if (!ticketRes.data) {
    return { found: false, checkedAt };
  }

  const records = (logsRes.data ?? []).map(toAuditRecord);
  const result = verifyAuditChain(ticketId, records);

  return {
    found: true,
    trackingCode: ticketRes.data.tracking_code,
    result,
    checkedAt,
  };
}

export async function verifyAllTicketAudits(): Promise<{
  totalTickets: number;
  validTickets: number;
  brokenTickets: number;
  totalEvents: number;
  truncated: boolean;
  checkedAt: string;
  brokenDetails: Array<{
    ticketId: string;
    trackingCode: string;
    firstBrokenSequence: number | null;
    failureReason: AuditFailureReason | null;
    totalEvents: number;
  }>;
}> {
  const checkedAt = new Date().toISOString();
  const admin = createAdminClient();
  const MAX_TICKETS = 500;

  const {
    data: ticketRows,
    count: totalTicketCount,
    error: ticketError,
  } = await admin
    .from("tickets")
    .select("id, tracking_code", { count: "exact" })
    .order("created_at", { ascending: false })
    .limit(MAX_TICKETS)
    .returns<Array<{ id: string; tracking_code: string }>>();

  if (ticketError) {
    throw new Error("Gagal memuat daftar tiket untuk verifikasi audit.");
  }

  const tickets = ticketRows ?? [];
  const truncated = (totalTicketCount ?? tickets.length) > tickets.length;
  const trackingMap = new Map(tickets.map((t) => [t.id, t.tracking_code]));

  const logsByTicket = new Map<string, AuditLogRecord[]>();
  let totalEvents = 0;

  for (let i = 0; i < tickets.length; i += 100) {
    const chunkIds = tickets.slice(i, i + 100).map((t) => t.id);
    const { data: chunkLogs, error: logsError } = await admin
      .from("audit_logs")
      .select(
        "id, ticket_id, sequence_number, event_type, payload, actor_id, prev_hash, current_hash, created_at",
      )
      .in("ticket_id", chunkIds)
      .order("ticket_id", { ascending: true })
      .order("sequence_number", { ascending: true })
      .returns<RawAuditLogRow[]>();

    if (logsError) {
      throw new Error("Gagal memuat rantai audit log.");
    }

    for (const row of chunkLogs ?? []) {
      totalEvents += 1;
      const list = logsByTicket.get(row.ticket_id) ?? [];
      list.push(toAuditRecord(row));
      logsByTicket.set(row.ticket_id, list);
    }
  }

  let validTickets = 0;
  let brokenTickets = 0;
  const brokenDetails: Array<{
    ticketId: string;
    trackingCode: string;
    firstBrokenSequence: number | null;
    failureReason: AuditFailureReason | null;
    totalEvents: number;
  }> = [];

  for (const ticket of tickets) {
    const chain = logsByTicket.get(ticket.id) ?? [];
    const result = verifyAuditChain(ticket.id, chain);
    if (result.valid) {
      validTickets += 1;
    } else {
      brokenTickets += 1;
      brokenDetails.push({
        ticketId: ticket.id,
        trackingCode: trackingMap.get(ticket.id) ?? "-",
        firstBrokenSequence: result.firstBrokenSequence,
        failureReason: result.failureReason,
        totalEvents: result.totalEvents,
      });
    }
  }

  return {
    totalTickets: tickets.length,
    validTickets,
    brokenTickets,
    totalEvents,
    truncated,
    checkedAt,
    brokenDetails,
  };
}

export async function simulateTicketAuditTamper(
  ticketId: string,
  targetSequence?: number,
): Promise<{
  found: boolean;
  trackingCode?: string;
  simulation?: AuditTamperSimulationResult;
  checkedAt: string;
}> {
  const checkedAt = new Date().toISOString();
  const admin = createAdminClient();

  const [ticketRes, logsRes] = await Promise.all([
    admin
      .from("tickets")
      .select("id, tracking_code")
      .eq("id", ticketId)
      .maybeSingle<{ id: string; tracking_code: string }>(),
    admin
      .from("audit_logs")
      .select(
        "id, ticket_id, sequence_number, event_type, payload, actor_id, prev_hash, current_hash, created_at",
      )
      .eq("ticket_id", ticketId)
      .order("sequence_number", { ascending: true })
      .returns<RawAuditLogRow[]>(),
  ]);

  if (ticketRes.error || logsRes.error) {
    throw new Error("Gagal memuat audit log untuk simulasi.");
  }
  if (!ticketRes.data) {
    return { found: false, checkedAt };
  }

  const records = (logsRes.data ?? []).map(toAuditRecord);
  const simulation = runControlledTamperSimulation(
    ticketId,
    records,
    targetSequence,
  );

  return {
    found: true,
    trackingCode: ticketRes.data.tracking_code,
    simulation,
    checkedAt,
  };
}

export async function verifyPublicTicketAuditByCode(
  rawCode: string,
): Promise<PublicAuditVerificationLookup> {
  const { code, valid } = sanitizeTrackingCodeParam(rawCode);
  if (!valid) {
    return { status: "invalid_code" };
  }

  if (!isSupabaseAdminConfigured()) {
    return { status: "unconfigured" };
  }

  const admin = createAdminClient();
  const { data: ticketRow, error: ticketError } = await admin
    .from("tickets")
    .select("id, tracking_code")
    .eq("tracking_code", code)
    .maybeSingle<{ id: string; tracking_code: string }>();

  if (ticketError) {
    return { status: "error" };
  }
  if (!ticketRow) {
    return { status: "not_found" };
  }

  const { data: logsData, error: logsError } = await admin
    .from("audit_logs")
    .select(
      "id, ticket_id, sequence_number, event_type, payload, actor_id, prev_hash, current_hash, created_at",
    )
    .eq("ticket_id", ticketRow.id)
    .order("sequence_number", { ascending: true })
    .returns<RawAuditLogRow[]>();

  if (logsError) {
    return { status: "error" };
  }

  const records = (logsData ?? []).map(toAuditRecord);
  const result = verifyAuditChain(ticketRow.id, records);
  const checkedAt = new Date().toISOString();

  // Strictly public-safe output: NEVER return raw payload, actor_id, or internal notes.
  return {
    status: "found",
    verification: {
      trackingCode: ticketRow.tracking_code,
      valid: result.valid,
      totalEvents: result.totalEvents,
      verifiedEvents: result.verifiedEvents,
      firstBrokenSequence: result.firstBrokenSequence,
      failureReason: result.failureReason,
      failureLabel: getAuditFailureLabel(result.failureReason),
      latestSequence: result.latestSequence,
      latestHashPrefix: result.latestHash ? result.latestHash.slice(0, 16) : null,
      checkedAt,
      steps: result.entries.map((entry) => ({
        sequenceNumber: entry.sequenceNumber,
        eventType: entry.eventType,
        eventLabel: getEventTypeLabel(entry.eventType),
        valid: entry.valid,
        failureReason: entry.failureReason,
        failureLabel: entry.failureReason
          ? getAuditFailureLabel(entry.failureReason)
          : null,
        createdAt: entry.createdAt,
        prevHashPrefix: entry.actualPrevHash.slice(0, 12),
        currentHashPrefix: entry.actualHash.slice(0, 12),
      })),
    },
  };
}
