import React, { useEffect, useRef, useState } from "react";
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
  X,
} from "lucide-react";
import { CivitasLogo } from "../../components/CivitasLogo";
import { useCivitas } from "../../context/CivitasContext";
import { API_BASE_URL } from "../../services/apiClient";
import { DEFAULT_INITIAL_STAFF_PASSWORD } from "../../services/authService";
import { RecaptchaWidget } from "../../components/RecaptchaWidget";

const INK = {
  black: "#05080F",
  deep: "#0A132A",
  body: "#0E1B39",
  mid: "#16264A",
  edge: "#26406F",
  line: "#33507F",
  mist: "#E5E5E5",
  amber: "#FCA311",
};

const LOGIN_CSS = `
.civitas-login {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  background: #0A132A;
  min-height: 100svh;
  display: flex;
  flex-direction: column;
}
.civitas-login button, .civitas-login input {
  transition: background-color 150ms ease, color 150ms ease, border-color 150ms ease, box-shadow 150ms ease;
}
.login-white-wave {
  position: absolute;
  top: 0;
  left: 0;
  z-index: 1;
  width: clamp(840px, 68vw, 1100px);
  height: clamp(780px, 90%, 960px);
  pointer-events: none;
}
.login-main {
  position: relative;
  z-index: 10;
  flex: 1;
  display: flex;
  align-items: center;
  width: 100%;
  padding: 56px clamp(24px, 4vw, 56px) 136px;
}
.login-panel-shape {
  position: relative;
  width: 100%;
  max-width: 1320px;
  margin: 0 auto;
  padding-left: clamp(72px, 13vw, 210px);
}
.login-form-content {
  width: clamp(320px, 31vw, 415px);
  max-width: 100%;
  min-width: 0;
  overflow-wrap: anywhere;
}
.login-submit { position: relative; }
.civ-star { opacity: .5; }
.login-scene { opacity: .96; }
.login-form-content input { min-width: 0; }

@media (min-width: 1024px) and (max-height: 850px) {
  .login-main { padding-top: 36px; padding-bottom: 104px; }
  .login-form-content form > div + div { margin-top: 14px; }
  .login-form-content input:not([type="checkbox"]) { height: 42px; }
  .login-form-content .login-submit { height: 44px; }
}

@media (max-width: 1023px) {
  .login-white-wave { display: none; }
  .login-main {
    padding: 72px 24px 96px;
  }
  .login-panel-shape {
    width: 100%;
    max-width: 520px;
    padding: 36px 36px 44px;
    background: #FFFFFF;
    border-radius: 32px 32px 96px 32px;
    box-shadow: 0 24px 60px rgba(5, 8, 15, 0.45);
  }
  .login-form-content {
    width: 100%;
    max-width: 420px;
    margin: 0 auto;
  }
  .login-scene { opacity: .6; }
}

@media (max-width: 480px) {
  .login-main { padding: 64px 16px 80px; }
  .login-panel-shape {
    padding: 28px 22px 36px;
    border-radius: 24px 24px 64px 24px;
  }
  .login-form-content h1 { font-size: 24px; }
  .login-form-content h1 span { font-size: 29px; }
  .login-form-content p { font-size: 13px; }
  .login-form-content form { margin-top: 20px; }
  .login-form-content form > .flex { flex-wrap: wrap; row-gap: 10px; }
  .login-form-content > .mt-5 { flex-wrap: wrap; row-gap: 10px; }
  .login-form-content > .mt-5 > button { margin-left: auto; }
}
`;

const SCENE_STARS: Array<[number, number, number]> = [
  [920, 96, 2.2],
  [1035, 64, 1.8],
  [1140, 134, 2.1],
  [1240, 82, 1.6],
  [1355, 142, 2.3],
  [1455, 76, 1.7],
  [1535, 158, 2.0],
  [830, 148, 1.6],
  [1285, 185, 1.5],
];

function TrafficArt({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1600 900"
      preserveAspectRatio="xMidYMax slice"
      className={className}
    >
      <defs>
        <radialGradient id="civ-lamp-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={INK.amber} stopOpacity="0.48" />
          <stop offset="55%" stopColor={INK.amber} stopOpacity="0.12" />
          <stop offset="100%" stopColor={INK.amber} stopOpacity="0" />
        </radialGradient>
        <radialGradient id="civ-horizon-glow" cx="50%" cy="100%" r="70%">
          <stop offset="0%" stopColor={INK.amber} stopOpacity="0.16" />
          <stop offset="100%" stopColor={INK.amber} stopOpacity="0" />
        </radialGradient>
      </defs>

      <ellipse cx="1210" cy="560" rx="520" ry="300" fill="url(#civ-horizon-glow)" />
      <circle cx="1250" cy="296" r="150" fill="url(#civ-lamp-glow)" />
      <circle cx="810" cy="340" r="110" fill="url(#civ-lamp-glow)" />

      <g fill={INK.mist}>
        {SCENE_STARS.map(([x, y, r]) => (
          <circle key={`s${x}`} className="civ-star" cx={x} cy={y} r={r} />
        ))}
      </g>

      {/* FAR PLANE — Siluet gedung kota & jendela menyala */}
      <g>
        <rect x="700" y="520" width="900" height="104" fill={INK.mid} opacity="0.35" />
        <path
          d="M730 620 V474 h92 v146 M832 620 V504 h74 v116 M918 620 V438 h106 v182 M1036 620 V494 h70 v126 M1120 620 V454 h94 v166"
          fill={INK.body}
        />
        <path
          d="M730 620 V474 h92 M918 620 V438 h106 M1120 620 V454 h94"
          fill="none"
          stroke={INK.mist}
          strokeWidth="2"
          opacity="0.12"
        />
        <path
          d="M1228 620 V470 h84 v150 M1324 620 V512 h78 v108 M1414 620 V440 h110 v180 M1534 620 V498 h66 v122"
          fill={INK.body}
        />
        <path
          d="M968 438 v-28 h24 v28 M1452 440 v-26 h26 v26 M770 474 h28 v-18 h-28 Z"
          fill={INK.deep}
        />
        <path
          d="M1096 494 v-32 M1108 494 v-20"
          stroke={INK.edge}
          strokeWidth="4"
          strokeLinecap="round"
        />
        <g fill={INK.amber} opacity="0.62">
          <rect x="746" y="496" width="13" height="11" rx="2" />
          <rect x="774" y="496" width="13" height="11" rx="2" />
          <rect x="746" y="526" width="13" height="11" rx="2" />
          <rect x="938" y="472" width="14" height="12" rx="2" />
          <rect x="968" y="472" width="14" height="12" rx="2" />
          <rect x="996" y="508" width="14" height="12" rx="2" />
          <rect x="1140" y="486" width="14" height="12" rx="2" />
          <rect x="1168" y="520" width="14" height="12" rx="2" />
          <rect x="1436" y="474" width="14" height="12" rx="2" />
          <rect x="1466" y="510" width="14" height="12" rx="2" />
          <rect x="1496" y="474" width="14" height="12" rx="2" />
        </g>
      </g>

      {/* MID PLANE — Jalan perspektif & marka amber */}
      <g>
        <path
          d="M0 900 V668 C 440 628, 1020 610, 1600 596 V900 Z"
          fill={INK.mid}
        />
        <path
          d="M0 900 V668 C 440 628, 1020 610, 1600 596"
          fill="none"
          stroke={INK.mist}
          strokeWidth="2"
          opacity="0.1"
        />
        <path d="M840 900 L1030 604 L1180 604 L1600 900 Z" fill={INK.body} />
        <path
          d="M866 900 L1044 608"
          stroke={INK.mist}
          strokeWidth="3"
          opacity="0.16"
          fill="none"
        />
        <path
          d="M1566 900 L1168 608"
          stroke={INK.mist}
          strokeWidth="3"
          opacity="0.16"
          fill="none"
        />
        <path
          d="M720 900 L940 620 L1030 620 L1020 900 Z"
          fill={INK.amber}
          opacity="0.05"
        />
        <g fill={INK.amber}>
          {[
            [1106, 606, 5, 14],
            [1112, 632, 7, 20],
            [1120, 666, 9, 26],
            [1130, 710, 12, 34],
            [1142, 766, 15, 44],
            [1158, 836, 19, 56],
          ].map(([x, y, w, h]) => (
            <rect key={`m${x}`} x={x} y={y} width={w} height={h} rx={w / 2.4} />
          ))}
        </g>
      </g>

      {/* NEAR PLANE — Tiang kabel, lampu lalu lintas, rambu, mobil, trotoar */}
      <g>
        <g fill={INK.edge}>
          <path d="M754 900 V214 q0 -13 13 -13 t13 13 V900 Z" />
          <rect x="700" y="252" width="134" height="13" rx="6" />
          <rect x="714" y="300" width="106" height="11" rx="5" />
          <path d="M1325 616 V330 q0 -11 11 -11 t11 11 V616 Z" />
          <rect x="1283" y="360" width="106" height="11" rx="5" />
        </g>
        <g fill={INK.line}>
          <rect x="716" y="236" width="10" height="18" rx="3" />
          <rect x="812" y="236" width="10" height="18" rx="3" />
          <rect x="1297" y="346" width="9" height="15" rx="3" />
        </g>
        <g fill="none" stroke={INK.mist} strokeWidth="5" strokeLinecap="round">
          <path d="M722 254 C 940 416, 1170 406, 1365 296" opacity="0.6" />
          <path d="M818 258 C 1010 410, 1220 396, 1455 262" opacity="0.4" />
          <path d="M520 194 C 610 322, 670 302, 716 252" opacity="0.3" />
        </g>

        {/* Lampu lalu lintas */}
        <g>
          <path d="M1226 616 V470 q0 -12 12 -12 t12 12 V616 Z" fill={INK.edge} />
          <rect x="1174" y="206" width="132" height="200" rx="26" fill={INK.mid} />
          <rect x="1188" y="220" width="104" height="172" rx="18" fill={INK.deep} />
          <circle cx="1240" cy="256" r="24" fill={INK.body} />
          <circle cx="1240" cy="306" r="24" fill={INK.amber} />
          <circle cx="1240" cy="306" r="42" fill={INK.amber} opacity="0.18" />
          <circle cx="1240" cy="356" r="24" fill={INK.body} />
          <path d="M1192 232 h96 v-12 h-96 Z" fill={INK.edge} />
          <path d="M1192 380 h96 v12 h-96 Z" fill={INK.edge} />
        </g>

        {/* Rambu */}
        <g>
          <rect x="1008" y="596" width="9" height="104" rx="4" fill={INK.edge} />
          <circle
            cx="1012"
            cy="566"
            r="34"
            fill={INK.mid}
            stroke={INK.mist}
            strokeWidth="5"
            opacity="0.92"
          />
          <path d="M1012 550 l14 22 h-28 Z" fill={INK.amber} />
          <rect x="1442" y="604" width="9" height="96" rx="4" fill={INK.edge} />
          <path
            d="M1446 542 L1490 618 L1402 618 Z"
            fill={INK.mid}
            stroke={INK.amber}
            strokeWidth="5"
            strokeLinejoin="round"
          />
          <rect x="1442" y="572" width="8" height="24" rx="4" fill={INK.amber} />
        </g>

        {/* Lampu penerangan jalan */}
        <g>
          <path
            d="M740 900 V352 q0 -16 16 -16 h44"
            fill="none"
            stroke={INK.edge}
            strokeWidth="18"
            strokeLinecap="round"
          />
          <path d="M784 322 h66 l-14 30 h-38 Z" fill={INK.mid} />
          <circle cx="817" cy="358" r="10" fill={INK.amber} />
          <circle cx="817" cy="358" r="44" fill={INK.amber} opacity="0.12" />
          <path d="M817 366 L950 640 L684 640 Z" fill={INK.amber} opacity="0.06" />
        </g>

        {/* Mobil */}
        <g>
          <ellipse cx="1156" cy="818" rx="92" ry="13" fill={INK.black} opacity="0.55" />
          <circle cx="1156" cy="772" r="64" fill={INK.amber} opacity="0.08" />
          <path
            d="M1082 792 q0 -34 34 -38 l16 -22 q6 -8 18 -8 h52 q12 0 18 8 l16 22 q34 4 34 38 v10 q0 10 -12 10 h-164 q-12 0 -12 -10 Z"
            fill={INK.mid}
          />
          <path
            d="M1134 736 h44 q8 0 10 8 l6 16 h-82 l6 -16 q2 -8 10 -8 Z"
            fill={INK.edge}
            opacity="0.9"
          />
          <circle cx="1114" cy="802" r="15" fill={INK.black} />
          <circle cx="1198" cy="802" r="15" fill={INK.black} />
          <circle cx="1114" cy="802" r="5" fill={INK.line} />
          <circle cx="1198" cy="802" r="5" fill={INK.line} />
          <rect x="1090" y="766" width="26" height="13" rx="6" fill={INK.amber} />
          <rect x="1196" y="766" width="26" height="13" rx="6" fill={INK.amber} />
          <rect x="1138" y="778" width="36" height="12" rx="3" fill={INK.mist} opacity="0.7" />
        </g>

        {/* Trotoar gelap penuh di bawah agar menyambung mulus dengan footer */}
        <path
          d="M0 900 V818 C 420 792, 940 802, 1600 786 V900 Z"
          fill={INK.deep}
        />
        <path
          d="M0 818 C 420 792, 940 802, 1600 786"
          fill="none"
          stroke={INK.mist}
          strokeWidth="3"
          opacity="0.14"
        />
        <g fill={INK.amber} opacity="0.55">
          <rect x="140" y="838" width="44" height="8" rx="4" />
          <rect x="240" y="832" width="44" height="8" rx="4" />
          <rect x="340" y="827" width="44" height="8" rx="4" />
        </g>
        <g fill={INK.amber} opacity="0.4">
          <rect x="1270" y="700" width="74" height="10" rx="5" />
          <rect x="1372" y="682" width="56" height="9" rx="4.5" />
        </g>
        <g>
          <path d="M1480 812 l22 -78 h14 l22 78 Z" fill={INK.amber} opacity="0.78" />
          <rect x="1476" y="808" width="66" height="12" rx="6" fill={INK.amber} opacity="0.58" />
          <path d="M1488 774 h40 l4 -16 h-48 Z" fill={INK.mist} opacity="0.5" />
          <path d="M1552 826 l16 -54 h10 l16 54 Z" fill={INK.amber} opacity="0.62" />
          <rect x="1549" y="822" width="48" height="10" rx="5" fill={INK.amber} opacity="0.46" />
        </g>
      </g>
    </svg>
  );
}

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
  const [errorCount, setErrorCount] = useState(0);
  const [emailTouched, setEmailTouched] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [showStaffDirectory, setShowStaffDirectory] = useState(false);
  const submitBtnRef = useRef<HTMLButtonElement>(null);

  const [recaptchaSiteKey, setRecaptchaSiteKey] = useState<string>(
    () => (import.meta.env.VITE_RECAPTCHA_SITE_KEY as string | undefined)?.trim() || "",
  );
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaResetKey, setCaptchaResetKey] = useState(0);

  useEffect(() => {
    let active = true;
    const endpoint = `${API_BASE_URL || "/api/fe"}/auth/captcha-config`;
    fetch(endpoint)
      .then((res) => (res.ok ? res.json() : null))
      .then((cfg: { enabled?: boolean; siteKey?: string } | null) => {
        if (active && cfg?.enabled && cfg.siteKey) {
          setRecaptchaSiteKey(cfg.siteKey);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetError, setResetError] = useState<string | null>(null);

  useEffect(() => {
    if (!forgotOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setForgotOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [forgotOpen]);

  const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const showEmailHint = emailTouched && email.trim().length > 0 && !isEmailValid;

  const activeAccounts = users.filter((u) => u.isActive);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailTouched(true);
    setError(null);

    if (recaptchaSiteKey && !captchaToken) {
      setError("Harap selesaikan verifikasi reCAPTCHA terlebih dahulu.");
      setErrorCount((c) => c + 1);
      return;
    }

    setLoading(true);

    const result = await authenticateAsync(
      email,
      password,
      rememberMe,
      captchaToken || undefined,
    );
    setLoading(false);

    if (!result.ok) {
      setError(result.error);
      setErrorCount((c) => c + 1);
      if (recaptchaSiteKey) {
        setCaptchaToken("");
        setCaptchaResetKey((k) => k + 1);
      }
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
    <div className="civitas-login">
      <style>{LOGIN_CSS}</style>

      {/* Latar langit malam navy */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[linear-gradient(150deg,#14213D_0%,#101B38_42%,#0A1226_74%,#070D1D_100%)]"
      />

      {/* Lingkaran transparan & tekstur titik halus */}
      <div aria-hidden="true" className="absolute inset-0 overflow-hidden">
        <div className="absolute -right-24 top-[8%] h-[460px] w-[460px] rounded-full bg-white/8 sm:h-[560px] sm:w-[560px]" />
        <div className="absolute -bottom-36 left-[38%] h-[420px] w-[420px] rounded-full bg-[#FCA311]/10" />
        <svg className="absolute inset-0 h-full w-full">
          <defs>
            <pattern
              id="civitas-login-dots"
              width="28"
              height="28"
              patternUnits="userSpaceOnUse"
            >
              <circle cx="2" cy="2" r="1.2" fill="#E5E5E5" />
            </pattern>
          </defs>
          <rect
            width="100%"
            height="100%"
            fill="url(#civitas-login-dots)"
            opacity="0.06"
          />
        </svg>
      </div>

      {/* Ilustrasi kota & lalu lintas malam */}
      <TrafficArt className="login-scene pointer-events-none absolute inset-0 h-full w-full" />

      {/* Lengkungan wave putih organik menempel di kiri atas tanpa memotong bagian bawah */}
      <svg
        aria-hidden="true"
        className="login-white-wave"
        viewBox="0 0 1000 1000"
        preserveAspectRatio="none"
      >
        <path
          d="M 0 0 L 895 0 C 835 120, 965 265, 920 445 C 865 655, 650 865, 355 880 C 175 888, 120 745, 72 645 C 32 560, 0 515, 0 435 Z"
          fill="#FFFFFF"
        />
      </svg>

      {/* Tombol kembali minimalis tanpa navbar */}
      <button
        type="button"
        onClick={() => onNavigate("/")}
        className="fixed right-4 top-4 z-30 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#14213D]/65 px-3.5 py-2 text-[11px] font-semibold text-[#E5E5E5] hover:border-white/35 hover:bg-[#14213D] hover:text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5E5E5] sm:right-6 sm:top-6 sm:text-xs"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        Beranda
      </button>

      <main className="login-main">
        <section
          aria-label="Formulir masuk staf"
          className="login-panel-shape text-[#14213D]"
        >
          <div className="login-form-content">
            {/* Identitas brand menyatu di dalam area form */}
            <div className="flex items-center gap-2.5">
              <CivitasLogo size={40} />
              <span className="text-[11px] font-bold uppercase tracking-[0.24em] text-[#14213D]/65">
                Civitas
              </span>
            </div>

            <div className="mt-6">
              <h1 className="font-display text-[26px] font-semibold leading-[1.18] text-[#14213D]/65 sm:text-[30px]">
                Selamat datang di
                <span className="mt-0.5 block text-[31px] font-extrabold tracking-tight text-[#14213D] sm:text-[36px]">
                  CIVITAS
                </span>
              </h1>
              <p className="mt-2.5 text-[14px] leading-relaxed text-[#14213D]/75">
                Masuk untuk mengelola laporan warga, SLA, dan Audit Trail.
              </p>
            </div>

            {redirectTo && (
              <div className="mt-5 flex items-center gap-2 rounded-xl border border-[#14213D]/15 bg-[#E5E5E5] px-3.5 py-2.5 text-xs text-[#14213D]">
                <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  Login diperlukan untuk mengakses{" "}
                  <span className="font-mono font-semibold">{redirectTo}</span>.
                </span>
              </div>
            )}

            {error && (
              <div
                key={errorCount}
                role="alert"
                className="cv-shake mt-5 flex items-center gap-2.5 rounded-xl border-l-4 border-[#DC2626] bg-[#FEF2F2] px-4 py-3 text-xs font-semibold text-[#991B1B]"
              >
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="l-email"
                  className="block font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#14213D]/75"
                >
                  Email
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="l-email"
                    type="email"
                    required
                    autoFocus
                    autoComplete="email"
                    value={email}
                    onBlur={() => setEmailTouched(true)}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="nama@civitas.go.id"
                    className={`h-11 w-full rounded-xl border bg-[#E5E5E5]/45 pl-4 pr-10 text-sm text-[#14213D] placeholder:text-[#14213D]/55 focus:bg-white focus:outline-none focus-visible:ring-2 ${
                      showEmailHint
                        ? "border-[#DC2626] focus:border-[#DC2626] focus-visible:ring-[#DC2626]/40"
                        : "border-[#E5E5E5] focus:border-[#14213D] focus-visible:ring-[#14213D]/70"
                    }`}
                  />
                  {isEmailValid && (
                    <CheckCircle2
                      className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-600"
                      aria-hidden="true"
                    />
                  )}
                </div>
                {showEmailHint && (
                  <p className="mt-1 text-[11px] font-medium text-[#DC2626]">
                    Format email belum valid (contoh: nama@civitas.go.id)
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="l-pass"
                  className="block font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#14213D]/75"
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
                    onKeyUp={(e) =>
                      setCapsLockOn(Boolean(e.getModifierState?.("CapsLock")))
                    }
                    onKeyDown={(e) =>
                      setCapsLockOn(Boolean(e.getModifierState?.("CapsLock")))
                    }
                    onBlur={() => setCapsLockOn(false)}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="Password akun staf"
                    className="h-11 w-full rounded-xl border border-[#E5E5E5] bg-[#E5E5E5]/45 pl-4 pr-12 text-sm text-[#14213D] placeholder:text-[#14213D]/55 focus:border-[#14213D] focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D]/70"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    aria-label={
                      showPass ? "Sembunyikan password" : "Tampilkan password"
                    }
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-[#14213D]/70 hover:bg-[#E5E5E5] hover:text-[#14213D] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D]/70"
                  >
                    {showPass ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                {capsLockOn && (
                  <p className="mt-1.5 inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-200">
                    Caps Lock aktif
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between gap-3 text-xs">
                <label className="inline-flex items-center gap-2 text-[#14213D]/75 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 accent-[#14213D]"
                  />
                  Tetap masuk
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setResetEmail(email);
                    setResetError(null);
                    setForgotOpen(true);
                  }}
                  className="rounded text-[12px] font-semibold text-[#14213D] underline decoration-[#14213D]/30 underline-offset-4 hover:decoration-[#FCA311] hover:decoration-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D]/70"
                >
                  Lupa password?
                </button>
              </div>

              {recaptchaSiteKey && (
                <div className="pt-1">
                  <RecaptchaWidget
                    siteKey={recaptchaSiteKey}
                    onVerify={(token) => {
                      setCaptchaToken(token);
                      if (error) setError(null);
                    }}
                    onExpire={() => setCaptchaToken("")}
                    resetKey={captchaResetKey}
                  />
                </div>
              )}

              <button
                ref={submitBtnRef}
                type="submit"
                disabled={loading || (Boolean(recaptchaSiteKey) && !captchaToken)}
                className="login-submit inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#FCA311] text-sm font-bold tracking-wide text-[#14213D] hover:bg-[#14213D] hover:text-white active:scale-[0.99] disabled:opacity-70 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D] focus-visible:ring-offset-2"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Memproses...
                  </>
                ) : (
                  <>
                    <LogIn className="h-4 w-4" aria-hidden="true" />
                    Masuk
                  </>
                )}
              </button>
            </form>

            {/* Daftar Kredensial Staf */}
            <div className="mt-6 border-t border-[#E5E5E5] pt-4">
              <button
                type="button"
                onClick={() => setShowStaffDirectory((v) => !v)}
                aria-expanded={showStaffDirectory}
                className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-[12px] font-semibold text-[#14213D]/75 hover:bg-[#E5E5E5]/60 hover:text-[#14213D] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D]/70"
              >
                <span className="inline-flex items-center gap-1.5">
                  <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                  Daftar Akun Staf Terdaftar (Kredensial Awal)
                </span>
                {showStaffDirectory ? (
                  <ChevronUp className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-4 w-4" aria-hidden="true" />
                )}
              </button>

              {showStaffDirectory && (
                <div className="mt-2 space-y-2 rounded-xl border border-[#E5E5E5] bg-[#E5E5E5]/45 p-3 text-xs">
                  <p className="text-[11px] text-[#14213D]/75">
                    Password awal standar:{" "}
                    <code className="rounded bg-white px-1.5 py-0.5 font-mono font-bold text-[#14213D]">
                      {DEFAULT_INITIAL_STAFF_PASSWORD}
                    </code>{" "}
                    (klik akun untuk mengisi kolom login).
                  </p>
                  <div className="max-h-36 space-y-1.5 overflow-y-auto pr-1">
                    {activeAccounts.map((u) => {
                      const ag = agencies.find((a) => a.id === u.agencyId);
                      return (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => {
                            setEmail(u.email);
                            setPassword(DEFAULT_INITIAL_STAFF_PASSWORD);
                            setEmailTouched(false);
                            setError(null);
                            setShowStaffDirectory(false);
                            submitBtnRef.current?.focus();
                          }}
                          className="flex w-full items-center justify-between gap-2 rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-left hover:border-[#14213D] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D]/70"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-[#14213D]">
                              {u.name}
                            </p>
                            <p className="truncate font-mono text-[11px] text-[#14213D]/70">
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

            <div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-[#E5E5E5]/80 px-4 py-3 text-xs text-[#14213D]/80">
              <span className="inline-flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 text-[#14213D]" aria-hidden="true" />
                Melapor sebagai warga?
              </span>
              <button
                type="button"
                onClick={() => onNavigate("/report")}
                className="rounded text-[12px] font-semibold text-[#14213D] underline decoration-[#14213D]/30 underline-offset-4 hover:decoration-[#FCA311] hover:decoration-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D]/70"
              >
                Lapor Tanpa Login →
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Modal Lupa Password */}
      {forgotOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Pemulihan password staf"
          onClick={() => setForgotOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#14213D]/60 p-4 backdrop-blur-xs"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleResetPasswordSubmit}
            className="cv-page-enter w-full max-w-md space-y-4 rounded-2xl border border-[#E5E5E5] bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[#14213D]">
                  Pemulihan Password Staf
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#14213D]/70">
                  Masukkan email kedinasan terdaftar untuk memverifikasi akun
                  dan menerima tautan reset password.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setForgotOpen(false)}
                aria-label="Tutup dialog"
                className="rounded p-1 text-[#14213D]/60 hover:bg-[#E5E5E5] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D]/70"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {resetError && (
              <p
                role="alert"
                className="rounded-lg border-l-4 border-[#14213D] bg-[#E5E5E5] px-3 py-2 text-xs font-semibold text-black"
              >
                {resetError}
              </p>
            )}

            <label htmlFor="reset-email" className="sr-only">
              Email kedinasan
            </label>
            <input
              id="reset-email"
              type="email"
              required
              value={resetEmail}
              onChange={(e) => {
                setResetEmail(e.target.value);
                if (resetError) setResetError(null);
              }}
              placeholder="nama@civitas.go.id"
              className="h-12 w-full rounded-xl border border-[#E5E5E5] bg-[#E5E5E5]/40 px-4 text-sm text-[#14213D] focus:border-[#14213D] focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D]/70"
            />

            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setForgotOpen(false)}
                className="min-h-[44px] rounded-lg border border-[#E5E5E5] px-4 py-2 text-xs font-semibold text-[#14213D] hover:bg-[#E5E5E5] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D]/70"
              >
                Batal
              </button>
              <button
                type="submit"
                className="login-submit min-h-[44px] rounded-lg bg-[#FCA311] px-5 py-2 text-xs font-bold text-[#14213D] hover:bg-[#14213D] hover:text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D]/70 focus-visible:ring-offset-2"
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