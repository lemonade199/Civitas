import { NextResponse } from "next/server";
import { requireAdminApiRequest } from "@/lib/server/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { adminUserCreateSchema } from "@/lib/validations/admin";

export async function POST(request: Request) {
  const noStore = { "Cache-Control": "no-store" };
  const gate = await requireAdminApiRequest(request, "admin:users", 20);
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

  const parsed = adminUserCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ?? "Data akun staf tidak valid.",
      },
      { status: 400, headers: noStore },
    );
  }

  const admin = createAdminClient();
  const { fullName, email, password, role, agencyId } = parsed.data;

  if (role === "OFFICER" && agencyId) {
    const { data: agency, error: agErr } = await admin
      .from("agencies")
      .select("id, is_active")
      .eq("id", agencyId)
      .maybeSingle<{ id: string; is_active: boolean }>();

    if (agErr) {
      return NextResponse.json(
        { error: "Gagal memeriksa instansi penugasan." },
        { status: 500, headers: noStore },
      );
    }
    if (!agency || !agency.is_active) {
      return NextResponse.json(
        { error: "Instansi penugasan tidak ditemukan atau tidak aktif." },
        { status: 404, headers: noStore },
      );
    }
  }

  const { data: authData, error: authErr } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: {
      full_name: fullName,
      role,
    },
  });

  if (authErr || !authData.user) {
    const msg = authErr?.message?.toLowerCase() ?? "";
    if (msg.includes("already") || msg.includes("registered") || msg.includes("exists")) {
      return NextResponse.json(
        { error: "Email tersebut sudah terdaftar pada sistem." },
        { status: 409, headers: noStore },
      );
    }
    return NextResponse.json(
      { error: "Gagal membuat akun autentikasi staf." },
      { status: 500, headers: noStore },
    );
  }

  const createdUserId = authData.user.id;
  const { error: profileErr } = await admin.from("profiles").insert({
    id: createdUserId,
    full_name: fullName,
    role,
    agency_id: role === "ADMIN" ? null : agencyId,
    is_active: true,
  });

  if (profileErr) {
    const { error: rollbackErr } =
      await admin.auth.admin.deleteUser(createdUserId);
    if (rollbackErr) {
      console.error("[admin/users] auth rollback failed", {
        userId: createdUserId,
        message: rollbackErr.message,
      });
    }
    return NextResponse.json(
      { error: "Gagal menyimpan profil staf." },
      { status: 500, headers: noStore },
    );
  }

  return NextResponse.json(
    {
      ok: true,
      user: {
        id: createdUserId,
        fullName,
        email,
        role,
        agencyId: role === "ADMIN" ? null : agencyId,
      },
    },
    { status: 201, headers: noStore },
  );
}
