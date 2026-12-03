import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured } from "@/lib/supabase/env";
import { GENESIS_HASH, computeAuditHash } from "@/lib/server/audit";
import { checkRateLimit, getClientFingerprint } from "@/lib/server/rate-limit";
import {
  classifyReport,
  computeSlaDeadline,
  generateTrackingCode,
} from "@/lib/server/triage";
import {
  MAX_EVIDENCE_FILES,
  composeLocationText,
  reportFormSchema,
  sanitizeFileName,
  validateEvidenceFile,
} from "@/lib/validations/report";
import type { Agency, TriageRule } from "@/types/database";

export async function POST(request: Request) {
  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json(
      { error: "Database Supabase belum dikonfigurasi (.env.local)." },
      { status: 503 },
    );
  }

  const admin = createAdminClient();
  const fingerprint = getClientFingerprint(request);

  // Load runtime settings with safe defaults
  const { data: settingsRows } = await admin
    .from("system_settings")
    .select("key, value")
    .in("key", ["sla_mode", "public_rate_limit_per_min"]);

  let slaMode: "CALENDAR" | "BUSINESS" = "CALENDAR";
  let rateLimitPerMin = 5;

  for (const row of settingsRows ?? []) {
    if (row.key === "sla_mode" && row.value === "BUSINESS") {
      slaMode = "BUSINESS";
    }
    if (
      row.key === "public_rate_limit_per_min" &&
      typeof row.value === "number" &&
      row.value > 0
    ) {
      rateLimitPerMin = row.value;
    }
  }

  const rate = checkRateLimit(`report:${fingerprint}`, rateLimitPerMin);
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

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Format payload laporan tidak valid." },
      { status: 400 },
    );
  }

  const parsed = reportFormSchema.safeParse({
    title: String(formData.get("title") ?? ""),
    description: String(formData.get("description") ?? ""),
    category: String(formData.get("category") ?? ""),
    location: String(formData.get("location") ?? ""),
    kelurahan: String(formData.get("kelurahan") ?? ""),
    rtRw: String(formData.get("rtRw") ?? ""),
    isAnonymous: formData.get("isAnonymous") === "true",
    reporterName: String(formData.get("reporterName") ?? ""),
    reporterContact: String(formData.get("reporterContact") ?? ""),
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
    .filter((item): item is File => item instanceof File && item.size > 0);

  if (rawFiles.length > MAX_EVIDENCE_FILES) {
    return NextResponse.json(
      { error: `Maksimal ${MAX_EVIDENCE_FILES} file bukti yang diperbolehkan.` },
      { status: 400 },
    );
  }

  for (const file of rawFiles) {
    const fileErr = validateEvidenceFile({
      name: file.name,
      type: file.type,
      size: file.size,
    });
    if (fileErr) {
      return NextResponse.json({ error: fileErr }, { status: 400 });
    }
  }

  const [{ data: agencies, error: agErr }, { data: rules, error: ruleErr }] =
    await Promise.all([
      admin.from("agencies").select("*").eq("is_active", true),
      admin.from("triage_rules").select("*").eq("is_active", true),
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

  const now = new Date();
  const nowIso = now.toISOString();
  const deadline = computeSlaDeadline(now, triage.slaMinutes, slaMode);
  const deadlineIso = deadline.toISOString();
  const locationText = composeLocationText(
    data.location,
    data.kelurahan,
    data.rtRw,
  );

  let createdTicket: { id: string; tracking_code: string } | null = null;
  const uploadedPaths: string[] = [];

  try {
    // Retry on rare tracking_code collision
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const candidateCode = generateTrackingCode(now);
      const { data: inserted, error: insertErr } = await admin
        .from("tickets")
        .insert({
          tracking_code: candidateCode,
          title: data.title,
          description: data.description,
          category: triage.category,
          location_text: locationText,
          priority: triage.priority,
          status: "NEW",
          urgency_score: triage.urgencyScore,
          triage_reason: triage.reason,
          matched_keywords: triage.matchedKeywords,
          agency_id: triage.agencyId,
          is_anonymous: data.isAnonymous,
          sla_duration_minutes: triage.slaMinutes,
          sla_deadline: deadlineIso,
          created_at: nowIso,
          updated_at: nowIso,
        })
        .select("id, tracking_code")
        .single();

      if (!insertErr && inserted) {
        createdTicket = inserted;
        break;
      }
      if (insertErr?.code !== "23505") {
        throw insertErr ?? new Error("Gagal menyimpan laporan.");
      }
    }

    if (!createdTicket) {
      throw new Error("Gagal membuat kode tracking unik.");
    }

    if (!data.isAnonymous && (data.reporterName || data.reporterContact)) {
      const { error: repErr } = await admin.from("ticket_reporters").insert({
        ticket_id: createdTicket.id,
        reporter_name: data.reporterName || null,
        reporter_contact: data.reporterContact || null,
      });
      if (repErr) throw repErr;
    }

    for (const file of rawFiles) {
      const safeName = sanitizeFileName(file.name);
      const storagePath = `${createdTicket.id}/${randomUUID()}-${safeName}`;
      const buffer = Buffer.from(await file.arrayBuffer());

      const { error: uploadErr } = await admin.storage
        .from("ticket-evidence")
        .upload(storagePath, buffer, {
          contentType: file.type,
          upsert: false,
        });
      if (uploadErr) throw uploadErr;

      uploadedPaths.push(storagePath);

      const { error: evErr } = await admin.from("ticket_evidence").insert({
        ticket_id: createdTicket.id,
        kind: "REPORT",
        is_public: false,
        storage_path: storagePath,
        file_name: safeName,
        mime_type: file.type,
        file_size: file.size,
      });
      if (evErr) throw evErr;
    }

    const { error: eventErr } = await admin.from("ticket_events").insert({
      ticket_id: createdTicket.id,
      actor_id: null,
      event_type: "TICKET_CREATED",
      new_value: {
        status: "NEW",
        priority: triage.priority,
        agency_id: triage.agencyId,
      },
      public_note: `Laporan diterima dan diklasifikasikan ke ${triage.category} (${triage.agencyName}).`,
      internal_note: null,
      created_at: nowIso,
    });
    if (eventErr) throw eventErr;

    const auditPayload = {
      trackingCode: createdTicket.tracking_code,
      category: triage.category,
      priority: triage.priority,
      agencyId: triage.agencyId,
      isAnonymous: data.isAnonymous,
      evidenceCount: rawFiles.length,
    };

    const currentHash = computeAuditHash({
      prevHash: GENESIS_HASH,
      sequenceNumber: 1,
      eventType: "TICKET_CREATED",
      payload: auditPayload,
      createdAt: nowIso,
    });

    const { error: auditErr } = await admin.from("audit_logs").insert({
      ticket_id: createdTicket.id,
      sequence_number: 1,
      event_type: "TICKET_CREATED",
      payload: auditPayload,
      actor_id: null,
      prev_hash: GENESIS_HASH,
      current_hash: currentHash,
      created_at: nowIso,
    });
    if (auditErr) throw auditErr;

    return NextResponse.json(
      {
        trackingCode: createdTicket.tracking_code,
        category: triage.category,
        priority: triage.priority,
        agencyName: triage.agencyName,
        slaDurationMinutes: triage.slaMinutes,
        slaDeadline: deadlineIso,
        matchedKeywords: triage.matchedKeywords,
        triageReason: triage.reason,
        evidenceCount: rawFiles.length,
      },
      { status: 201 },
    );
  } catch {
    if (uploadedPaths.length > 0) {
      await admin.storage.from("ticket-evidence").remove(uploadedPaths);
    }
    if (createdTicket) {
      await admin.from("tickets").delete().eq("id", createdTicket.id);
    }
    return NextResponse.json(
      { error: "Gagal memproses pengiriman laporan. Silakan coba lagi." },
      { status: 500 },
    );
  }
}
