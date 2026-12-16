import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured } from "@/lib/supabase/env";
import { GENESIS_HASH, computeAuditHash } from "@/lib/server/audit";
import { isSameOriginRequest } from "@/lib/server/origin";
import { buildScopedIdempotencyKey } from "@/lib/server/rate-limit";
import { checkDistributedRateLimit } from "@/lib/server/rate-limit-distributed";
import { verifyRecaptchaToken } from "@/lib/server/recaptcha";
import {
  isPdfSafeFromCompressedStreams,
  readFormDataWithByteLimit,
  stripImageMetadata,
} from "@/lib/server/media-sanitize";
import { getRuntimeSettings } from "@/lib/server/settings";
import {
  classifyReport,
  computeSlaDeadline,
  generateTrackingCode,
} from "@/lib/server/triage";
import {
  MAX_EVIDENCE_FILE_SIZE_BYTES,
  MAX_EVIDENCE_FILES,
  MAX_EVIDENCE_TOTAL_BYTES,
  buildSafeStoredFileName,
  composeLocationText,
  detectEvidenceMimeFromBytes,
  reportFormSchema,
  validateEvidenceFile,
} from "@/lib/validations/report";
import type { Agency, TriageRule } from "@/types/database";

const IDEMPOTENCY_KEY_RE = /^[A-Za-z0-9_-]{16,128}$/;

function parseIdempotencyKeyHeader(
  request: Request,
): { ok: true; key: string | null } | { ok: false } {
  const raw = request.headers.get("Idempotency-Key")?.trim() ?? "";
  if (!raw) return { ok: true, key: null };
  if (!IDEMPOTENCY_KEY_RE.test(raw)) return { ok: false };
  return { ok: true, key: raw };
}

async function findExistingReportByIdempotencyKey(
  admin: ReturnType<typeof createAdminClient>,
  idempotencyKey: string,
) {
  const { data: existing, error: existingErr } = await admin
    .from("tickets")
    .select(
      "id, tracking_code, category, priority, agency_id, sla_duration_minutes, sla_deadline, matched_keywords, triage_reason",
    )
    .eq("idempotency_key", idempotencyKey)
    .maybeSingle();

  if (existingErr || !existing) return null;

  const [{ data: agency }, { count: evidenceCount }] = await Promise.all([
    admin
      .from("agencies")
      .select("name")
      .eq("id", existing.agency_id)
      .maybeSingle(),
    admin
      .from("ticket_evidence")
      .select("id", { count: "exact", head: true })
      .eq("ticket_id", existing.id),
  ]);

  return {
    trackingCode: existing.tracking_code,
    category: existing.category,
    priority: existing.priority,
    agencyName: agency?.name ?? "",
    slaDurationMinutes: existing.sla_duration_minutes,
    slaDeadline: existing.sla_deadline,
    matchedKeywords: existing.matched_keywords ?? [],
    triageReason: existing.triage_reason ?? null,
    evidenceCount: evidenceCount ?? 0,
  };
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json(
      { error: "Permintaan lintas situs tidak diizinkan." },
      { status: 403 },
    );
  }

  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json(
      { error: "Layanan pelaporan sedang tidak tersedia." },
      { status: 503 },
    );
  }

  const admin = createAdminClient();
  const settings = await getRuntimeSettings(admin);
  const rate = await checkDistributedRateLimit(
    "report",
    request,
    settings.rateLimitPerMin,
  );
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error:
          "Terlalu banyak pengiriman laporan dalam waktu singkat. Coba lagi sebentar lagi.",
      },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      },
    );
  }

  const idempotencyHeader = parseIdempotencyKeyHeader(request);
  if (!idempotencyHeader.ok) {
    return NextResponse.json(
      { error: "Header Idempotency-Key tidak valid." },
      { status: 400 },
    );
  }
  const idempotencyKey = idempotencyHeader.key
    ? buildScopedIdempotencyKey(idempotencyHeader.key, request.headers)
    : null;

  const bodyResult = await readFormDataWithByteLimit(request, 5 * 1024 * 1024);
  if (!bodyResult.ok) {
    return NextResponse.json(
      { error: bodyResult.error },
      { status: bodyResult.status },
    );
  }
  const formData = bodyResult.formData;

  const getField = (key: string): string => {
    const val = formData.get(key);
    return typeof val === "string" ? val : "";
  };

  const captcha = await verifyRecaptchaToken(getField("captchaToken"));
  if (!captcha.ok) {
    return NextResponse.json({ error: captcha.error }, { status: 400 });
  }

  const parsed = reportFormSchema.safeParse({
    title: getField("title"),
    description: getField("description"),
    category: getField("category"),
    location: getField("location"),
    kelurahan: getField("kelurahan"),
    rtRw: getField("rtRw"),
    isAnonymous: getField("isAnonymous") === "true",
    reporterName: getField("reporterName"),
    reporterContact: getField("reporterContact"),
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "");
      if (key && !fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    return NextResponse.json(
      { error: "Data laporan belum lengkap atau tidak valid.", fieldErrors },
      { status: 400 },
    );
  }

  const rawFiles = formData
    .getAll("files")
    .filter(
      (item): item is File =>
        item instanceof File && !(item.size === 0 && item.name === ""),
    );

  if (rawFiles.length > MAX_EVIDENCE_FILES) {
    return NextResponse.json(
      { error: `Maksimal ${MAX_EVIDENCE_FILES} file bukti yang diperbolehkan.` },
      { status: 400 },
    );
  }

  let totalBytes = 0;
  const preparedFiles: Array<{
    buffer: Buffer;
    safeName: string;
    mime: string;
    size: number;
  }> = [];

  for (const file of rawFiles) {
    if (file.type) {
      const fileErr = validateEvidenceFile({
        name: file.name,
        type: file.type,
        size: file.size,
      });
      if (fileErr) {
        return NextResponse.json({ error: fileErr }, { status: 400 });
      }
    } else if (file.size <= 0) {
      return NextResponse.json(
        { error: `File "${file.name}" kosong.` },
        { status: 400 },
      );
    } else if (file.size > MAX_EVIDENCE_FILE_SIZE_BYTES) {
      return NextResponse.json(
        { error: `Ukuran file "${file.name}" melebihi batas 4 MB.` },
        { status: 400 },
      );
    }

    totalBytes += file.size;
    if (totalBytes > MAX_EVIDENCE_TOTAL_BYTES) {
      return NextResponse.json(
        { error: "Total ukuran seluruh lampiran maksimal 4 MB." },
        { status: 400 },
      );
    }

    const rawBuffer = Buffer.from(await file.arrayBuffer());
    const detected = detectEvidenceMimeFromBytes(rawBuffer);
    if (
      !detected ||
      (file.type && file.type !== detected.mime) ||
      (detected.mime === "application/pdf" &&
        !isPdfSafeFromCompressedStreams(rawBuffer))
    ) {
      return NextResponse.json(
        {
          error: `Isi file "${file.name}" tidak cocok dengan format JPG, PNG, WebP, atau PDF yang aman.`,
        },
        { status: 400 },
      );
    }

    const sanitizedBuffer = stripImageMetadata(rawBuffer, detected.mime);
    if (!sanitizedBuffer) {
      return NextResponse.json(
        {
          error: `File gambar "${file.name}" rusak atau tidak valid dan tidak dapat diproses.`,
        },
        { status: 400 },
      );
    }
    preparedFiles.push({
      buffer: sanitizedBuffer,
      safeName: buildSafeStoredFileName(file.name, detected.ext),
      mime: detected.mime,
      size: sanitizedBuffer.byteLength,
    });
  }

  if (idempotencyKey) {
    const existingReport = await findExistingReportByIdempotencyKey(
      admin,
      idempotencyKey,
    );
    if (existingReport) {
      return NextResponse.json(existingReport, {
        status: 200,
        headers: { "Idempotent-Replayed": "true" },
      });
    }
  }

  const [{ data: agencies, error: agErr }, { data: rules, error: ruleErr }] =
    await Promise.all([
      admin
        .from("agencies")
        .select("*")
        .eq("is_active", true)
        .order("code", { ascending: true }),
      admin
        .from("triage_rules")
        .select("*")
        .eq("is_active", true)
        .order("urgency_score", { ascending: false })
        .order("keyword", { ascending: true }),
    ]);

  if (agErr || ruleErr || !agencies || agencies.length === 0) {
    return NextResponse.json(
      { error: "Konfigurasi instansi atau aturan triage belum tersedia." },
      { status: 500 },
    );
  }

  const data = parsed.data;
  const triage = classifyReport({
    title: data.title,
    description: data.description,
    category: data.category,
    rules: (rules ?? []) as TriageRule[],
    agencies: agencies as Agency[],
  });

  const ticketId = randomUUID();
  const now = new Date();
  const nowIso = now.toISOString();
  const deadline = computeSlaDeadline(now, triage.slaMinutes, settings.slaMode);
  const deadlineIso = deadline.toISOString();
  const locationText = composeLocationText(
    data.location,
    data.kelurahan,
    data.rtRw,
  );

  const uploadedPaths: string[] = [];
  const evidenceMeta: Array<{
    storage_path: string;
    file_name: string;
    mime_type: string;
    file_size: number;
  }> = [];

  try {
    for (const file of preparedFiles) {
      const storagePath = `${ticketId}/${randomUUID()}-${file.safeName}`;

      const { error: uploadErr } = await admin.storage
        .from("ticket-evidence")
        .upload(storagePath, file.buffer, {
          contentType: file.mime,
          upsert: false,
        });
      if (uploadErr) throw uploadErr;

      uploadedPaths.push(storagePath);
      evidenceMeta.push({
        storage_path: storagePath,
        file_name: file.safeName,
        mime_type: file.mime,
        file_size: file.size,
      });
    }

    let finalTrackingCode: string | null = null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const candidateCode = generateTrackingCode(now);
      const auditPayload = {
        trackingCode: candidateCode,
        category: triage.category,
        priority: triage.priority,
        agencyId: triage.agencyId,
        isAnonymous: data.isAnonymous,
        evidenceCount: evidenceMeta.length,
      };

      const currentHash = computeAuditHash({
        ticketId,
        actorId: null,
        prevHash: GENESIS_HASH,
        sequenceNumber: 1,
        eventType: "TICKET_CREATED",
        payload: auditPayload,
        createdAt: nowIso,
      });

      const { data: rpcRows, error: rpcErr } = await admin.rpc(
        "create_report_atomic",
        {
          p_ticket_id: ticketId,
          p_tracking_code: candidateCode,
          p_title: data.title,
          p_description: data.description,
          p_category: triage.category,
          p_location_text: locationText,
          p_priority: triage.priority,
          p_urgency_score: triage.urgencyScore,
          p_triage_reason: triage.reason,
          p_matched_keywords: triage.matchedKeywords,
          p_agency_id: triage.agencyId,
          p_is_anonymous: data.isAnonymous,
          p_sla_duration_minutes: triage.slaMinutes,
          p_sla_deadline: deadlineIso,
          p_reporter_name: data.isAnonymous ? "" : data.reporterName,
          p_reporter_contact: data.isAnonymous ? "" : data.reporterContact,
          p_evidence: evidenceMeta,
          p_event_public_note: `Laporan diterima dan diklasifikasikan ke ${triage.category} (${triage.agencyName}).`,
          p_audit_payload: auditPayload,
          p_prev_hash: GENESIS_HASH,
          p_current_hash: currentHash,
          p_created_at: nowIso,
          p_idempotency_key: idempotencyKey,
        },
      );

      if (!rpcErr && Array.isArray(rpcRows) && rpcRows[0]?.tracking_code) {
        finalTrackingCode = rpcRows[0].tracking_code as string;
        break;
      }
      if (rpcErr?.code === "23505" && idempotencyKey) {
        const existingReport = await findExistingReportByIdempotencyKey(
          admin,
          idempotencyKey,
        );
        if (existingReport) {
          if (uploadedPaths.length > 0) {
            await admin.storage
              .from("ticket-evidence")
              .remove(uploadedPaths)
              .catch(() => null);
          }
          return NextResponse.json(existingReport, {
            status: 200,
            headers: { "Idempotent-Replayed": "true" },
          });
        }
      }
      if (rpcErr?.code !== "23505") {
        throw rpcErr ?? new Error("Gagal menyimpan laporan.");
      }
    }

    if (!finalTrackingCode) {
      throw new Error("Gagal membuat kode tracking unik.");
    }

    return NextResponse.json(
      {
        trackingCode: finalTrackingCode,
        category: triage.category,
        priority: triage.priority,
        agencyName: triage.agencyName,
        slaDurationMinutes: triage.slaMinutes,
        slaDeadline: deadlineIso,
        matchedKeywords: triage.matchedKeywords,
        triageReason: triage.reason,
        evidenceCount: evidenceMeta.length,
      },
      { status: 201 },
    );
  } catch (err) {
    const errorInfo =
      err instanceof Error
        ? { message: err.message }
        : typeof err === "object" && err !== null && "message" in err
          ? {
              message: String((err as { message: unknown }).message),
              code:
                "code" in err
                  ? String((err as { code: unknown }).code)
                  : undefined,
            }
          : { message: "unknown" };
    console.error("[api/reports] submit failed", errorInfo);
    if (uploadedPaths.length > 0) {
      try {
        const { error: removeErr } = await admin.storage
          .from("ticket-evidence")
          .remove(uploadedPaths);
        if (removeErr) {
          console.error("[api/reports] storage cleanup failed", {
            message: removeErr.message,
          });
        }
      } catch {
        console.error("[api/reports] storage cleanup threw");
      }
    }
    return NextResponse.json(
      { error: "Gagal memproses pengiriman laporan. Silakan coba lagi." },
      { status: 500 },
    );
  }
}
