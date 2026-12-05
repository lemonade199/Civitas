import type {
  EvidenceKind,
  TicketPriority,
  TicketStatus,
  UserRole,
} from "../types/database";

const TRACKING_CODE_REGEX = /^CIV-\d{4}-[A-HJ-NP-Z2-9]{6}$/;

export interface PublicTicketEvent {
  id: string;
  eventType: string;
  eventLabel: string;
  publicNote: string | null;
  actorLabel: string;
  createdAt: string;
}

export interface PublicTicketEvidence {
  id: string;
  kind: EvidenceKind;
  fileName: string;
  mimeType: string;
  fileSize: number;
  uploadedAt: string;
  signedUrl: string | null;
}

export interface PublicSimilarTicketItem {
  trackingCode: string;
  title: string;
  category: string;
  locationText: string;
  status: TicketStatus;
  priority: TicketPriority;
  supportCount: number;
  createdAt: string;
}

export interface PublicTicketDetail {
  ticket: {
    trackingCode: string;
    title: string;
    description: string;
    category: string;
    locationText: string;
    priority: TicketPriority;
    status: TicketStatus;
    agencyName: string;
    slaDurationMinutes?: number;
    slaDeadline: string;
    isEscalated: boolean;
    transferCount: number;
    supportCount: number;
    completedAt: string | null;
    createdAt: string;
    updatedAt: string;
  };
  events: PublicTicketEvent[];
  evidence: PublicTicketEvidence[];
  privateEvidenceCount: number;
  audit: {
    totalEvents: number;
    latestSequence: number;
    latestHashPrefix: string | null;
  };
  similarTickets: PublicSimilarTicketItem[];
}

export interface RawPublicEventRow {
  id: string;
  event_type: string;
  public_note: string | null;
  new_value?: Record<string, unknown> | null;
  created_at: string;
  profiles: { role: UserRole } | { role: UserRole }[] | null;
}

export function maskLocationToKelurahan(locationText: string): string {
  const kelMatch = locationText.match(/Kel\.\s*[^,]+/i);
  return kelMatch ? kelMatch[0].trim() : locationText;
}

const EVENT_TYPE_LABELS: Record<string, string> = {
  TICKET_CREATED: "Laporan Dibuat",
  TICKET_RECEIVED: "Laporan Diterima",
  STATUS_CHANGED: "Status Diperbarui",
  NOTE_ADDED: "Catatan Publik Ditambahkan",
  TRANSFERRED: "Dialihkan ke Instansi Lain",
  CLASSIFICATION_CHANGED: "Klasifikasi Diperbarui",
  EVIDENCE_ADDED: "Bukti Ditambahkan",
  COMPLETED: "Laporan Selesai",
  REJECTED: "Laporan Ditolak",
  SLA_CHANGED: "Target SLA Diperbarui",
  ESCALATED: "Dieskalasi (Melewati SLA)",
  SLA_ESCALATED: "Dieskalasi (Melewati SLA)",
};

export function sanitizeTrackingCodeParam(raw: string): {
  code: string;
  valid: boolean;
} {
  let decoded = "";
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    return { code: raw.trim().toUpperCase(), valid: false };
  }
  const code = decoded.trim().toUpperCase();
  return { code, valid: TRACKING_CODE_REGEX.test(code) };
}

export function getEventTypeLabel(eventType: string): string {
  return EVENT_TYPE_LABELS[eventType] ?? eventType.replace(/_/g, " ");
}

export function resolvePublicActorLabel(
  eventType: string,
  role: UserRole | null,
): string {
  if (role === "ADMIN") return "Administrator";
  if (role === "OFFICER") return "Petugas Instansi";
  if (role === null && eventType === "TICKET_CREATED") return "Pelapor";
  return "Sistem";
}

export function mapPublicTicketEvents(
  rows: RawPublicEventRow[],
): PublicTicketEvent[] {
  const result: PublicTicketEvent[] = [];
  for (const row of rows) {
    const note = row.public_note?.trim() ? row.public_note.trim() : null;
    if (row.event_type === "NOTE_ADDED" && !note) {
      continue;
    }
    if (
      row.event_type === "EVIDENCE_ADDED" &&
      row.new_value?.is_public === false
    ) {
      continue;
    }

    const profile = Array.isArray(row.profiles)
      ? row.profiles[0] ?? null
      : row.profiles;
    const role = profile?.role ?? null;

    result.push({
      id: row.id,
      eventType: row.event_type,
      eventLabel: getEventTypeLabel(row.event_type),
      publicNote: note,
      actorLabel: resolvePublicActorLabel(row.event_type, role),
      createdAt: row.created_at,
    });
  }
  return result;
}

export function formatWibDateTime(iso: string): string | null {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return (
    new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(d) + " WIB"
  );
}
