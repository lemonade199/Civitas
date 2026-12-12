import { NextResponse } from "next/server";
import { requireAdminApiRequest } from "@/lib/server/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  ADMIN_UUID_REGEX,
  adminUserUpdateSchema,
} from "@/lib/validations/admin";
import type { UserRole } from "@/types/database";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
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

  const { id } = await context.params;
  if (!ADMIN_UUID_REGEX.test(id)) {
    return NextResponse.json(
      { error: "ID pengguna tidak valid." },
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

  const parsed = adminUserUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ?? "Data pembaruan akun tidak valid.",
      },
      { status: 400, headers: noStore },
    );
  }

  if (id === gate.staff.id) {
    if (parsed.data.isActive === false) {
      return NextResponse.json(
        { error: "Anda tidak dapat menonaktifkan akun Anda sendiri." },
        { status: 400, headers: noStore },
      );
    }
    if (parsed.data.role && parsed.data.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Anda tidak dapat menurunkan role akun Anda sendiri." },
        { status: 400, headers: noStore },
      );
    }
  }

  const admin = createAdminClient();
  const { data: existing, error: fetchErr } = await admin
    .from("profiles")
    .select("id, full_name, role, agency_id, is_active")
    .eq("id", id)
    .maybeSingle<{
      id: string;
      full_name: string;
      role: UserRole;
      agency_id: string | null;
      is_active: boolean;
    }>();

  if (fetchErr) {
    return NextResponse.json(
      { error: "Gagal memeriksa profil staf." },
      { status: 500, headers: noStore },
    );
  }
  if (!existing) {
    return NextResponse.json(
      { error: "Pengguna tidak ditemukan." },
      { status: 404, headers: noStore },
    );
  }

  const nextRole = parsed.data.role ?? existing.role;
  const nextAgencyId =
    nextRole === "ADMIN"
      ? null
      : parsed.data.agencyId !== undefined
        ? parsed.data.agencyId
        : existing.agency_id;

  const nextIsActive = parsed.data.isActive ?? existing.is_active;
  const agencyChanged = nextAgencyId !== existing.agency_id;

  if (nextRole === "OFFICER" && !nextAgencyId) {
    return NextResponse.json(
      { error: "Petugas (OFFICER) wajib ditugaskan ke instansi aktif." },
      { status: 400, headers: noStore },
    );
  }

  if (
    nextRole === "OFFICER" &&
    nextAgencyId &&
    (nextIsActive || agencyChanged)
  ) {
    const { data: agency, error: agErr } = await admin
      .from("agencies")
      .select("id, is_active")
      .eq("id", nextAgencyId)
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

  const { data: rpcRows, error: updateErr } = await admin.rpc(
    "admin_update_profile_atomic",
    {
      p_user_id: id,
      p_full_name: parsed.data.fullName ?? null,
      p_role: nextRole,
      p_agency_id: nextAgencyId,
      p_is_active: nextIsActive,
    },
  );

  if (updateErr) {
    return NextResponse.json(
      { error: "Gagal memperbarui profil staf." },
      { status: 500, headers: noStore },
    );
  }

  const firstRow = Array.isArray(rpcRows) ? rpcRows[0] : rpcRows;
  const resultStatus =
    typeof firstRow === "object" && firstRow !== null && "result_status" in firstRow
      ? (firstRow as { result_status?: string }).result_status
      : undefined;

  if (resultStatus === "NOT_FOUND") {
    return NextResponse.json(
      { error: "Staf tidak ditemukan." },
      { status: 404, headers: noStore },
    );
  }

  if (resultStatus === "LAST_ADMIN") {
    return NextResponse.json(
      { error: "Tidak dapat menonaktifkan atau menurunkan peran ADMIN aktif terakhir." },
      { status: 409, headers: noStore },
    );
  }

  if (resultStatus === "INACTIVE_AGENCY") {
    return NextResponse.json(
      { error: "Instansi tujuan tidak aktif atau tidak ditemukan." },
      { status: 409, headers: noStore },
    );
  }

  const rollbackProfile = async (): Promise<boolean> => {
    const { error: rollbackErr } = await admin.rpc(
      "admin_update_profile_atomic",
      {
        p_user_id: id,
        p_full_name: existing.full_name,
        p_role: existing.role,
        p_agency_id: existing.agency_id,
        p_is_active: existing.is_active,
      },
    );
    if (rollbackErr) {
      console.error("[admin/users] profile rollback failed", {
        userId: id,
        message: rollbackErr.message,
      });
      return false;
    }
    return true;
  };

  if (parsed.data.isActive === false) {
    const { error: banErr } = await admin.auth.admin.updateUserById(id, {
      ban_duration: "876000h",
    });
    if (banErr) {
      console.error("[admin/users] failed to ban deactivated staff", {
        userId: id,
        message: banErr.message,
      });
      const rolledBack = await rollbackProfile();
      return NextResponse.json(
        {
          error: rolledBack
            ? "Gagal memblokir akun di layanan autentikasi. Perubahan dibatalkan; silakan coba lagi."
            : "Profil dinonaktifkan, tetapi blokir autentikasi dan rollback gagal. Periksa akun secara manual.",
        },
        { status: 502, headers: noStore },
      );
    }
    const { data: revokedCount, error: revokeErr } = await admin.rpc(
      "admin_revoke_user_sessions",
      { p_user_id: id },
    );
    if (revokeErr || revokedCount === -1) {
      console.warn(
        "[admin/users] insufficient privilege or error revoking deactivated staff sessions",
        {
          userId: id,
          revokedCount,
          message: revokeErr?.message ?? "privilege_or_table_error",
        },
      );
      return NextResponse.json(
        {
          ok: true,
          warning:
            "Akun berhasil dinonaktifkan dan diblokir, tetapi pencabutan sesi aktif gagal. Akses akan tetap ditolak pada permintaan berikutnya.",
        },
        { status: 200, headers: noStore },
      );
    }
  } else if (parsed.data.isActive === true) {
    const { error: unbanErr } = await admin.auth.admin.updateUserById(id, {
      ban_duration: "none",
    });
    if (unbanErr) {
      console.error("[admin/users] failed to unban reactivated staff", {
        userId: id,
        message: unbanErr.message,
      });
      const rolledBack = await rollbackProfile();
      return NextResponse.json(
        {
          error: rolledBack
            ? "Gagal membuka blokir akun di layanan autentikasi. Reaktivasi dibatalkan; silakan coba lagi."
            : "Profil diaktifkan, tetapi pembukaan blokir autentikasi dan rollback gagal. Periksa akun secara manual.",
        },
        { status: 502, headers: noStore },
      );
    }
  }

  return NextResponse.json({ ok: true }, { status: 200, headers: noStore });
}
