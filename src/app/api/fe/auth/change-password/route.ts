import { createClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSupabasePublicEnv } from "@/lib/supabase/env";
import {
  feError,
  feJson,
  feOptions,
  getBearerStaff,
} from "@/lib/server/fe-adapter";

export function OPTIONS(request: Request) {
  return feOptions(request);
}

export async function POST(request: Request) {
  const staff = await getBearerStaff(request);
  if (!staff) {
    return feError("Autentikasi diperlukan.", 401, "UNAUTHORIZED", request);
  }

  let body: { currentPassword?: string; newPassword?: string };
  try {
    body = await request.json();
  } catch {
    return feError("Body JSON tidak valid.", 400, "INVALID_JSON", request);
  }

  const currentPassword = body.currentPassword ?? "";
  const newPassword = body.newPassword ?? "";
  if (newPassword.length < 6) {
    return feError("Password baru minimal 6 karakter.", 400, "VALIDATION_ERROR", request);
  }

  const { url, anonKey } = getSupabasePublicEnv();
  const anonClient = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { error: verifyErr } = await anonClient.auth.signInWithPassword({
    email: staff.email,
    password: currentPassword,
  });

  if (verifyErr) {
    return feError("Password saat ini tidak sesuai.", 400, "INVALID_PASSWORD", request);
  }

  const admin = createAdminClient();
  const { error: updateErr } = await admin.auth.admin.updateUserById(staff.id, {
    password: newPassword,
  });

  if (updateErr) {
    return feError("Gagal mengubah password.", 500, "AUTH_UPDATE_FAILED", request);
  }

  return feJson({ ok: true }, 200, request);
}
