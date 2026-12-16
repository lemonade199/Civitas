import { randomUUID } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured } from "@/lib/supabase/env";
import { GENESIS_HASH, computeAuditHash } from "@/lib/server/audit";
import { checkDistributedRateLimit } from "@/lib/server/rate-limit-distributed";
import { verifyRecaptchaToken } from "@/lib/server/recaptcha";
import { getRuntimeSettings } from "@/lib/server/settings";
import {
  classifyReport,
  computeSlaDeadline,
  generateTrackingCode,
} from "@/lib/server/triage";
import {
  feError,
  feJson,
  feOptions,
  getBearerStaff,
  hydrateFeAuditEvents,
  hydrateFeTickets,
  sanitizeFeAttachment,
} from "@/lib/server/fe-adapter";
import { composeLocationText, reportFormSchema } from "@/lib/validations/report";
import type { Agency, AuditLog, Ticket, TriageRule } from "@/types/database";

export function OPTIONS(request: Request) {
  return feOptions(request);
}

export async function GET(request: Request) {
  if (!isSupabaseAdminConfigured()) {
    return feError("Backend belum dikonfigurasi.", 503, "UNCONFIGURED", request);
  }

  const rate = await checkDistributedRateLimit("fe-tickets-list", request, 30);
  if (!rate.allowed) {
    return feError(
      "Terlalu banyak permintaan daftar tiket. Coba lagi sebentar.",
      429,
      "RATE_LIMITED",
      request,
    );
  }

  const staff = await getBearerStaff(request);
  const admin = createAdminClient();

  let query = admin
    .from("tickets")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(500);

  if (staff && staff.role !== "ADMIN") {
    if (!staff.agencyId) {
      return feJson([], 200, request);
    }
    query = query.eq("agency_id", staff.agencyId);
  }

  const { data, error } = await query;
  if (error) {
    return feError("Gagal memuat daftar tiket.", 500, "DB_ERROR", request);
  }

  const tickets = await hydrateFeTickets((data ?? []) as Ticket[], staff);
  return feJson(tickets, 200, request);
}

export async function POST(request: Request) {
  if (!isSupabaseAdminConfigured()) {
    return feError("Backend belum dikonfigurasi.", 503, "UNCONFIGURED", request);
  }

  let body: {
    title?: string;
    description?: string;
    category?: string;
    location?: string;
    kelurahan?: string;
    rtRw?: string;
    reporterName?: string;
    reporterContact?: string;
    isAnonymous?: boolean;
    captchaToken?: string;
    files?: Array<{ name: string; sizeKb: number; type: string; previewUrl?: string }>;
  };
  try {
    body = await request.json();
  } catch {
    return feError("Body JSON tidak valid.", 400, "INVALID_JSON", request);
  }

  const parsed = reportFormSchema.safeParse({
    title: body.title ?? "",
    description: body.description ?? "",
    category: body.category ?? "",
    location: body.location ?? "",
    kelurahan: body.kelurahan ?? "",
    rtRw: body.rtRw ?? "",
    isAnonymous: Boolean(body.isAnonymous),
    reporterName: body.reporterName ?? "",
    reporterContact: body.reporterContact ?? "",
  });

  if (!parsed.success) {
    return feError(
      parsed.error.issues[0]?.message ?? "Data laporan tidak valid.",
      400,
      "VALIDATION_ERROR",
      request,
    );
  }

  const admin = createAdminClient();
  const [agenciesRes, rulesRes, settings] = await Promise.all([
    admin.from("agencies").select("*").eq("is_active", true),
    admin.from("triage_rules").select("*").eq("is_active", true),
    getRuntimeSettings(),
  ]);

  const agencies = (agenciesRes.data ?? []) as Agency[];
  const rules = (rulesRes.data ?? []) as TriageRule[];

  const rate = await checkDistributedRateLimit(
    "fe-report",
    request,
    settings.rateLimitPerMin,
  );
  if (!rate.allowed) {
    return feError(
      "Terlalu banyak pengiriman laporan. Coba lagi sebentar.",
      429,
      "RATE_LIMITED",
      request,
    );
  }

  const captcha = await verifyRecaptchaToken(body.captchaToken);
  if (!captcha.ok) {
    return feError(captcha.error, 400, "CAPTCHA_FAILED", request);
  }

  const ticketId = randomUUID();
  const rawFiles = Array.isArray(body.files) ? body.files.slice(0, 5) : [];
  const sanitizedFiles = [];
  for (const f of rawFiles) {
    const res = sanitizeFeAttachment(f, ticketId);
    if (!res.ok) {
      return feError(res.error, 400, "VALIDATION_ERROR", request);
    }
    sanitizedFiles.push(res);
  }

  if (agencies.length === 0) {
    return feError("Belum ada instansi aktif yang tersedia.", 503, "NO_ACTIVE_AGENCY", request);
  }

  const locationText = composeLocationText(
    parsed.data.location,
    parsed.data.kelurahan,
    parsed.data.rtRw,
  );
  const triage = classifyReport({
    title: parsed.data.title,
    description: parsed.data.description,
    category: parsed.data.category,
    agencies,
    rules,
  });

  const now = new Date();
  const nowIso = now.toISOString();
  const slaDeadline = computeSlaDeadline(
    now,
    triage.slaMinutes,
    settings.slaMode,
  ).toISOString();
  const trackingCode = generateTrackingCode();

  const { data: insertedTicket, error: insertErr } = await admin
    .from("tickets")
    .insert({
      id: ticketId,
      tracking_code: trackingCode,
      title: parsed.data.title,
      description: parsed.data.description,
      category: triage.category,
      location_text: locationText,
      priority: triage.priority,
      status: "NEW",
      urgency_score: triage.urgencyScore,
      triage_reason: triage.reason,
      matched_keywords: triage.matchedKeywords,
      agency_id: triage.agencyId,
      is_anonymous: parsed.data.isAnonymous,
      sla_duration_minutes: triage.slaMinutes,
      sla_deadline: slaDeadline,
      is_escalated: false,
      transfer_count: 0,
      support_count: 1,
      created_at: nowIso,
      updated_at: nowIso,
    })
    .select("*")
    .single<Ticket>();

  if (insertErr || !insertedTicket) {
    return feError("Gagal menyimpan laporan baru.", 500, "DB_ERROR", request);
  }

  if (!parsed.data.isAnonymous && (parsed.data.reporterName || parsed.data.reporterContact)) {
    await admin.from("ticket_reporters").insert({
      ticket_id: ticketId,
      reporter_name: parsed.data.reporterName || null,
      reporter_contact: parsed.data.reporterContact || null,
    });
  }

  if (sanitizedFiles.length > 0) {
    await admin.from("ticket_evidence").insert(
      sanitizedFiles.map((f) => ({
        ticket_id: ticketId,
        kind: "REPORT",
        is_public: true,
        storage_path: f.storagePath,
        file_name: f.fileName,
        mime_type: f.mimeType,
        file_size: f.fileSize,
        uploaded_at: nowIso,
      })),
    );
  }

  const publicSummary = `Laporan dibuat & diklasifikasikan ke ${triage.agencyName} (${triage.priority}).`;
  const auditPayload = {
    tracking_code: trackingCode,
    category: triage.category,
    priority: triage.priority,
    agency_id: triage.agencyId,
    sla_minutes: triage.slaMinutes,
  };
  const currentHash = computeAuditHash({
    ticketId,
    actorId: null,
    prevHash: GENESIS_HASH,
    sequenceNumber: 1,
    eventType: "CREATED",
    payload: auditPayload,
    createdAt: nowIso,
  });

  const [, auditRes] = await Promise.all([
    admin.from("ticket_events").insert({
      ticket_id: ticketId,
      actor_id: null,
      event_type: "CREATED",
      new_value: { status: "NEW", agency_id: triage.agencyId },
      public_note: publicSummary,
      created_at: nowIso,
    }),
    admin
      .from("audit_logs")
      .insert({
        ticket_id: ticketId,
        sequence_number: 1,
        event_type: "CREATED",
        payload: auditPayload,
        actor_id: null,
        prev_hash: GENESIS_HASH,
        current_hash: currentHash,
        created_at: nowIso,
      })
      .select("*")
      .single<AuditLog>(),
  ]);

  const staff = await getBearerStaff(request);
  const [hydratedTicket] = await hydrateFeTickets([insertedTicket], staff);
  const codeMap = new Map([[ticketId, trackingCode]]);
  const [auditEvent] = auditRes.data
    ? await hydrateFeAuditEvents([auditRes.data], codeMap, staff)
    : [];

  return feJson(
    {
      ticket: hydratedTicket,
      auditEvent,
    },
    201,
    request,
  );
}
