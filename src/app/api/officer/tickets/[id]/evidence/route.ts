import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getCurrentStaff } from "@/lib/auth/session";
import { isSameOriginRequest } from "@/lib/server/origin";
import {
  authorizeOfficerTicket,
  runWithAuditChainRetry,
} from "@/lib/server/officer";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured } from "@/lib/supabase/env";
import {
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
  if (!staff.isActive || (staff.role === "OFFICER" && !staff.agencyId)) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const contentLength = Number(contentLengthHeader);
    if (Number.isFinite(contentLength) && contentLength > 5 * 1024 * 1024) {
      return NextResponse.json(
        { error: "Ukuran total payload melebihi batas." },
        { status: 413 },
      );
    }
  }

  const { id } = await context.params;
  const authz = await authorizeOfficerTicket(staff, id);
  if (!authz.ok) {
    return NextResponse.json({ error: authz.error }, { status: authz.status });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Format payload upload tidak valid." },
      { status: 400 },
    );
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "File bukti wajib dipilih." },
      { status: 400 },
    );
  }

  const fileErr = validateEvidenceFile({
    name: file.name,
    type: file.type,
    size: file.size,
  });
  if (fileErr) {
    return NextResponse.json({ error: fileErr }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const detected = detectEvidenceMimeFromBytes(buffer);
  if (!detected || (file.type && file.type !== detected.mime)) {
    return NextResponse.json(
      {
        error: `Isi file "${file.name}" tidak cocok dengan format JPG, PNG, WebP, atau PDF yang aman.`,
      },
      { status: 400 },
    );
  }

  const isPublicRaw = formData.get("isPublic");
  const isPublic = isPublicRaw !== "false";
  const publicNoteRaw = formData.get("publicNote");
  const publicNote =
    typeof publicNoteRaw === "string"
      ? publicNoteRaw.replace(/\0/g, "").trim().slice(0, 500)
      : "";

  const safeName = buildSafeStoredFileName(file.name, detected.ext);
  const storagePath = `${authz.ticket.id}/${randomUUID()}-${safeName}`;
  const admin = createAdminClient();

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

  const { data: rows, error: rpcErr } = await runWithAuditChainRetry({
    ticketId: authz.ticket.id,
    actorId: staff.id,
    eventType: "EVIDENCE_ADDED",
    payload: auditPayload,
    execute: async ({ expectedSeq, prevHash, currentHash, nowIso }) => {
      const res = await admin.rpc("officer_add_evidence_atomic", {
        p_ticket_id: authz.ticket.id,
        p_actor_id: staff.id,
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

  if (rpcErr || !rows || rows.length === 0 || rows[0].result_status !== "OK") {
    await admin.storage.from("ticket-evidence").remove([storagePath]);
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
