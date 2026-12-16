import { createClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSupabasePublicEnv, isSupabaseAdminConfigured } from "@/lib/supabase/env";
import { buildLoginEmailRateLimitKey } from "@/lib/server/rate-limit";
import { verifyRecaptchaToken } from "@/lib/server/recaptcha";
import {
  checkDistributedRateLimit,
  checkDistributedRateLimitByKey,
} from "@/lib/server/rate-limit-distributed";
import { feError, feJson, feOptions, mapStaffProfile } from "@/lib/server/fe-adapter";
import type { UserRole } from "@/types/database";

export function OPTIONS(request: Request) {
  return feOptions(request);
}

export async function POST(request: Request) {
  if (!isSupabaseAdminConfigured()) {
    return feError("Layanan backend belum dikonfigurasi.", 503, "BACKEND_UNCONFIGURED", request);
  }

  const rate = await checkDistributedRateLimit("fe-login", request, 10);
  if (!rate.allowed) {
    return feError(
      "Terlalu banyak percobaan login. Coba lagi nanti.",
      429,
      "RATE_LIMITED",
      request,
    );
  }

  let body: { email?: string; password?: string; captchaToken?: string };
  try {
    body = await request.json();
  } catch {
    return feError("Body JSON tidak valid.", 400, "INVALID_JSON", request);
  }

  const email = (body.email ?? "").trim().toLowerCase();
  const password = body.password ?? "";
  if (!email || !password) {
    return feError("Email dan password wajib diisi.", 400, "VALIDATION_ERROR", request);
  }

  const emailRate = await checkDistributedRateLimitByKey(
    buildLoginEmailRateLimitKey(email, request.headers),
    5,
  );
  if (!emailRate.allowed) {
    return feError(
      "Terlalu banyak percobaan login. Coba lagi nanti.",
      429,
      "RATE_LIMITED",
      request,
    );
  }

  const captcha = await verifyRecaptchaToken(body.captchaToken);
  if (!captcha.ok) {
    return feError(captcha.error, 400, "CAPTCHA_FAILED", request);
  }

  const { url, anonKey } = getSupabasePublicEnv();
  const anonClient = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: signInData, error: signInErr } =
    await anonClient.auth.signInWithPassword({ email, password });

  if (signInErr || !signInData.session || !signInData.user) {
    return feError(
      "Email atau password tidak sesuai dengan akun staf terdaftar.",
      401,
      "INVALID_CREDENTIALS",
      request,
    );
  }

  const admin = createAdminClient();
  const { data: profile, error: profileErr } = await admin
    .from("profiles")
    .select("id, full_name, role, agency_id, is_active")
    .eq("id", signInData.user.id)
    .maybeSingle<{
      id: string;
      full_name: string;
      role: UserRole;
      agency_id: string | null;
      is_active: boolean;
    }>();

  if (profileErr || !profile) {
    return feError(
      "Profil staf tidak ditemukan di database.",
      403,
      "PROFILE_NOT_FOUND",
      request,
    );
  }

  if (!profile.is_active) {
    return feError(
      "Akun staf ini sedang dinonaktifkan. Hubungi Administrator sistem.",
      403,
      "ACCOUNT_INACTIVE",
      request,
    );
  }

  const title =
    typeof signInData.user.user_metadata?.title === "string"
      ? signInData.user.user_metadata.title
      : null;

  return feJson(
    {
      token: signInData.session.access_token,
      expiresAt: signInData.session.expires_at
        ? new Date(signInData.session.expires_at * 1000).toISOString()
        : undefined,
      user: mapStaffProfile({
        id: profile.id,
        fullName: profile.full_name,
        email: signInData.user.email ?? email,
        role: profile.role,
        agencyId: profile.agency_id,
        isActive: profile.is_active,
        title,
      }),
    },
    200,
    request,
  );
}
