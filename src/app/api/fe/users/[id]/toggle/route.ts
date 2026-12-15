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
  const { data: updated, error: updateErr } = await admin
    .from("profiles")
    .update({ is_active: nextActive, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("id, full_name, role, agency_id, is_active")
    .single<{
      id: string;
      full_name: string;
      role: UserRole;
      agency_id: string | null;
      is_active: boolean;
    }>();

  if (updateErr || !updated) {
    return feError("Gagal mengubah status akun staf.", 500, "DB_ERROR", request);
  }

  const { data: userRes } = await admin.auth.admin.getUserById(id);

  return feJson(
    mapStaffProfile({
      id: updated.id,
      fullName: updated.full_name,
      email: userRes?.user?.email ?? "",
      role: updated.role,
      agencyId: updated.agency_id,
      isActive: updated.is_active,
      title:
        typeof userRes?.user?.user_metadata?.title === "string"
          ? userRes.user.user_metadata.title
          : null,
    }),
    200,
    request,
  );
}
