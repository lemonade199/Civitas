import { createClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSupabasePublicEnv } from "@/lib/supabase/env";
import { checkDistributedRateLimit } from "@/lib/server/rate-limit-distributed";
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

  const rate = await checkDistributedRateLimit("fe-change-password", request, 5);
  if (!rate.allowed) {
    return feError(
      "Terlalu banyak percobaan ubah password. Coba lagi nanti.",
      429,
      "RATE_LIMITED",
      request,
    );
  }

  let body: { currentPassword?: string; newPassword?: string };
  try {
    body = await request.json();
  } catch {
    return feError("Body JSON tidak valid.", 400, "INVALID_JSON", request);
  }

  const currentPassword = body.currentPassword ?? "";
  const newPassword = body.newPassword ?? "";
  if (newPassword.length < 8 || newPassword.length > 128) {
    return feError(
      "Password baru harus 8 sampai 128 karakter.",
      400,
      "VALIDATION_ERROR",
      request,
    );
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

  await admin
    .rpc("admin_revoke_user_sessions", { p_user_id: staff.id })
    .then(() => undefined, () => undefined);

  return feJson({ ok: true }, 200, request);
}
