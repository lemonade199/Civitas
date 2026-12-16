"use client";

import { useActionState, useState } from "react";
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
import { AlertCircle, Eye, EyeOff, Info, Loader2, LogIn } from "lucide-react";
import { CivitasLogo } from "@/components/shared/civitas-logo";

interface LoginFormProps {
  nextPath: string;
  initialErrorCode: string | null;
  supabaseConfigured: boolean;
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
}: LoginFormProps) {
  const [state, formAction, isPending] = useActionState(
    loginAction,
    INITIAL_STATE,
  );
  const [showPass, setShowPass] = useState(false);

  const errorMessage =
    state.error ??
    (initialErrorCode ? (URL_ERROR_MESSAGES[initialErrorCode] ?? null) : null);

  return (
    <div className="mx-auto flex min-h-[75vh] max-w-md items-center px-4 py-10">
      <Card className="w-full">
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
              className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form action={formAction} className="space-y-4">
            <input type="hidden" name="next" value={nextPath} />

            <div>
              <label
                htmlFor="login-email"
                className="mb-1.5 block text-sm font-medium"
              >
                Email Instansi
              </label>
              <Input
                id="login-email"
                name="email"
                type="email"
                required
                autoComplete="email"
                placeholder="petugas@civitas.go.id"
              />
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
            </div>

            <Button type="submit" className="w-full" disabled={isPending}>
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
