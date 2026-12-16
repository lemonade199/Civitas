import { createAdminClient } from "@/lib/supabase/admin";
import {
  feError,
  feJson,
  feOptions,
  getBearerStaff,
  mapStaffProfile,
} from "@/lib/server/fe-adapter";

export function OPTIONS(request: Request) {
  return feOptions(request);
}

export async function PATCH(request: Request) {
  const staff = await getBearerStaff(request);
  if (!staff) {
    return feError("Autentikasi diperlukan.", 401, "UNAUTHORIZED", request);
  }

  let body: { name?: string; title?: string };
  try {
    body = await request.json();
  } catch {
    return feError("Body JSON tidak valid.", 400, "INVALID_JSON", request);
  }

  const name = (body.name ?? "").trim();
  const title = (body.title ?? "").trim();
  if (name.length < 2 || name.length > 100) {
    return feError("Nama lengkap minimal 2 karakter.", 400, "VALIDATION_ERROR", request);
  }
  if (title.length > 100) {
    return feError("Jabatan maksimal 100 karakter.", 400, "VALIDATION_ERROR", request);
  }

  const admin = createAdminClient();
  const { error: profileErr } = await admin
    .from("profiles")
    .update({ full_name: name, updated_at: new Date().toISOString() })
    .eq("id", staff.id);

  if (profileErr) {
    return feError("Gagal memperbarui profil staf.", 500, "DB_ERROR", request);
  }

  const { data: userRes } = await admin.auth.admin.getUserById(staff.id);
  await admin.auth.admin.updateUserById(staff.id, {
    user_metadata: {
      ...(userRes?.user?.user_metadata ?? {}),
      full_name: name,
      title: title || undefined,
    },
  });

  return feJson(
    {
      user: mapStaffProfile({
        id: staff.id,
        fullName: name,
        email: staff.email,
        role: staff.role,
        agencyId: staff.agencyId,
        isActive: staff.isActive,
        title: title || null,
      }),
    },
    200,
    request,
  );
}
