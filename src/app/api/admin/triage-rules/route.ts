import { NextResponse } from "next/server";
import { requireAdminApiRequest } from "@/lib/server/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { adminTriageRuleCreateSchema } from "@/lib/validations/admin";

export async function POST(request: Request) {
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

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Body JSON tidak valid." },
      { status: 400, headers: noStore },
    );
  }

  const parsed = adminTriageRuleCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ?? "Aturan klasifikasi tidak valid.",
      },
      { status: 400, headers: noStore },
    );
  }

  const admin = createAdminClient();
  const { data: agency, error: agErr } = await admin
    .from("agencies")
    .select("id, is_active")
    .eq("id", parsed.data.agencyId)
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

  const { data: created, error: insertErr } = await admin
    .from("triage_rules")
    .insert({
      keyword: parsed.data.keyword,
      category: parsed.data.category,
      agency_id: parsed.data.agencyId,
      priority: parsed.data.priority,
      urgency_score: parsed.data.urgencyScore,
      sla_minutes: parsed.data.slaMinutes,
      is_active: parsed.data.isActive,
    })
    .select("id")
    .single();

  if (insertErr) {
    if (insertErr.code === "23505") {
      return NextResponse.json(
        { error: `Keyword "${parsed.data.keyword}" sudah ada pada aturan.` },
        { status: 409, headers: noStore },
      );
    }
    return NextResponse.json(
      { error: "Gagal menyimpan aturan klasifikasi." },
      { status: 500, headers: noStore },
    );
  }

  return NextResponse.json(
    { ok: true, id: created.id },
    { status: 201, headers: noStore },
  );
}
