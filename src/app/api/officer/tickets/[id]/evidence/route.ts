import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getCurrentStaff } from "@/lib/auth/session";
import { isSameOriginRequest } from "@/lib/server/origin";
import { checkDistributedRateLimitByKey } from "@/lib/server/rate-limit-distributed";
import {
  isPdfSafeFromCompressedStreams,
  readFormDataWithByteLimit,
  stripImageMetadata,
} from "@/lib/server/media-sanitize";
import {
  authorizeOfficerTicket,
  runWithAuditChainRetry,
} from "@/lib/server/officer";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured } from "@/lib/supabase/env";
import {
  MAX_EVIDENCE_FILE_SIZE_BYTES,
  buildSafeStoredFileName,
  detectEvidenceMimeFromBytes,
  validateEvidenceFile,
} from "@/lib/validations/report";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json(
      { error: "Permintaan lintas situs tidak diizinkan." },
      { status: 403 },
    );
  }
  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json(
      { error: "Layanan backend belum tersedia." },
      { status: 503 },
    );
  }

  const staff = await getCurrentStaff();
  if (!staff) {
    return NextResponse.json({ error: "Autentikasi diperlukan." }, { status: 401 });
  }
  if (!staff.isActive || (staff.role !== "ADMIN" && !staff.agencyId)) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const rate = await checkDistributedRateLimitByKey(
    `officer:evidence:${staff.id}`,
    10,
  );
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Terlalu banyak unggahan bukti. Coba sebentar lagi." },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      },
    );
  }

  const { id } = await context.params;
  const authz = await authorizeOfficerTicket(staff, id);
  if (!authz.ok) {
    return NextResponse.json({ error: authz.error }, { status: authz.status });
  }

  if (
    authz.ticket.status === "COMPLETED" ||
    authz.ticket.status === "REJECTED"
  ) {
    return NextResponse.json(
      { error: "Tiket berstatus final tidak dapat ditambahkan bukti." },
      { status: 409 },
    );
  }

  const bodyResult = await readFormDataWithByteLimit(request, 5 * 1024 * 1024);
  if (!bodyResult.ok) {
    return NextResponse.json(
      { error: bodyResult.error },
      { status: bodyResult.status },
    );
  }
  const formData = bodyResult.formData;

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "File bukti wajib dipilih." },
      { status: 400 },
    );
  }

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

  const buffer = stripImageMetadata(rawBuffer, detected.mime);
  if (!buffer) {
    return NextResponse.json(
      {
        error: `File gambar "${file.name}" rusak atau tidak valid dan tidak dapat diproses.`,
      },
      { status: 400 },
    );
  }

  const isPublicRaw = formData.get("isPublic");
  const isPublic = isPublicRaw === "true";
  const publicNoteRaw = formData.get("publicNote");
  const publicNote =
    typeof publicNoteRaw === "string"
      ? publicNoteRaw.replace(/\0/g, "").trim().slice(0, 500)
      : "";

  const safeName = buildSafeStoredFileName(file.name, detected.ext);
  const storagePath = `${authz.ticket.id}/${randomUUID()}-${safeName}`;
  const admin = createAdminClient();

  const { count: existingCount, error: countErr } = await admin
    .from("ticket_evidence")
    .select("id", { count: "exact", head: true })
    .eq("ticket_id", authz.ticket.id)
    .eq("kind", "COMPLETION");

  if (countErr) {
    return NextResponse.json(
      { error: "Gagal memeriksa batas lampiran bukti." },
      { status: 500 },
    );
  }
  if ((existingCount ?? 0) >= 10) {
    return NextResponse.json(
      { error: "Maksimal 10 bukti penyelesaian per tiket." },
      { status: 400 },
    );
  }

  const { error: uploadErr } = await admin.storage
    .from("ticket-evidence")
    .upload(storagePath, buffer, {
      contentType: detected.mime,
      upsert: false,
    });
  if (uploadErr) {
    return NextResponse.json(
      { error: "Gagal mengunggah file bukti ke penyimpanan." },
      { status: 500 },
    );
  }

  const auditPayload = {
    file_name: safeName,
    mime_type: detected.mime,
    file_size: buffer.byteLength,
    is_public: isPublic,
  };

  const { data: rows, error: rpcErr, conflict } = await runWithAuditChainRetry({
    ticketId: authz.ticket.id,
    actorId: staff.id,
    eventType: "EVIDENCE_ADDED",
    payload: auditPayload,
    execute: async ({ expectedSeq, prevHash, currentHash, nowIso }) => {
      const res = await admin.rpc("officer_add_evidence_atomic", {
        p_ticket_id: authz.ticket.id,
        p_actor_id: staff.id,
        p_expected_agency_id: staff.role !== "ADMIN" ? staff.agencyId : null,
        p_storage_path: storagePath,
        p_file_name: safeName,
        p_mime_type: detected.mime,
        p_file_size: buffer.byteLength,
        p_is_public: isPublic,
        p_public_note: publicNote || null,
        p_audit_payload: auditPayload,
        p_prev_hash: prevHash,
        p_current_hash: currentHash,
        p_expected_seq: expectedSeq,
        p_now: nowIso,
      });
      return {
        data: res.data as Array<{
          result_status: string;
          evidence_id: string | null;
        }> | null,
        error: res.error
          ? { code: res.error.code, message: res.error.message }
          : null,
      };
    },
  });

  const resultStatus = rows?.[0]?.result_status;
  if (conflict || rpcErr || !rows || rows.length === 0 || resultStatus !== "OK") {
    try {
      const { error: removeErr } = await admin.storage
        .from("ticket-evidence")
        .remove([storagePath]);
      if (removeErr) {
        console.error("[api/officer/evidence] storage cleanup failed", {
          message: removeErr.message,
        });
      }
    } catch {
      console.error("[api/officer/evidence] storage cleanup threw");
    }

    if (resultStatus === "LIMIT_EXCEEDED") {
      return NextResponse.json(
        { error: "Maksimal 10 bukti penyelesaian per tiket." },
        { status: 400 },
      );
    }
    if (conflict || resultStatus === "CLOSED") {
      return NextResponse.json(
        { error: "Tiket berstatus final atau terjadi pembaruan bersamaan." },
        { status: 409 },
      );
    }
    if (resultStatus === "AGENCY_MISMATCH") {
      return NextResponse.json(
        { error: "Tiket telah dialihkan ke instansi lain." },
        { status: 403 },
      );
    }
    if (resultStatus === "NOT_FOUND") {
      return NextResponse.json(
        { error: "Tiket tidak ditemukan." },
        { status: 404 },
      );
    }
    return NextResponse.json(
      { error: "Gagal menyimpan metadata bukti laporan." },
      { status: 500 },
    );
  }

  return NextResponse.json(
    { ok: true, evidenceId: rows[0].evidence_id },
    { status: 201 },
  );
}
