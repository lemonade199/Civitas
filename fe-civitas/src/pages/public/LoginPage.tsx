import React, { useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  LogIn,
  ShieldCheck,
  X,
} from "lucide-react";
import { useCivitas } from "../../context/CivitasContext";
import { HERO_IMAGE } from "../../data/seedData";
import { ResilientImage } from "../../components/ResilientImage";
import { DEFAULT_INITIAL_STAFF_PASSWORD } from "../../services/authService";

export function LoginPage({
  redirectTo,
  onNavigate,
}: {
  redirectTo?: string;
  onNavigate: (path: string) => void;
}) {
  const {
    users,
    agencies,
    authenticateAsync,
    requestPasswordReset,
    pushToast,
  } = useCivitas();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showStaffDirectory, setShowStaffDirectory] = useState(false);

  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetError, setResetError] = useState<string | null>(null);

  const activeAccounts = users.filter((u) => u.isActive);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const result = await authenticateAsync(email, password, rememberMe);
    setLoading(false);

    if (!result.ok) {
      setError(result.error);
      return;
    }

    const { user } = result;
    pushToast({
      title: `Selamat datang, ${user.name}`,
      description:
        user.role === "ADMIN"
          ? "Sesi Administrator aktif."
          : "Sesi Petugas Instansi aktif.",
      variant: "success",
    });

    if (
      redirectTo &&
      ((user.role === "ADMIN" &&
        (redirectTo.startsWith("/admin") ||
          redirectTo.startsWith("/officer/tickets/"))) ||
        (user.role === "OFFICER" && redirectTo.startsWith("/officer")))
    ) {
      onNavigate(redirectTo);
    } else {
      onNavigate(user.role === "ADMIN" ? "/admin" : "/officer");
    }
  };

  const handleResetPasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setResetError(null);
    const res = requestPasswordReset(resetEmail);
    if (!res.ok) {
      setResetError(res.error);
      return;
    }
    setForgotOpen(false);
    pushToast({
      title: "Permintaan reset password tercatat",
      description: `Instruksi pemulihan dikirim ke ${res.user.email}.`,
      variant: "success",
    });
    setResetEmail("");
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
      <button
        type="button"
        onClick={() => onNavigate("/")}
        className="mb-6 inline-flex items-center gap-1.5 text-xs font-semibold text-[#293A80] hover:underline cursor-pointer"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        Kembali ke Beranda
      </button>

      <div className="grid overflow-hidden rounded-2xl border border-[#DCE3F1] bg-white lg:grid-cols-12">
        {/* Left Institutional Column */}
        <div className="relative hidden flex-col justify-between overflow-hidden bg-[#14213D] p-10 text-white lg:col-span-5 lg:flex">
          <div className="absolute inset-0">
            <ResilientImage
              src={HERO_IMAGE}
              alt="Gedung pelayanan publik CIVITAS"
              className="h-full w-full object-cover opacity-20"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-b from-[#14213D]/94 via-[#14213D]/88 to-[#14213D]/96"
            />
          </div>

          <div className="relative space-y-4">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#FCA311]">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>Akses Resmi Staf CIVITAS</span>
            </div>
            <h1 className="font-display text-3xl font-bold leading-tight text-white">
              Portal Kerja Petugas &amp; Admin
            </h1>
            <p className="text-sm leading-relaxed text-[#C6D4F0]">
              Kelola laporan warga, jaga ketepatan SLA secara langsung, dan
              verifikasi rantai Audit Trail SHA-256.
            </p>
          </div>

          <ul className="relative space-y-3 border-t border-white/15 pt-6 text-xs text-[#D8E2F6]">
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#FCA311]" />
              <span>Seluruh aksi disegel otomatis dalam Audit Trail SHA-256</span>
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#FCA311]" />
              <span>Hak akses rute dibatasi sesuai peran dan instansi</span>
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#FCA311]" />
              <span>Warga dapat melapor dan melacak tanpa perlu login</span>
            </li>
          </ul>
        </div>

        {/* Right Form Column */}
        <div className="p-7 sm:p-10 lg:col-span-7 lg:p-12">
          <div className="mx-auto max-w-md space-y-6">
            <div>
              <p className="text-xs font-semibold text-[#14213D]/70">
                Autentikasi Staf Instansi
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold text-[#14213D]">
                Login Petugas &amp; Admin
              </h2>
              <p className="mt-1 text-sm text-[#4C5775]">
                Masuk menggunakan email kedinasan dan password akun yang terdaftar.
              </p>
            </div>

            {redirectTo && (
              <div className="flex items-center gap-2 rounded-xl border border-[#14213D]/20 bg-[#14213D]/5 px-4 py-2.5 text-xs text-[#14213D]">
                <Lock className="h-3.5 w-3.5 shrink-0" />
                <span>
                  Login diperlukan untuk mengakses{" "}
                  <span className="font-mono font-semibold">{redirectTo}</span>.
                </span>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="flex items-center gap-2.5 rounded-xl border border-[#C0392B]/30 bg-[#FEF3F2] px-4 py-3 text-xs font-medium text-[#C0392B]"
              >
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="l-email"
                  className="block text-sm font-semibold text-[#14213D]"
                >
                  Email Kedinasan
                </label>
                <input
                  id="l-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="nama@civitas.go.id"
                  className="mt-1.5 h-11 w-full rounded-lg border border-[#DCE3F1] bg-[#F6F8FC] px-3.5 text-sm text-[#14213D] focus:border-[#14213D] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="l-pass"
                  className="block text-sm font-semibold text-[#14213D]"
                >
                  Password
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="l-pass"
                    type={showPass ? "text" : "password"}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="Masukkan password akun"
                    className="h-11 w-full rounded-lg border border-[#DCE3F1] bg-[#F6F8FC] pl-3.5 pr-11 text-sm text-[#14213D] focus:border-[#14213D] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    aria-label={showPass ? "Sembunyikan password" : "Tampilkan password"}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1.5 text-[#4C5775] hover:text-[#14213D] cursor-pointer"
                  >
                    {showPass ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs">
                <label className="inline-flex items-center gap-2 text-[#4C5775] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 accent-[#14213D]"
                  />
                  Tetap masuk di perangkat ini
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setResetEmail(email);
                    setResetError(null);
                    setForgotOpen(true);
                  }}
                  className="font-semibold text-[#14213D] hover:underline cursor-pointer"
                >
                  Lupa password?
                </button>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#14213D] text-sm font-semibold text-white hover:bg-[#000000] disabled:opacity-70 cursor-pointer"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <LogIn className="h-4 w-4" />
                )}
                Masuk ke Portal
              </button>
            </form>

            {/* Collapsible Staff Credentials Reference for Testing / Onboarding */}
            <div className="border-t border-[#EDF1F8] pt-4">
              <button
                type="button"
                onClick={() => setShowStaffDirectory((v) => !v)}
                className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-xs font-semibold text-[#4C5775] hover:bg-[#F6F8FC] hover:text-[#14213D] cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5">
                  <KeyRound className="h-3.5 w-3.5" />
                  Daftar Akun Staf Terdaftar (Kredensial Awal)
                </span>
                {showStaffDirectory ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </button>

              {showStaffDirectory && (
                <div className="mt-2.5 space-y-2 rounded-xl border border-[#E5E5E5] bg-[#F6F8FC] p-3 text-xs">
                  <p className="text-[11px] text-[#4C5775]">
                    Password awal standar:{" "}
                    <code className="rounded bg-white px-1.5 py-0.5 font-mono font-bold text-[#14213D]">
                      {DEFAULT_INITIAL_STAFF_PASSWORD}
                    </code>{" "}
                    (klik akun untuk mengisi kolom login).
                  </p>
                  <div className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
                    {activeAccounts.map((u) => {
                      const ag = agencies.find((a) => a.id === u.agencyId);
                      return (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => {
                            setEmail(u.email);
                            setPassword(DEFAULT_INITIAL_STAFF_PASSWORD);
                            setError(null);
                          }}
                          className="flex w-full items-center justify-between gap-2 rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-left transition-colors hover:border-[#14213D] cursor-pointer"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-[#14213D]">
                              {u.name}
                            </p>
                            <p className="truncate font-mono text-[11px] text-[#4C5775]">
                              {u.email}
                            </p>
                          </div>
                          <span
                            className={`shrink-0 rounded px-2 py-0.5 font-mono text-[10px] font-bold ${
                              u.role === "ADMIN"
                                ? "bg-[#14213D] text-white"
                                : "bg-[#E5E5E5] text-[#14213D]"
                            }`}
                          >
                            {u.role === "ADMIN" ? "ADMIN" : ag?.code || "OFFICER"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between rounded-xl bg-[#F6F8FC] px-4 py-3 text-xs text-[#4C5775]">
              <span className="inline-flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 text-[#14213D]" />
                Melapor sebagai warga?
              </span>
              <button
                type="button"
                onClick={() => onNavigate("/report")}
                className="font-semibold text-[#14213D] hover:underline cursor-pointer"
              >
                Lapor Tanpa Login →
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Forgot Password Modal */}
      {forgotOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#14213D]/55 p-4 backdrop-blur-xs"
        >
          <form
            onSubmit={handleResetPasswordSubmit}
            className="w-full max-w-md rounded-2xl border border-[#DCE3F1] bg-white p-6 shadow-xl space-y-4"
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-display text-lg font-bold text-[#14213D]">
                  Pemulihan Password Staf
                </h3>
                <p className="mt-1 text-xs text-[#4C5775]">
                  Masukkan email kedinasan terdaftar untuk memverifikasi akun
                  dan menerima tautan reset password.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setForgotOpen(false)}
                aria-label="Tutup dialog"
                className="rounded p-1 text-[#7A86A3] hover:bg-[#F6F8FC] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {resetError && (
              <p className="rounded-lg bg-[#FEF3F2] px-3 py-2 text-xs font-medium text-[#C0392B]">
                {resetError}
              </p>
            )}

            <input
              type="email"
              required
              value={resetEmail}
              onChange={(e) => {
                setResetEmail(e.target.value);
                if (resetError) setResetError(null);
              }}
              placeholder="nama@civitas.go.id"
              className="h-11 w-full rounded-lg border border-[#DCE3F1] bg-[#F6F8FC] px-3.5 text-sm text-[#14213D] focus:border-[#14213D] focus:bg-white focus:outline-none"
            />

            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setForgotOpen(false)}
                className="min-h-[40px] rounded-lg border border-[#DCE3F1] px-4 py-2 text-xs font-semibold text-[#14213D] cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="min-h-[40px] rounded-lg bg-[#14213D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#000000] cursor-pointer"
              >
                Verifikasi &amp; Kirim
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
