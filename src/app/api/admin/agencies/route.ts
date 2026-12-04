import { NextResponse } from "next/server";
import { requireAdminApiRequest } from "@/lib/server/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { adminAgencyCreateSchema } from "@/lib/validations/admin";

export async function POST(request: Request) {
  const noStore = { "Cache-Control": "no-store" };
  const gate = await requireAdminApiRequest(request, "admin:agencies", 30);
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

  const parsed = adminAgencyCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ?? "Data instansi tidak valid.",
      },
      { status: 400, headers: noStore },
    );
  }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("agencies")
    .insert({
      name: parsed.data.name,
      code: parsed.data.code,
      description: parsed.data.description || null,
      is_active: true,
    })
    .select("id, name, code, description, is_active, created_at")
    .single();

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json(
        { error: `Kode instansi "${parsed.data.code}" sudah terdaftar.` },
        { status: 409, headers: noStore },
      );
    }
    return NextResponse.json(
      { error: "Gagal menambahkan instansi." },
      { status: 500, headers: noStore },
    );
  }

  return NextResponse.json(
    { ok: true, agency: data },
    { status: 201, headers: noStore },
  );
}
