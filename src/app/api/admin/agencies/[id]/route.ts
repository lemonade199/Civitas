import { NextResponse } from "next/server";
import { requireAdminApiRequest } from "@/lib/server/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  ADMIN_UUID_REGEX,
  adminAgencyUpdateSchema,
} from "@/lib/validations/admin";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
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

  const { id } = await context.params;
  if (!ADMIN_UUID_REGEX.test(id)) {
    return NextResponse.json(
      { error: "ID instansi tidak valid." },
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

  const parsed = adminAgencyUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ?? "Data pembaruan instansi tidak valid.",
      },
      { status: 400, headers: noStore },
    );
  }

  const admin = createAdminClient();
  const { data: existing, error: fetchErr } = await admin
    .from("agencies")
    .select("id")
    .eq("id", id)
    .maybeSingle();

  if (fetchErr) {
    return NextResponse.json(
      { error: "Gagal memeriksa data instansi." },
      { status: 500, headers: noStore },
    );
  }
  if (!existing) {
    return NextResponse.json(
      { error: "Instansi tidak ditemukan." },
      { status: 404, headers: noStore },
    );
  }

  if (parsed.data.isActive === false) {
    const [openTicketsRes, activeOfficersRes, otherActiveAgenciesRes] =
      await Promise.all([
        admin
          .from("tickets")
          .select("id", { count: "exact", head: true })
          .eq("agency_id", id)
          .in("status", ["NEW", "ACCEPTED", "IN_PROGRESS"]),
        admin
          .from("profiles")
          .select("id", { count: "exact", head: true })
          .eq("agency_id", id)
          .eq("role", "OFFICER")
          .eq("is_active", true),
        admin
          .from("agencies")
          .select("id", { count: "exact", head: true })
          .eq("is_active", true)
          .neq("id", id),
      ]);

    if (
      openTicketsRes.error ||
      activeOfficersRes.error ||
      otherActiveAgenciesRes.error
    ) {
      return NextResponse.json(
        { error: "Gagal memeriksa ketergantungan instansi." },
        { status: 500, headers: noStore },
      );
    }

    const openTicketCount = openTicketsRes.count ?? 0;
    if (openTicketCount > 0) {
      return NextResponse.json(
        {
          error: `Instansi masih memiliki ${openTicketCount} tiket aktif. Alihkan atau selesaikan tiket sebelum menonaktifkan instansi.`,
        },
        { status: 409, headers: noStore },
      );
    }

    const activeOfficerCount = activeOfficersRes.count ?? 0;
    if (activeOfficerCount > 0) {
      return NextResponse.json(
        {
          error: `Instansi masih memiliki ${activeOfficerCount} petugas aktif. Pindahkan atau nonaktifkan petugas terlebih dahulu sebelum menonaktifkan instansi.`,
        },
        { status: 409, headers: noStore },
      );
    }

    if ((otherActiveAgenciesRes.count ?? 0) === 0) {
      return NextResponse.json(
        {
          error:
            "Minimal harus terdapat 1 instansi aktif agar pelaporan publik tetap dapat beroperasi.",
        },
        { status: 409, headers: noStore },
      );
    }
  }

  const updates: {
    name?: string;
    description?: string | null;
    is_active?: boolean;
  } = {};
  if (parsed.data.name !== undefined) updates.name = parsed.data.name;
  if (parsed.data.description !== undefined) {
    updates.description = parsed.data.description || null;
  }
  if (parsed.data.isActive !== undefined) {
    updates.is_active = parsed.data.isActive;
  }

  const { data: updated, error: updateErr } = await admin
    .from("agencies")
    .update(updates)
    .eq("id", id)
    .select("id, name, code, description, is_active")
    .single();

  if (updateErr) {
    return NextResponse.json(
      { error: "Gagal memperbarui instansi." },
      { status: 500, headers: noStore },
    );
  }

  return NextResponse.json(
    { ok: true, agency: updated },
    { status: 200, headers: noStore },
  );
}
