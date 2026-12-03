import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured } from "@/lib/supabase/env";
import { scoreSimilarTickets } from "@/lib/server/triage";
import {
  mapPublicTicketEvents,
  sanitizeTrackingCodeParam,
  type PublicTicketDetail,
  type PublicTicketEvidence,
  type RawPublicEventRow,
} from "@/lib/public-tracking";
import type {
  EvidenceKind,
  Ticket,
  TicketPriority,
  TicketStatus,
} from "@/types/database";

export type PublicTrackingLookupResult =
  | { status: "invalid_code"; code: string }
  | { status: "unconfigured"; code: string }
  | { status: "not_found"; code: string }
  | { status: "error"; code: string }
  | { status: "found"; detail: PublicTicketDetail; fetchedAtMs: number };

interface PublicTicketRow {
  id: string;
  tracking_code: string;
  title: string;
  description: string;
  category: string;
  location_text: string;
  priority: TicketPriority;
  status: TicketStatus;
  triage_reason: string | null;
  matched_keywords: string[] | null;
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

interface PublicEvidenceRow {
  id: string;
  kind: EvidenceKind;
  storage_path: string;
  file_name: string;
  mime_type: string;
  file_size: number;
  uploaded_at: string;
}

interface AuditLatestRow {
  sequence_number: number;
  current_hash: string;
}

type SimilarCandidateRow = Pick<
  Ticket,
  | "id"
  | "tracking_code"
  | "title"
  | "description"
  | "category"
  | "location_text"
  | "status"
  | "priority"
  | "support_count"
  | "created_at"
>;

export async function getPublicTicketByCode(
  rawCode: string,
): Promise<PublicTrackingLookupResult> {
  const { code, valid } = sanitizeTrackingCodeParam(rawCode);
  if (!valid) {
    return { status: "invalid_code", code };
  }

  if (!isSupabaseAdminConfigured()) {
    return { status: "unconfigured", code };
  }

  const admin = createAdminClient();
  const { data: ticketRow, error: ticketError } = await admin
    .from("tickets")
    .select(
      "id, tracking_code, title, description, category, location_text, priority, status, triage_reason, matched_keywords, sla_duration_minutes, sla_deadline, is_escalated, escalated_at, escalation_reason, transfer_count, support_count, completed_at, created_at, updated_at, agencies(name, code)",
    )
    .eq("tracking_code", code)
    .maybeSingle<PublicTicketRow>();

  if (ticketError) {
    return { status: "error", code };
  }

  if (!ticketRow) {
    return { status: "not_found", code };
  }

  const [
    eventsRes,
    publicEvidenceRes,
    privateEvidenceCountRes,
    auditCountRes,
    auditLatestRes,
    candidatesRes,
  ] = await Promise.all([
    admin
      .from("ticket_events")
      .select("id, event_type, public_note, created_at, profiles(role)")
      .eq("ticket_id", ticketRow.id)
      .order("created_at", { ascending: true })
      .order("id", { ascending: true })
      .returns<RawPublicEventRow[]>(),
    admin
      .from("ticket_evidence")
      .select("id, kind, storage_path, file_name, mime_type, file_size, uploaded_at")
      .eq("ticket_id", ticketRow.id)
      .eq("is_public", true)
      .order("uploaded_at", { ascending: true })
      .returns<PublicEvidenceRow[]>(),
    admin
      .from("ticket_evidence")
      .select("id", { count: "exact", head: true })
      .eq("ticket_id", ticketRow.id)
      .eq("is_public", false),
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
      .maybeSingle<AuditLatestRow>(),
    admin
      .from("tickets")
      .select(
        "id, tracking_code, title, description, category, location_text, status, priority, support_count, created_at",
      )
      .in("status", ["NEW", "ACCEPTED", "IN_PROGRESS"])
      .neq("id", ticketRow.id)
      .order("created_at", { ascending: false })
      .limit(100)
      .returns<SimilarCandidateRow[]>(),
  ]);

  if (
    eventsRes.error ||
    publicEvidenceRes.error ||
    privateEvidenceCountRes.error ||
    auditCountRes.error ||
    auditLatestRes.error
  ) {
    return { status: "error", code };
  }

  const publicEvidenceRows = publicEvidenceRes.data ?? [];
  const evidence: PublicTicketEvidence[] = await Promise.all(
    publicEvidenceRows.map(async (ev) => {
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
        fileName: ev.file_name,
        mimeType: ev.mime_type,
        fileSize: ev.file_size,
        uploadedAt: ev.uploaded_at,
        signedUrl,
      };
    }),
  );

  const agency = Array.isArray(ticketRow.agencies)
    ? ticketRow.agencies[0] ?? null
    : ticketRow.agencies;

  const events = mapPublicTicketEvents(eventsRes.data ?? []);

  const similarScored = scoreSimilarTickets(
    {
      title: ticketRow.title,
      description: ticketRow.description,
      category: ticketRow.category,
      location: ticketRow.location_text,
    },
    candidatesRes.data ?? [],
  );

  const similarTickets = similarScored.map((item) => ({
    trackingCode: item.trackingCode,
    title: item.title,
    category: item.category,
    locationText: item.locationText,
    status: item.status,
    priority: item.priority,
    supportCount: item.supportCount,
    createdAt: item.createdAt,
  }));

  const latestHash = auditLatestRes.data?.current_hash ?? null;

  return {
    status: "found",
    fetchedAtMs: Date.now(),
    detail: {
      ticket: {
        trackingCode: ticketRow.tracking_code,
        title: ticketRow.title,
        description: ticketRow.description,
        category: ticketRow.category,
        locationText: ticketRow.location_text,
        priority: ticketRow.priority,
        status: ticketRow.status,
        triageReason: ticketRow.triage_reason,
        matchedKeywords: ticketRow.matched_keywords ?? [],
        agencyName: agency?.name ?? "-",
        agencyCode: agency?.code ?? "-",
        slaDurationMinutes: ticketRow.sla_duration_minutes,
        slaDeadline: ticketRow.sla_deadline,
        isEscalated: ticketRow.is_escalated,
        escalatedAt: ticketRow.escalated_at,
        escalationReason: ticketRow.escalation_reason,
        transferCount: ticketRow.transfer_count,
        supportCount: ticketRow.support_count,
        completedAt: ticketRow.completed_at,
        createdAt: ticketRow.created_at,
        updatedAt: ticketRow.updated_at,
      },
      events,
      evidence,
      privateEvidenceCount: privateEvidenceCountRes.count ?? 0,
      audit: {
        totalEvents: auditCountRes.count ?? 0,
        latestSequence: auditLatestRes.data?.sequence_number ?? 0,
        latestHashPrefix: latestHash ? latestHash.slice(0, 12) : null,
      },
      similarTickets,
    },
  };
}
