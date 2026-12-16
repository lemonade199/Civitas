import { createAdminClient } from "@/lib/supabase/admin";
import {
  feError,
  feJson,
  feOptions,
  getBearerStaff,
  mapStaffProfile,
} from "@/lib/server/fe-adapter";
import { UUID_REGEX } from "@/lib/validations/officer";
import type { UserRole } from "@/types/database";

export function OPTIONS(request: Request) {
  return feOptions(request);
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const staff = await getBearerStaff(request);
  if (!staff) {
    return feError("Autentikasi diperlukan.", 401, "UNAUTHORIZED", request);
  }
  if (staff.role !== "ADMIN") {
    return feError("Hanya Administrator yang dapat mengubah status staf.", 403, "FORBIDDEN", request);
  }

  const { id } = await context.params;
  if (!UUID_REGEX.test(id)) {
    return feError("ID staf tidak valid.", 400, "INVALID_ID", request);
  }

  if (id === staff.id) {
    return feError(
      "Anda tidak dapat menonaktifkan akun Anda sendiri.",
      400,
      "SELF_DEACTIVATION_BLOCKED",
      request,
    );
  }

  const admin = createAdminClient();
  const { data: existing, error: findErr } = await admin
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

  if (findErr || !existing) {
    return feError("Akun staf tidak ditemukan.", 404, "NOT_FOUND", request);
  }

  const nextActive = !existing.is_active;
  const { data: rpcRows, error: updateErr } = await admin.rpc(
    "admin_update_profile_atomic",
    {
      p_user_id: id,
      p_full_name: existing.full_name,
      p_role: existing.role,
      p_agency_id: existing.agency_id,
      p_is_active: nextActive,
    },
  );

  if (updateErr) {
    return feError("Gagal mengubah status akun staf.", 500, "DB_ERROR", request);
  }

  const firstRow = Array.isArray(rpcRows) ? rpcRows[0] : rpcRows;
  const resultStatus =
    typeof firstRow === "object" && firstRow !== null && "result_status" in firstRow
      ? (firstRow as { result_status?: string }).result_status
      : undefined;

  if (resultStatus === "NOT_FOUND") {
    return feError("Akun staf tidak ditemukan.", 404, "NOT_FOUND", request);
  }
  if (resultStatus === "LAST_ADMIN") {
    return feError(
      "Tidak dapat menonaktifkan ADMIN aktif terakhir.",
      409,
      "LAST_ADMIN",
      request,
    );
  }
  if (resultStatus === "INACTIVE_AGENCY") {
    return feError(
      "Instansi akun staf tidak aktif.",
      409,
      "INACTIVE_AGENCY",
      request,
    );
  }

  const rollbackProfile = async () => {
    await admin.rpc("admin_update_profile_atomic", {
      p_user_id: id,
      p_full_name: existing.full_name,
      p_role: existing.role,
      p_agency_id: existing.agency_id,
      p_is_active: existing.is_active,
    });
  };

  if (!nextActive) {
    const { error: banErr } = await admin.auth.admin.updateUserById(id, {
      ban_duration: "876000h",
    });
    if (banErr) {
      await rollbackProfile();
      return feError(
        "Gagal memblokir akun di layanan autentikasi. Perubahan dibatalkan.",
        502,
        "AUTH_BAN_FAILED",
        request,
      );
    }
    const { data: revokedCount, error: revokeErr } = await admin.rpc(
      "admin_revoke_user_sessions",
      { p_user_id: id },
    );
    if (revokeErr || revokedCount === -1) {
      console.warn(
        "[fe/users/toggle] failed to revoke deactivated staff sessions",
        {
          userId: id,
          revokedCount,
          message: revokeErr?.message ?? "privilege_or_table_error",
        },
      );
    }
  } else {
    const { error: unbanErr } = await admin.auth.admin.updateUserById(id, {
      ban_duration: "none",
    });
    if (unbanErr) {
      await rollbackProfile();
      return feError(
        "Gagal membuka blokir akun di layanan autentikasi. Reaktivasi dibatalkan.",
        502,
        "AUTH_UNBAN_FAILED",
        request,
      );
    }
  }

  const { data: userRes } = await admin.auth.admin.getUserById(id);

  return feJson(
    mapStaffProfile({
      id: existing.id,
      fullName: existing.full_name,
      email: userRes?.user?.email ?? "",
      role: existing.role,
      agencyId: existing.agency_id,
      isActive: nextActive,
      title:
        typeof userRes?.user?.user_metadata?.title === "string"
          ? userRes.user.user_metadata.title
          : null,
    }),
    200,
    request,
  );
}
