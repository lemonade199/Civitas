import { NextResponse } from "next/server";
import { requireAdminApiRequest } from "@/lib/server/admin";
import { classifyReport } from "@/lib/server/triage";
import { createAdminClient } from "@/lib/supabase/admin";
import { adminTriageSimulateSchema } from "@/lib/validations/admin";
import type { Agency, TriageRule } from "@/types/database";

export async function POST(request: Request) {
  const noStore = { "Cache-Control": "no-store" };
  const gate = await requireAdminApiRequest(request, "admin:triage-sim", 30);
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

  const parsed = adminTriageSimulateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Input simulasi tidak valid.",
      },
      { status: 400, headers: noStore },
    );
  }

  const admin = createAdminClient();
  const [agenciesRes, rulesRes] = await Promise.all([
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

  if (
    agenciesRes.error ||
    rulesRes.error ||
    !agenciesRes.data ||
    agenciesRes.data.length === 0
  ) {
    return NextResponse.json(
      { error: "Konfigurasi instansi atau aturan triage belum tersedia." },
      { status: 500, headers: noStore },
    );
  }

  const result = classifyReport({
    title: parsed.data.title,
    description: parsed.data.description,
    category: parsed.data.category,
    rules: (rulesRes.data ?? []) as TriageRule[],
    agencies: agenciesRes.data as Agency[],
  });

  return NextResponse.json(
    { ok: true, triage: result },
    { status: 200, headers: noStore },
  );
}
