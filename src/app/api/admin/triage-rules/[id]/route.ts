import { NextResponse } from "next/server";
import { requireAdminApiRequest } from "@/lib/server/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  ADMIN_UUID_REGEX,
  adminTriageRuleUpdateSchema,
} from "@/lib/validations/admin";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const noStore = { "Cache-Control": "no-store" };
  const gate = await requireAdminApiRequest(request, "admin:triage-rules", 30);
  if (!gate.ok) return gate.response;

  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
  if (!contentType.includes("application/json")) {
    return NextResponse.json(
      { error: "Content-Type harus application/json." },
      { status: 415, headers: noStore },
    );
  }

  const { id } = await context.params;
  if (!ADMIN_UUID_REGEX.test(id)) {
    return NextResponse.json(
      { error: "ID aturan tidak valid." },
      { status: 400, headers: noStore },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Body JSON tidak valid." },
      { status: 400, headers: noStore },
    );
  }

  const parsed = adminTriageRuleUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ?? "Data pembaruan rule tidak valid.",
      },
      { status: 400, headers: noStore },
    );
  }

  const admin = createAdminClient();
  let agencyIdToVerify = parsed.data.agencyId;
  if (!agencyIdToVerify && parsed.data.isActive === true) {
    const { data: existingRule, error: ruleLookupErr } = await admin
      .from("triage_rules")
      .select("agency_id")
      .eq("id", id)
      .maybeSingle<{ agency_id: string }>();

    if (ruleLookupErr) {
      return NextResponse.json(
        { error: "Gagal memeriksa aturan klasifikasi." },
        { status: 500, headers: noStore },
      );
    }
    if (!existingRule) {
      return NextResponse.json(
        { error: "Aturan klasifikasi tidak ditemukan." },
        { status: 404, headers: noStore },
      );
    }
    agencyIdToVerify = existingRule.agency_id;
  }

  if (agencyIdToVerify) {
    const { data: agency, error: agErr } = await admin
      .from("agencies")
      .select("id, is_active")
      .eq("id", agencyIdToVerify)
      .maybeSingle<{ id: string; is_active: boolean }>();

    if (agErr) {
      return NextResponse.json(
        { error: "Gagal memeriksa instansi tujuan." },
        { status: 500, headers: noStore },
      );
    }
    if (!agency || !agency.is_active) {
      return NextResponse.json(
        { error: "Instansi tujuan tidak ditemukan atau tidak aktif." },
        { status: 404, headers: noStore },
      );
    }
  }

  const updates: Record<string, unknown> = {};
  if (parsed.data.keyword !== undefined) updates.keyword = parsed.data.keyword;
  if (parsed.data.category !== undefined) updates.category = parsed.data.category;
  if (parsed.data.agencyId !== undefined) updates.agency_id = parsed.data.agencyId;
  if (parsed.data.priority !== undefined) updates.priority = parsed.data.priority;
  if (parsed.data.urgencyScore !== undefined) {
    updates.urgency_score = parsed.data.urgencyScore;
  }
  if (parsed.data.slaMinutes !== undefined) {
    updates.sla_minutes = parsed.data.slaMinutes;
  }
  if (parsed.data.isActive !== undefined) updates.is_active = parsed.data.isActive;

  const { data: updated, error: updateErr } = await admin
    .from("triage_rules")
    .update(updates)
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (updateErr) {
    if (updateErr.code === "23505") {
      return NextResponse.json(
        { error: "Keyword tersebut sudah digunakan oleh aturan lain." },
        { status: 409, headers: noStore },
      );
    }
    return NextResponse.json(
      { error: "Gagal memperbarui aturan klasifikasi." },
      { status: 500, headers: noStore },
    );
  }
  if (!updated) {
    return NextResponse.json(
      { error: "Aturan klasifikasi tidak ditemukan." },
      { status: 404, headers: noStore },
    );
  }

  return NextResponse.json({ ok: true }, { status: 200, headers: noStore });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const noStore = { "Cache-Control": "no-store" };
  const gate = await requireAdminApiRequest(request, "admin:triage-rules", 30);
  if (!gate.ok) return gate.response;

  const { id } = await context.params;
  if (!ADMIN_UUID_REGEX.test(id)) {
    return NextResponse.json(
      { error: "ID aturan tidak valid." },
      { status: 400, headers: noStore },
    );
  }

  const admin = createAdminClient();
  const { data: deleted, error } = await admin
    .from("triage_rules")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { error: "Gagal menghapus aturan klasifikasi." },
      { status: 500, headers: noStore },
    );
  }
  if (!deleted) {
    return NextResponse.json(
      { error: "Aturan klasifikasi tidak ditemukan." },
      { status: 404, headers: noStore },
    );
  }

  return NextResponse.json({ ok: true }, { status: 200, headers: noStore });
}
