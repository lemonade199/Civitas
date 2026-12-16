import "server-only";
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured } from "@/lib/supabase/env";
import { computeAuditHash } from "@/lib/server/audit";
import { getAllowedOrigins } from "@/lib/server/origin";
import { getRuntimeSettings } from "@/lib/server/settings";
import { getEventTypeLabel } from "@/lib/public-tracking";
import type { AuthenticatedStaff } from "@/lib/auth/session";
import type {
  Agency,
  AuditLog,
  Ticket,
  TicketEvidence,
  TicketEvent,
  TicketTransfer,
  TriageRule,
  UserRole,
} from "@/types/database";

const ALLOWED_METHODS = "GET,POST,PATCH,DELETE,OPTIONS";
const ALLOWED_HEADERS = "Content-Type, Authorization";

const DEV_VITE_ORIGINS = new Set([
  "http://localhost:5173",
  "http://127.0.0.1:5173",
]);

export function buildCorsHeaders(request?: Request): Record<string, string> {
  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": ALLOWED_METHODS,
    "Access-Control-Allow-Headers": ALLOWED_HEADERS,
    "Cache-Control": "no-store",
    Vary: "Origin",
  };

  if (!request) return headers;

  const rawOrigin = request.headers.get("origin")?.trim();
  if (!rawOrigin) return headers;

  const normalizedOrigin = rawOrigin.toLowerCase();
  const allowed = getAllowedOrigins(request);
  if (
    allowed.has(normalizedOrigin) ||
    (process.env.NODE_ENV !== "production" &&
      DEV_VITE_ORIGINS.has(normalizedOrigin))
  ) {
    headers["Access-Control-Allow-Origin"] = rawOrigin;
  }

  return headers;
}

export const ALLOWED_FE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "application/pdf": ".pdf",
};

export type SanitizedFeAttachment =
  | {
      ok: true;
      fileName: string;
      mimeType: string;
      fileSize: number;
      storagePath: string;
    }
  | { ok: false; error: string };

export function sanitizeFeAttachment(
  input: { name?: unknown; sizeKb?: unknown; type?: unknown },
  ticketId: string,
  prefix = "",
): SanitizedFeAttachment {
  const rawName = typeof input.name === "string" ? input.name : "";
  const baseName = (rawName.split(/[/\\]/).pop() ?? "")
    .replace(/\.\./g, "")
    .replace(/[^a-zA-Z0-9._ -]/g, "_")
    .trim()
    .slice(0, 120);

  if (!baseName) {
    return { ok: false, error: "Nama file lampiran wajib diisi dan valid." };
  }

  const rawType =
    typeof input.type === "string" && input.type.trim()
      ? input.type.trim().toLowerCase()
      : "image/jpeg";
  if (!ALLOWED_FE_MIME_TYPES.has(rawType)) {
    return { ok: false, error: "Tipe file lampiran tidak diizinkan." };
  }

  const sizeKb =
    input.sizeKb === undefined ? 1 : Number(input.sizeKb);
  if (!Number.isFinite(sizeKb) || sizeKb <= 0 || sizeKb > 4096) {
    return {
      ok: false,
      error: "Ukuran file lampiran harus antara 1 KB hingga 4 MB.",
    };
  }

  const fileSize = Math.min(4194304, Math.max(1024, Math.round(sizeKb * 1024)));
  const ext = MIME_TO_EXT[rawType] ?? ".bin";
  const storagePath = `fe/${ticketId}/${prefix}${randomUUID()}${ext}`;

  return {
    ok: true,
    fileName: baseName,
    mimeType: rawType,
    fileSize,
    storagePath,
  };
}

export function feOptions(request: Request) {
  return new NextResponse(null, {
    status: 204,
    headers: buildCorsHeaders(request),
  });
}

export function feJson<T>(
  data: T,
  status = 200,
  request?: Request,
): NextResponse {
  return NextResponse.json(data, {
    status,
    headers: buildCorsHeaders(request),
  });
}

export function feError(
  message: string,
  status = 400,
  code?: string,
  request?: Request,
): NextResponse {
  return NextResponse.json(
    code ? { message, code } : { message },
    { status, headers: buildCorsHeaders(request) },
  );
}

export interface FeStaffUser {
  id: string;
  name: string;
  email: string;
  role: "ADMIN" | "OFFICER";
  agencyId?: string;
  title: string;
  isActive: boolean;
}

export interface FeAgency {
  id: string;
  code: string;
  name: string;
  shortName: string;
  description: string;
  isActive: boolean;
}

export interface FeTriageRule {
  id: string;
  keyword: string;
  category: string;
  agencyId: string;
  priority: "EMERGENCY" | "HIGH" | "MEDIUM" | "LOW";
  urgencyScore: number;
  slaMinutes: number;
  isActive: boolean;
}

export interface FeSystemSettings {
  slaMethod: "CALENDAR_24_7" | "BUSINESS_HOURS";
  rateLimitPerMinute: number;
}

export interface FeTicketAttachment {
  id: string;
  name: string;
  sizeKb: number;
  type: string;
  uploadedAt: string;
  uploadedBy: "CITIZEN" | "OFFICER";
  previewUrl?: string;
}

export interface FeTransferRecord {
  id: string;
  fromAgencyId: string;
  toAgencyId: string;
  reason: string;
  actorLabel: string;
  timestamp: string;
}

export interface FeTicket {
  id: string;
  trackingCode: string;
  title: string;
  description: string;
  category: string;
  location: string;
  kelurahan: string;
  rtRw: string;
  agencyId: string;
  priority: "EMERGENCY" | "HIGH" | "MEDIUM" | "LOW";
  urgencyScore: number;
  status: "NEW" | "ACCEPTED" | "IN_PROGRESS" | "COMPLETED" | "REJECTED";
  isAnonymous: boolean;
  reporterName?: string;
  reporterContact?: string;
  createdAt: string;
  updatedAt: string;
  firstResponseAt?: string;
  completedAt?: string;
  slaMinutes: number;
  slaDeadline: string;
  isEscalated: boolean;
  escalationReason?: string;
  transferCount: number;
  transferHistory: FeTransferRecord[];
  supportCount: number;
  triageReason: string;
  matchedKeywords: string[];
  attachments: FeTicketAttachment[];
  resolutionAttachments: FeTicketAttachment[];
  resolutionNote?: string;
  rejectionReason?: string;
}

export interface FeAuditEvent {
  id: string;
  ticketId: string;
  ticketCode: string;
  sequence: number;
  timestamp: string;
  actorLabel: string;
  eventType: string;
  publicSummary: string;
  internalNote?: string;
  prevHash: string;
  currentHash: string;
  expectedHash: string;
  payload: Record<string, string | number | boolean | null>;
}

/**
 * Extracts and validates the Supabase JWT from `Authorization: Bearer <token>`.
 * Returns null if missing, invalid, or if the user profile is inactive.
 */
export async function getBearerStaff(
  request: Request,
): Promise<AuthenticatedStaff | null> {
  if (!isSupabaseAdminConfigured()) return null;

  const authHeader = request.headers.get("authorization") ?? "";
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const token = match?.[1]?.trim();
  if (!token) return null;

  const admin = createAdminClient();
  const {
    data: { user },
    error: authError,
  } = await admin.auth.getUser(token);

  if (authError || !user) return null;

  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .select("id, full_name, role, agency_id, is_active, agencies(name)")
    .eq("id", user.id)
    .maybeSingle<{
      id: string;
      full_name: string;
      role: UserRole;
      agency_id: string | null;
      is_active: boolean;
      agencies: { name: string } | { name: string }[] | null;
    }>();

  if (profileError || !profile || !profile.is_active) {
    return null;
  }

  const agencyRelation = Array.isArray(profile.agencies)
    ? profile.agencies[0]
    : profile.agencies;

  return {
    id: profile.id,
    email: user.email ?? "",
    fullName: profile.full_name,
    role: profile.role,
    agencyId: profile.agency_id,
    agencyName: agencyRelation?.name ?? null,
    isActive: profile.is_active,
  };
}

export function mapAgency(row: Agency): FeAgency {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    shortName: row.code === "SATPOL" ? "Satpol PP" : row.code,
    description: row.description ?? "",
    isActive: row.is_active,
  };
}

export function mapTriageRule(row: TriageRule): FeTriageRule {
  return {
    id: row.id,
    keyword: row.keyword,
    category: row.category,
    agencyId: row.agency_id,
    priority: row.priority,
    urgencyScore: row.urgency_score,
    slaMinutes: row.sla_minutes,
    isActive: row.is_active,
  };
}

export async function getFeSettings(): Promise<FeSystemSettings> {
  const settings = await getRuntimeSettings();
  return {
    slaMethod:
      settings.slaMode === "BUSINESS"
        ? "BUSINESS_HOURS"
        : "CALENDAR_24_7",
    rateLimitPerMinute: settings.rateLimitPerMin,
  };
}

export function parseLocationText(locationText: string): {
  location: string;
  kelurahan: string;
  rtRw: string;
} {
  // composeLocationText format: "<address>, Kel. <kel>, RT/RW <rtRw>"
  const match = locationText.match(
    /^(.*?)(?:,\s*Kel\.\s*([^,]+))?(?:,\s*RT\/RW\s*(.+))?$/i,
  );
  if (!match) {
    return { location: locationText, kelurahan: "", rtRw: "" };
  }
  return {
    location: (match[1] ?? locationText).trim(),
    kelurahan: (match[2] ?? "").trim(),
    rtRw: (match[3] ?? "").trim(),
  };
}

export function mapStaffProfile(input: {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  agencyId: string | null;
  isActive: boolean;
  title?: string | null;
}): FeStaffUser {
  return {
    id: input.id,
    name: input.fullName,
    email: input.email,
    role: input.role,
    agencyId: input.agencyId ?? undefined,
    title:
      input.title?.trim() ||
      (input.role === "ADMIN" ? "Administrator Sistem" : "Petugas Lapangan"),
    isActive: input.isActive,
  };
}

function mapEvidence(row: TicketEvidence): FeTicketAttachment {
  return {
    id: row.id,
    name: row.file_name,
    sizeKb: Math.max(1, Math.round(row.file_size / 1024)),
    type: row.mime_type,
    uploadedAt: row.uploaded_at,
    uploadedBy: row.kind === "COMPLETION" ? "OFFICER" : "CITIZEN",
  };
}

const PUBLIC_AUDIT_PAYLOAD_KEYS = new Set([
  "status",
  "from_status",
  "to_status",
  "priority",
  "category",
  "agency_id",
  "from_agency_id",
  "to_agency_id",
  "tracking_code",
  "is_escalated",
  "transfer_count",
  "public_note",
]);

export function canStaffViewTicketPrivateData(
  staff: AuthenticatedStaff | null,
  ticketAgencyId: string | null | undefined,
): boolean {
  if (!staff) return false;
  if (staff.role === "ADMIN") return true;
  if (!staff.agencyId || !ticketAgencyId) return false;
  return staff.agencyId === ticketAgencyId;
}

export function pickPublicAuditPayload(
  payload: Record<string, unknown>,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(payload)) {
    if (PUBLIC_AUDIT_PAYLOAD_KEYS.has(k)) {
      out[k] = v;
    }
  }
  return out;
}

export async function hydrateFeTickets(
  ticketRows: Ticket[],
  staff: AuthenticatedStaff | null,
): Promise<FeTicket[]> {
  if (ticketRows.length === 0) return [];

  const admin = createAdminClient();
  const ticketIds = ticketRows.map((t) => t.id);
  const authorizedTicketIds = new Set<string>(
    ticketRows
      .filter((row) => canStaffViewTicketPrivateData(staff, row.agency_id))
      .map((row) => row.id),
  );
  const authorizedIdList = [...authorizedTicketIds];

  const [evidenceRes, transfersRes, eventsRes, reportersRes, profilesRes] =
    await Promise.all([
      admin
        .from("ticket_evidence")
        .select("*")
        .in("ticket_id", ticketIds)
        .order("uploaded_at", { ascending: true }),
      admin
        .from("ticket_transfers")
        .select("*")
        .in("ticket_id", ticketIds)
        .order("created_at", { ascending: true }),
      admin
        .from("ticket_events")
        .select("*")
        .in("ticket_id", ticketIds)
        .order("created_at", { ascending: true }),
      authorizedIdList.length > 0
        ? admin
            .from("ticket_reporters")
            .select("*")
            .in("ticket_id", authorizedIdList)
        : Promise.resolve({
            data: [] as Array<{
              ticket_id: string;
              reporter_name: string | null;
              reporter_contact: string | null;
            }>,
          }),
      authorizedIdList.length > 0
        ? admin.from("profiles").select("id, full_name")
        : Promise.resolve({
            data: [] as Array<{ id: string; full_name: string }>,
          }),
    ]);

  const profileMap = new Map<string, string>();
  for (const p of (profilesRes.data ?? []) as Array<{ id: string; full_name: string }>) {
    profileMap.set(p.id, p.full_name);
  }

  const evidenceByTicket = new Map<string, TicketEvidence[]>();
  for (const ev of (evidenceRes.data ?? []) as TicketEvidence[]) {
    if (!authorizedTicketIds.has(ev.ticket_id) && !ev.is_public) continue;
    const list = evidenceByTicket.get(ev.ticket_id) ?? [];
    list.push(ev);
    evidenceByTicket.set(ev.ticket_id, list);
  }

  const transfersByTicket = new Map<string, TicketTransfer[]>();
  for (const tr of (transfersRes.data ?? []) as TicketTransfer[]) {
    const list = transfersByTicket.get(tr.ticket_id) ?? [];
    list.push(tr);
    transfersByTicket.set(tr.ticket_id, list);
  }

  const eventsByTicket = new Map<string, TicketEvent[]>();
  for (const ev of (eventsRes.data ?? []) as TicketEvent[]) {
    const list = eventsByTicket.get(ev.ticket_id) ?? [];
    list.push(ev);
    eventsByTicket.set(ev.ticket_id, list);
  }

  const reporterMap = new Map<
    string,
    { reporter_name: string | null; reporter_contact: string | null }
  >();
  for (const rep of reportersRes.data ?? []) {
    reporterMap.set(rep.ticket_id, rep);
  }

  return ticketRows.map((row) => {
    const parsedLoc = parseLocationText(row.location_text);
    const evs = evidenceByTicket.get(row.id) ?? [];
    const transfers = transfersByTicket.get(row.id) ?? [];
    const events = eventsByTicket.get(row.id) ?? [];
    const reporter = reporterMap.get(row.id);

    const firstResponseEvent = events.find(
      (e) =>
        e.event_type === "ACCEPTED" ||
        e.event_type === "IN_PROGRESS" ||
        e.event_type === "STATUS_CHANGED",
    );
    const completedEvent = [...events]
      .reverse()
      .find((e) => e.event_type === "COMPLETED");
    const rejectedEvent = [...events]
      .reverse()
      .find((e) => e.event_type === "REJECTED");

    const canViewPrivate = authorizedTicketIds.has(row.id);
    const canSeeReporter = Boolean(canViewPrivate && !row.is_anonymous && reporter);

    return {
      id: row.id,
      trackingCode: row.tracking_code,
      title: row.title,
      description: row.description,
      category: row.category,
      location: parsedLoc.location,
      kelurahan: parsedLoc.kelurahan,
      rtRw: parsedLoc.rtRw,
      agencyId: row.agency_id,
      priority: row.priority,
      urgencyScore: row.urgency_score,
      status: row.status,
      isAnonymous: row.is_anonymous,
      reporterName: canSeeReporter
        ? (reporter?.reporter_name ?? undefined)
        : undefined,
      reporterContact: canSeeReporter
        ? (reporter?.reporter_contact ?? undefined)
        : undefined,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      firstResponseAt: firstResponseEvent?.created_at,
      completedAt: row.completed_at ?? undefined,
      slaMinutes: row.sla_duration_minutes,
      slaDeadline: row.sla_deadline,
      isEscalated: row.is_escalated,
      escalationReason: row.escalation_reason ?? undefined,
      transferCount: row.transfer_count,
      transferHistory: transfers.map((tr) => ({
        id: tr.id,
        fromAgencyId: tr.from_agency_id,
        toAgencyId: tr.to_agency_id,
        reason: tr.reason,
        actorLabel: canViewPrivate
          ? (profileMap.get(tr.transferred_by) ?? "Petugas Instansi")
          : "Petugas Instansi",
        timestamp: tr.created_at,
      })),
      supportCount: row.support_count,
      triageReason: row.triage_reason ?? "Klasifikasi otomatis sistem",
      matchedKeywords: row.matched_keywords ?? [],
      attachments: evs.filter((e) => e.kind === "REPORT").map(mapEvidence),
      resolutionAttachments: evs
        .filter((e) => e.kind === "COMPLETION")
        .map(mapEvidence),
      resolutionNote: completedEvent?.public_note ?? undefined,
      rejectionReason: rejectedEvent?.public_note ?? undefined,
    };
  });
}

function normalizeAuditPayload(
  payload: Record<string, unknown>,
): Record<string, string | number | boolean | null> {
  const out: Record<string, string | number | boolean | null> = {};
  for (const [k, v] of Object.entries(payload)) {
    if (
      v === null ||
      typeof v === "string" ||
      typeof v === "number" ||
      typeof v === "boolean"
    ) {
      out[k] = v;
    } else {
      out[k] = JSON.stringify(v);
    }
  }
  return out;
}

export async function hydrateFeAuditEvents(
  logs: AuditLog[],
  ticketCodeMap: Map<string, string>,
  staff: AuthenticatedStaff | null,
  ticketAgencyMap?: Map<string, string>,
): Promise<FeAuditEvent[]> {
  if (logs.length === 0) return [];

  const admin = createAdminClient();
  const ticketIds = [...new Set(logs.map((l) => l.ticket_id))];
  const resolvedAgencyMap = new Map<string, string>(ticketAgencyMap ?? []);
  const missingAgencyTicketIds =
    staff && staff.role !== "ADMIN"
      ? ticketIds.filter((id) => !resolvedAgencyMap.has(id))
      : [];

  const [profilesRes, eventsRes, ticketAgenciesRes] = await Promise.all([
    staff
      ? admin.from("profiles").select("id, full_name")
      : Promise.resolve({
          data: [] as Array<{ id: string; full_name: string }>,
        }),
    admin
      .from("ticket_events")
      .select("ticket_id, event_type, public_note, internal_note, created_at")
      .in("ticket_id", ticketIds),
    missingAgencyTicketIds.length > 0
      ? admin
          .from("tickets")
          .select("id, agency_id")
          .in("id", missingAgencyTicketIds)
      : Promise.resolve({
          data: [] as Array<{ id: string; agency_id: string }>,
        }),
  ]);

  for (const t of (ticketAgenciesRes.data ?? []) as Array<{
    id: string;
    agency_id: string;
  }>) {
    resolvedAgencyMap.set(t.id, t.agency_id);
  }

  const profileMap = new Map<string, string>();
  for (const p of (profilesRes.data ?? []) as Array<{ id: string; full_name: string }>) {
    profileMap.set(p.id, p.full_name);
  }

  const eventsList = (eventsRes.data ?? []) as Array<{
    ticket_id: string;
    event_type: string;
    public_note: string | null;
    internal_note: string | null;
    created_at: string;
  }>;

  return logs.map((log) => {
    const canViewPrivate = canStaffViewTicketPrivateData(
      staff,
      resolvedAgencyMap.get(log.ticket_id),
    );
    const matchedEvent = eventsList.find(
      (ev) =>
        ev.ticket_id === log.ticket_id &&
        ev.event_type === log.event_type &&
        Math.abs(
          new Date(ev.created_at).getTime() - new Date(log.created_at).getTime(),
        ) < 5000,
    );

    const payloadObj = log.payload ?? {};
    const publicNoteFromPayload =
      typeof payloadObj.public_note === "string" ? payloadObj.public_note : null;

    let expectedHash = log.current_hash;
    try {
      expectedHash = computeAuditHash({
        ticketId: log.ticket_id,
        actorId: log.actor_id,
        prevHash: log.prev_hash,
        sequenceNumber: log.sequence_number,
        eventType: log.event_type,
        payload: payloadObj,
        createdAt: log.created_at,
      });
    } catch {
      expectedHash = "";
    }

    return {
      id: log.id,
      ticketId: log.ticket_id,
      ticketCode: ticketCodeMap.get(log.ticket_id) ?? "",
      sequence: log.sequence_number,
      timestamp: log.created_at,
      actorLabel: !log.actor_id
        ? "Sistem / Pelapor Publik"
        : canViewPrivate
          ? (profileMap.get(log.actor_id) ?? "Petugas Instansi")
          : "Petugas Instansi",
      eventType: log.event_type,
      publicSummary:
        matchedEvent?.public_note ||
        publicNoteFromPayload ||
        getEventTypeLabel(log.event_type),
      internalNote: canViewPrivate
        ? (matchedEvent?.internal_note ?? undefined)
        : undefined,
      prevHash: log.prev_hash,
      currentHash: log.current_hash,
      expectedHash,
      payload: normalizeAuditPayload(
        canViewPrivate ? payloadObj : pickPublicAuditPayload(payloadObj),
      ),
    };
  });
}
