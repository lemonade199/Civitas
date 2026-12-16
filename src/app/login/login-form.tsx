"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { loginAction, type LoginFormState } from "./actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Info,
  Loader2,
  LogIn,
} from "lucide-react";
import { CivitasLogo } from "@/components/shared/civitas-logo";
import { RecaptchaWidget } from "@/components/shared/recaptcha-widget";

interface LoginFormProps {
  nextPath: string;
  initialErrorCode: string | null;
  supabaseConfigured: boolean;
  recaptchaSiteKey?: string;
}

const URL_ERROR_MESSAGES: Record<string, string> = {
  unconfigured:
    "Layanan autentikasi belum aktif di lingkungan ini. Hubungi administrator sistem.",
  inactive: "Akun Anda sedang nonaktif. Hubungi Admin platform.",
  unauthorized: "Anda tidak memiliki izin mengakses halaman tersebut.",
  session_expired: "Sesi Anda telah berakhir. Silakan login kembali.",
};

const INITIAL_STATE: LoginFormState = { error: null };

export function LoginForm({
  nextPath,
  initialErrorCode,
  supabaseConfigured,
  recaptchaSiteKey = "",
}: LoginFormProps) {
  const [state, formAction, isPending] = useActionState(
    loginAction,
    INITIAL_STATE,
  );
  const [showPass, setShowPass] = useState(false);
  const [email, setEmail] = useState("");
  const [emailTouched, setEmailTouched] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [captchaToken, setCaptchaToken] = useState("");
  const [submitAttempt, setSubmitAttempt] = useState(0);

  const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const showEmailHint = emailTouched && email.trim().length > 0 && !isEmailValid;

  const errorMessage =
    state.error ??
    (initialErrorCode ? (URL_ERROR_MESSAGES[initialErrorCode] ?? null) : null);

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-10">
      <div className="mb-4">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-medium text-muted-foreground shadow-xs transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Kembali ke Beranda
        </Link>
      </div>
      <Card className="w-full shadow-md">
        <CardHeader>
          <div className="mb-2 flex items-center gap-2.5">
            <CivitasLogo size={36} />
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-primary">
              CIVITAS
            </span>
          </div>
          <CardTitle className="text-2xl text-primary">
            Login Petugas & Admin
          </CardTitle>
          <CardDescription>
            Masuk ke portal kerja Civitas menggunakan akun Supabase Auth yang
            terdaftar.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {!supabaseConfigured && (
            <div className="flex items-start gap-2 rounded-md border border-sla-warning/40 bg-sla-warning/10 p-3 text-xs text-foreground">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-sla-warning" />
              <span>
                Layanan autentikasi belum aktif di lingkungan ini. Hubungi
                administrator untuk mengaktifkan login petugas.
              </span>
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="cv-shake flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form
            action={formAction}
            onSubmit={() => setSubmitAttempt((c) => c + 1)}
            className="space-y-4"
          >
            <input type="hidden" name="next" value={nextPath} />
            {recaptchaSiteKey && (
              <input type="hidden" name="captchaToken" value={captchaToken} />
            )}

            <div>
              <label
                htmlFor="login-email"
                className="mb-1.5 block text-sm font-medium"
              >
                Email Instansi
              </label>
              <div className="relative">
                <Input
                  id="login-email"
                  name="email"
                  type="email"
                  required
                  autoFocus
                  autoComplete="email"
                  value={email}
                  onBlur={() => setEmailTouched(true)}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="petugas@civitas.go.id"
                  className={isEmailValid ? "pr-9" : showEmailHint ? "border-destructive pr-9" : ""}
                />
                {isEmailValid && (
                  <CheckCircle2
                    className="pointer-events-none absolute right-2.5 top-2.5 h-4 w-4 text-emerald-600"
                    aria-hidden="true"
                  />
                )}
              </div>
              {showEmailHint && (
                <p className="mt-1 text-[11px] font-medium text-destructive">
                  Format email belum valid (contoh: petugas@civitas.go.id)
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="mb-1.5 block text-sm font-medium"
              >
                Password
              </label>
              <div className="relative">
                <Input
                  id="login-password"
                  name="password"
                  type={showPass ? "text" : "password"}
                  required
                  minLength={6}
                  autoComplete="current-password"
                  onKeyUp={(e) =>
                    setCapsLockOn(Boolean(e.getModifierState?.("CapsLock")))
                  }
                  onKeyDown={(e) =>
                    setCapsLockOn(Boolean(e.getModifierState?.("CapsLock")))
                  }
                  onBlur={() => setCapsLockOn(false)}
                  placeholder="Minimal 6 karakter"
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground cursor-pointer"
                  aria-label={
                    showPass ? "Sembunyikan password" : "Tampilkan password"
                  }
                >
                  {showPass ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              {capsLockOn && (
                <p className="mt-1.5 inline-flex items-center rounded bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-200">
                  Caps Lock aktif
                </p>
              )}
            </div>

            {recaptchaSiteKey && (
              <div className="pt-1">
                <RecaptchaWidget
                  siteKey={recaptchaSiteKey}
                  onVerify={(token) => setCaptchaToken(token)}
                  onExpire={() => setCaptchaToken("")}
                  resetKey={state.error ? submitAttempt : 0}
                />
              </div>
            )}

            <Button
              type="submit"
              className="w-full active:scale-[0.99] transition-transform"
              disabled={isPending || (Boolean(recaptchaSiteKey) && !captchaToken)}
            >
              {isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <LogIn className="h-4 w-4" />
              )}
              {isPending ? "Memproses..." : "Masuk"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
