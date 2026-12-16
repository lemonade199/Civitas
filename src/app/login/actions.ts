"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { sanitizeRedirectPath } from "@/lib/auth/rbac";
import { buildLoginEmailRateLimitKey } from "@/lib/server/rate-limit";
import { verifyRecaptchaToken } from "@/lib/server/recaptcha";
import {
  checkDistributedRateLimitByKey,
  checkDistributedRateLimitFromHeaders,
} from "@/lib/server/rate-limit-distributed";
import type { UserRole } from "@/types/database";

export interface LoginFormState {
  error: string | null;
}

export async function loginAction(
  _prevState: LoginFormState,
  formData: FormData,
): Promise<LoginFormState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const nextRaw = String(formData.get("next") ?? "");
  const captchaToken = String(formData.get("captchaToken") ?? "");

  if (!email.includes("@") || !email.includes(".") || password.length < 6) {
    return { error: "Masukkan email instansi yang valid dan password minimal 6 karakter." };
  }

  if (!isSupabaseConfigured()) {
    return {
      error:
        "Layanan autentikasi belum dikonfigurasi. Hubungi administrator sistem.",
    };
  }

  const hdrs = await headers();
  const [ipRate, emailRate] = await Promise.all([
    checkDistributedRateLimitFromHeaders("login-ip", hdrs, 10),
    checkDistributedRateLimitByKey(
      buildLoginEmailRateLimitKey(email, hdrs),
      5,
    ),
  ]);
  if (!ipRate.allowed || !emailRate.allowed) {
    return {
      error: "Terlalu banyak percobaan login. Coba lagi dalam beberapa saat.",
    };
  }

  const captcha = await verifyRecaptchaToken(captchaToken);
  if (!captcha.ok) {
    return { error: captcha.error };
  }

  const supabase = await createClient();
  const { data, error: signInError } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (signInError || !data.user) {
    return { error: "Email atau password salah." };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, is_active, agency_id")
    .eq("id", data.user.id)
    .maybeSingle<{
      role: UserRole;
      is_active: boolean;
      agency_id: string | null;
    }>();

  if (profileError || !profile || !profile.is_active) {
    await supabase.auth.signOut();
    return {
      error: "Akun staf belum aktif atau tidak memiliki akses portal.",
    };
  }

  const destination = sanitizeRedirectPath(nextRaw, profile.role);
  redirect(destination);
}

export async function logoutAction(): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  redirect("/login");
}
