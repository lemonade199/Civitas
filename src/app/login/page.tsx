import { redirect } from "next/navigation";
import { getCurrentStaff } from "@/lib/auth/session";
import { sanitizeRedirectPath } from "@/lib/auth/rbac";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getRecaptchaSiteKey, isRecaptchaConfigured } from "@/lib/server/recaptcha";
import { LoginForm } from "./login-form";

export const dynamic = "force-dynamic";

interface LoginPageProps {
  searchParams: Promise<{ next?: string; error?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { next, error } = await searchParams;
  const staff = await getCurrentStaff();

  if (staff) {
    redirect(sanitizeRedirectPath(next, staff.role));
  }

  return (
    <LoginForm
      nextPath={next ?? ""}
      initialErrorCode={error ?? null}
      supabaseConfigured={isSupabaseConfigured()}
      recaptchaSiteKey={isRecaptchaConfigured() ? getRecaptchaSiteKey() : ""}
    />
  );
}
