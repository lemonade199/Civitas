import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  BarChart3,
  Box,
  Building2,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  FilePlus2,
  HardHat,
  HeartHandshake,
  Leaf,
  Lightbulb,
  Pause,
  Play,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { useCivitas } from "../../context/CivitasContext";
import { getSlaMetrics } from "../../lib/sla";
import { HERO_IMAGE, STREETLIGHT_IMAGE } from "../../data/seedData";
import { ResilientImage } from "../../components/ResilientImage";

const SLIDE_MS = 7000;

const LP_STAGES = [
  {
    code: "01",
    label: "Kirim Laporan",
    kicker: "Langkah 01 · Kirim Laporan",
    title: ["Lapor cepat,", "tanpa login."],
    desc: "Tulis lokasi dan unggah foto bukti. Mendukung mode anonim dengan kode tiket langsung terbit.",
  },
  {
    code: "02",
    label: "Smart Triage",
    kicker: "Langkah 02 · Smart Triage",
    title: ["Otomatis ke", "instansi tepat."],
    desc: "Sistem menentukan instansi tujuan, prioritas, dan target SLA dari isi laporan Anda.",
  },
  {
    code: "03",
    label: "Penanganan & SLA",
    kicker: "Langkah 03 · Penanganan & SLA",
    title: ["Tenggat waktu", "terpantau jelas."],
    desc: "Petugas bekerja sesuai target SLA. Pengalihan instansi tidak pernah me-reset batas waktu.",
  },
  {
    code: "04",
    label: "Selesai & Audit",
    kicker: "Langkah 04 · Selesai & Audit",
    title: ["Terbukti dan", "terverifikasi."],
    desc: "Bukti kerja terbuka untuk publik dan seluruh riwayat dikunci rantai hash SHA-256.",
  },
];

const LP_FAQ = [
  {
    q: "Apakah warga perlu login untuk mengirim laporan?",
    a: "Tidak. Anda dapat melapor dan memantau progres tiket tanpa akun, termasuk memilih mode anonim agar identitas tetap terlindungi.",
    to: "/report",
    linkLabel: "Buat laporan sekarang",
  },
  {
    q: "Bagaimana instansi tujuan dan prioritas ditentukan?",
    a: "Smart Triage membaca kata kunci dan kategori laporan untuk menetapkan instansi berwenang, skor urgensi, serta target SLA secara otomatis.",
    to: "/alur",
    linkLabel: "Lihat alur 3D",
  },
  {
    q: "Apakah batas waktu SLA di-reset saat laporan dialihkan?",
    a: "Tidak pernah. Pengalihan antarinstansi wajib mencantumkan alasan tertulis dan tenggat SLA awal tetap berjalan.",
    to: "/transparency",
    linkLabel: "Buka dashboard transparansi",
  },
  {
    q: "Apa fungsi rantai hash SHA-256 pada riwayat tiket?",
    a: "Setiap perubahan status, catatan, dan bukti kerja disegel secara kriptografis agar rekam jejak penanganan tidak dapat dimanipulasi.",
    to: "/track/CIV-2026-006",
    linkLabel: "Lihat contoh audit tiket",
  },
  {
    q: "Apakah publik bisa melihat bukti penyelesaian dari petugas?",
    a: "Ya. Setelah tiket selesai, catatan penyelesaian dan foto bukti lapangan tampil terbuka pada halaman lacak tiket.",
    to: "/track",
    linkLabel: "Lacak tiket laporan",
  },
];

const fmtInt = (n: number) => new Intl.NumberFormat("id-ID").format(n);

function AgencyLineIcon({ code }: { code: string }) {
  switch (code) {
    case "DISHUB":
      return (
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="7" y="2.5" width="10" height="19" rx="2.5" />
          <circle cx="12" cy="7" r="1.6" />
          <circle cx="12" cy="12" r="1.6" />
          <circle cx="12" cy="17" r="1.6" />
        </svg>
      );
    case "DPU":
      return (
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M5 20L8.5 4h7L19 20" />
          <path d="M12 6.5v2.5" />
          <path d="M12 12v2.5" />
          <path d="M12 17.5V20" />
        </svg>
      );
    case "DLH":
      return (
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M19 4C11.5 4 6 8.5 6 16c0 1.4.2 2.7.6 3.8C8 20 9.6 20 11 20c5.5 0 9-4.5 9-11.5V4h-1Z" />
          <path d="M6 20c2.5-3.2 5.7-6.2 9.5-8.5" />
        </svg>
      );
    case "SATPOL":
      return (
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M12 3L4.5 6v5.8c0 4.8 3.2 8.9 7.5 10.2 4.3-1.3 7.5-5.4 7.5-10.2V6L12 3Z" />
          <path d="M9.5 12.2l1.8 1.8 3.4-3.6" />
        </svg>
      );
    case "DINSOS":
      return (
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M12 13.5s-4.5-2.8-4.5-6a2.6 2.6 0 0 1 4.5-1.8 2.6 2.6 0 0 1 4.5 1.8c0 3.2-4.5 6-4.5 6Z" />
          <path d="M4 16.5l3.2 2.4c1 .7 2.2 1.1 3.4 1.1h4.9a1.8 1.8 0 0 0 0-3.6h-3.8" />
          <path d="M4 14.5v5.5" />
        </svg>
      );
    default:
      return (
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="4" y="4" width="16" height="16" rx="2" />
          <path d="M9 9h6M9 13h6M9 17h4" />
        </svg>
      );
  }
}

/* ---------------- Animated Workflow Slide Visuals ---------------- */

function VisualSubmit() {
  return (
    <div className="rounded-2xl border border-[#E5E5E5] bg-white p-5 sm:p-6 shadow-[0_24px_50px_-32px_rgba(20,33,61,0.35)] space-y-3">
      <div className="flex items-center justify-between border-b border-[#E5E5E5] pb-2.5 text-sm font-bold text-[#14213D]">
        <span>Form Laporan</span>
        <span className="font-mono text-xs font-medium text-[#14213D]/65">
          Tanpa login
        </span>
      </div>

      <div>
        <span className="block text-[10px] font-bold uppercase tracking-wider text-[#14213D]/60 mb-1">
          Judul laporan
        </span>
        <div className="flex min-h-[38px] items-center overflow-hidden rounded-xl border border-[#E5E5E5] bg-[#F6F8FC] px-3 py-2 text-xs sm:text-sm font-medium text-[#14213D]">
          <span
            className="cvl-type"
            style={{ "--d": "250ms" } as React.CSSProperties}
          >
            Kabel putus menjuntai dekat tiang PJU
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div
          className="cvl-anim"
          style={{ "--d": "1950ms" } as React.CSSProperties}
        >
          <span className="block text-[10px] font-bold uppercase tracking-wider text-[#14213D]/60 mb-1">
            Lokasi
          </span>
          <div className="rounded-xl border border-[#E5E5E5] bg-[#F6F8FC] px-3 py-2 text-xs font-medium text-[#14213D]">
            Jl. Pemuda No. 55
          </div>
        </div>
        <div
          className="cvl-anim"
          style={{ "--d": "2100ms" } as React.CSSProperties}
        >
          <span className="block text-[10px] font-bold uppercase tracking-wider text-[#14213D]/60 mb-1">
            Kelurahan
          </span>
          <div className="rounded-xl border border-[#E5E5E5] bg-[#F6F8FC] px-3 py-2 text-xs font-medium text-[#14213D]">
            Sekayu
          </div>
        </div>
      </div>

      <div
        className="cvl-anim flex items-center gap-3 rounded-xl border border-dashed border-[#14213D]/25 px-3 py-2"
        style={{ "--d": "2300ms" } as React.CSSProperties}
      >
        <ResilientImage
          src={STREETLIGHT_IMAGE}
          alt="Foto bukti kabel putus"
          className="h-11 w-11 shrink-0 rounded-lg object-cover"
        />
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-bold text-[#14213D]">
            foto-bukti-kabel.jpg
          </p>
          <p className="text-[11px] text-[#14213D]/65">1 foto · 485 KB</p>
        </div>
        <span className="shrink-0 text-xs font-bold text-[#2E7D5B]">
          ✓ Terunggah
        </span>
      </div>

      <div
        className="cvl-anim flex items-center justify-between text-xs font-semibold text-[#14213D]"
        style={{ "--d": "2500ms" } as React.CSSProperties}
      >
        <span>Kirim sebagai anonim</span>
        <span
          aria-hidden="true"
          className="relative inline-block h-5 w-10 rounded-full bg-[#14213D]"
        >
          <span className="absolute right-0.5 top-0.5 h-4 w-4 rounded-full bg-white" />
        </span>
      </div>

      <div
        className="cvl-anim rounded-xl bg-[#14213D] py-2.5 text-center text-xs font-bold text-white"
        style={{ "--d": "2750ms" } as React.CSSProperties}
      >
        Kirim Laporan
      </div>

      <div
        className="cvl-anim flex items-center justify-between gap-2 rounded-xl border border-[#2E7D5B]/30 bg-[#2E7D5B]/10 px-3.5 py-2.5 text-xs font-semibold text-[#2E7D5B]"
        style={{ "--d": "3300ms" } as React.CSSProperties}
      >
        <span>Tiket terbit</span>
        <strong className="font-mono text-sm font-bold text-[#14213D]">
          CIV-2026-001
        </strong>
      </div>
    </div>
  );
}

function VisualTriage() {
  const rows = [
    { k: "Kategori", v: "Lalu Lintas & Penerangan", d: "850ms" },
    { k: "Instansi tujuan", v: "Dinas Perhubungan", d: "1100ms" },
    { k: "Target SLA", v: "4 jam (240 menit)", d: "1350ms" },
  ];

  return (
    <div className="grid gap-4 rounded-2xl border border-[#E5E5E5] bg-white p-5 sm:p-6 shadow-[0_24px_50px_-32px_rgba(20,33,61,0.35)] sm:grid-cols-2">
      <div className="flex flex-col justify-between gap-4">
        <div>
          <p
            className="cvl-anim text-xs font-bold text-[#14213D]"
            style={{ "--d": "0ms" } as React.CSSProperties}
          >
            Teks laporan
          </p>
          <p
            className="cvl-anim mt-2.5 text-sm leading-relaxed text-[#14213D]/85"
            style={{ "--d": "120ms" } as React.CSSProperties}
          >
            “Kabel{" "}
            <mark
              className="cvl-mark bg-transparent font-semibold text-[#14213D]"
              style={{ "--d": "650ms" } as React.CSSProperties}
            >
              putus
            </mark>{" "}
            menjuntai setinggi 1,5 meter di jalur motor depan kawasan
            perkantoran Jl. Pemuda.”
          </p>
        </div>

        <div
          className="cvl-anim flex flex-wrap items-center gap-2 rounded-xl bg-[#F6F8FC] px-3 py-2.5 text-xs text-[#14213D]/75"
          style={{ "--d": "1400ms" } as React.CSSProperties}
        >
          <span>Kata kunci cocok:</span>
          <strong className="text-[#14213D]">kabel putus</strong>
          <span className="rounded-full bg-[#14213D] px-2.5 py-0.5 text-[10px] font-bold text-white">
            Aturan #1
          </span>
        </div>
      </div>

      <div className="space-y-2.5 rounded-xl bg-[#F6F8FC] p-3">
        {rows.map((r) => (
          <div
            key={r.k}
            className="cvl-anim flex items-center justify-between gap-2 rounded-xl border border-[#E5E5E5] bg-white px-3 py-2.5 text-xs"
            style={{ "--d": r.d } as React.CSSProperties}
          >
            <span className="font-semibold text-[#14213D]/65">{r.k}</span>
            <strong className="text-right font-bold text-[#14213D]">
              {r.v}
            </strong>
          </div>
        ))}

        <div
          className="cvl-anim flex items-center justify-between gap-2 rounded-xl border border-[#E5E5E5] bg-white px-3 py-2.5 text-xs"
          style={{ "--d": "1600ms" } as React.CSSProperties}
        >
          <span className="font-semibold text-[#14213D]/65">Prioritas</span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#14213D] px-2.5 py-0.5 text-[11px] font-bold text-white">
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full bg-[#FCA311]"
            />
            Darurat
          </span>
        </div>

        <div
          className="cvl-anim flex items-center justify-between gap-3 rounded-xl border border-[#E5E5E5] bg-white px-3 py-2.5 text-xs"
          style={{ "--d": "1800ms" } as React.CSSProperties}
        >
          <span className="font-semibold text-[#14213D]/65">Skor urgensi</span>
          <div className="flex flex-1 items-center gap-2 max-w-[140px]">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#E5E5E5]">
              <div
                className="cvl-bar-fill h-full rounded-full bg-[#FCA311]"
                style={{ "--w": "96%", "--d": "1950ms" } as React.CSSProperties}
              />
            </div>
            <strong className="font-mono font-bold text-[#14213D] tabular-nums">
              96
            </strong>
          </div>
        </div>
      </div>
    </div>
  );
}

function VisualSla() {
  const steps = ["Baru", "Diterima", "Diproses", "Selesai"];
  return (
    <div className="rounded-2xl border border-[#E5E5E5] bg-white p-5 sm:p-6 shadow-[0_24px_50px_-32px_rgba(20,33,61,0.35)] space-y-4">
      <div
        className="cvl-anim flex items-center justify-between gap-2 text-xs"
        style={{ "--d": "0ms" } as React.CSSProperties}
      >
        <span className="font-mono font-bold text-[#14213D]">CIV-2026-001</span>
        <span className="rounded-full bg-[#14213D] px-2.5 py-0.5 text-[11px] font-bold text-white">
          Diproses
        </span>
      </div>

      <ol className="grid grid-cols-4 gap-2">
        {steps.map((label, i) => {
          const isDone = i < 2;
          const isNow = i === 2;
          return (
            <li
              key={label}
              className="cvl-anim flex flex-col items-center gap-1.5 text-center text-xs font-semibold"
              style={{ "--d": `${220 + i * 200}ms` } as React.CSSProperties}
            >
              <span
                className={`inline-flex h-8 w-8 items-center justify-center rounded-full font-mono text-xs font-bold ${
                  isDone
                    ? "bg-[#2E7D5B] text-white"
                    : isNow
                      ? "bg-[#FCA311] text-[#14213D] ring-4 ring-[#FCA311]/25"
                      : "bg-[#E5E5E5] text-[#14213D]/65"
                }`}
              >
                {isDone ? (
                  <Check className="h-4 w-4" aria-hidden="true" />
                ) : (
                  i + 1
                )}
              </span>
              <span
                className={
                  isDone || isNow ? "text-[#14213D]" : "text-[#14213D]/55"
                }
              >
                {label}
              </span>
            </li>
          );
        })}
      </ol>

      <div
        className="cvl-anim rounded-xl border border-[#E5E5E5] bg-white p-4 space-y-2.5"
        style={{ "--d": "1200ms" } as React.CSSProperties}
      >
        <div className="flex items-center justify-between text-xs">
          <span className="text-[#14213D]/70">Target SLA Darurat</span>
          <strong className="font-bold text-[#14213D]">4 jam</strong>
        </div>
        <div className="flex items-center justify-between text-xs">
          <span className="text-[#14213D]/70">Sisa waktu</span>
          <strong className="font-mono font-bold text-[#14213D] tabular-nums">
            01:36:00
          </strong>
        </div>
        <div className="relative h-3 overflow-hidden rounded-full bg-[#E5E5E5]">
          <div
            className="cvl-bar-fill h-full rounded-full bg-[#2E7D5B]"
            style={{ "--w": "62%", "--d": "1400ms" } as React.CSSProperties}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px] text-[#14213D]/70">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#2E7D5B]" />
            Aman 0–74%
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#FCA311]" />
            Mendekati 75–99%
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#C0392B]" />
            Terlambat ≥100%
          </span>
        </div>
      </div>

      <p
        className="cvl-anim rounded-xl bg-[#F6F8FC] px-3.5 py-2.5 text-xs leading-relaxed text-[#14213D]/75"
        style={{ "--d": "2050ms" } as React.CSSProperties}
      >
        Pengalihan tercatat dengan alasan tertulis. SLA tetap berjalan dan tidak
        pernah di-reset.
      </p>
    </div>
  );
}

function VisualAudit() {
  const chain = [
    { n: "#1", ev: "Tiket dibuat", h: "a3f9c1d0…7e2b" },
    { n: "#2", ev: "Status: Diproses", h: "7b0e4d91…91af" },
    { n: "#3", ev: "Selesai + bukti", h: "c81d6a0f…e04f" },
  ];

  return (
    <div className="rounded-2xl border border-[#E5E5E5] bg-white p-5 sm:p-6 shadow-[0_24px_50px_-32px_rgba(20,33,61,0.35)] space-y-4">
      <div className="flex items-start gap-3.5">
        <ResilientImage
          src={STREETLIGHT_IMAGE}
          alt="Bukti penyelesaian perbaikan tiang PJU"
          className="cvl-anim h-16 w-20 shrink-0 rounded-xl object-cover"
        />
        <div className="min-w-0 flex-1 space-y-1">
          <span
            className="cvl-anim inline-flex items-center rounded-full bg-[#2E7D5B] px-2.5 py-0.5 text-[11px] font-bold text-white"
            style={{ "--d": "300ms" } as React.CSSProperties}
          >
            Selesai
          </span>
          <p
            className="cvl-anim text-xs font-bold text-[#14213D]"
            style={{ "--d": "450ms" } as React.CSSProperties}
          >
            Catatan penyelesaian
          </p>
          <p
            className="cvl-anim text-xs leading-relaxed text-[#14213D]/70"
            style={{ "--d": "600ms" } as React.CSSProperties}
          >
            Tiang PJU ditegakkan kembali dan sambungan kabel dirapikan sesuai
            standar keamanan.
          </p>
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-3">
        {chain.map((b, i) => (
          <div
            key={b.n}
            className="cvl-anim rounded-xl border border-[#E5E5E5] bg-[#F6F8FC] p-3"
            style={{ "--d": `${900 + i * 280}ms` } as React.CSSProperties}
          >
            <div className="flex items-center justify-between gap-1 text-[11px] font-bold text-[#14213D]">
              <span className="rounded bg-[#E5E5E5] px-1.5 py-0.5 font-mono">
                {b.n}
              </span>
              <span className="truncate text-[#14213D]/75">{b.ev}</span>
            </div>
            <p className="mt-2 truncate font-mono text-[11px] font-semibold text-[#14213D]">
              SHA-256 {b.h}
            </p>
          </div>
        ))}
      </div>

      <div
        className="cvl-anim flex items-center gap-2 rounded-xl border border-[#2E7D5B]/30 bg-[#2E7D5B]/10 px-3.5 py-2.5 text-xs font-bold text-[#2E7D5B]"
        style={{ "--d": "2050ms" } as React.CSSProperties}
      >
        <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
        Verifikasi integritas: rantai hash SHA-256 valid
      </div>
    </div>
  );
}

const SLIDE_VISUALS = [VisualSubmit, VisualTriage, VisualSla, VisualAudit];

function WorkflowSlider() {
  const total = LP_STAGES.length;
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [hovering, setHovering] = useState(false);
  const [inView, setInView] = useState(true);
  const [cycle, setCycle] = useState(0);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        const visible = !!entries[0]?.isIntersecting;
        setInView(visible);
        if (visible) setCycle((c) => c + 1);
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const paused = !playing || !inView || hovering;

  useEffect(() => {
    if (paused) return;
    const mq =
      typeof window !== "undefined" && window.matchMedia
        ? window.matchMedia("(prefers-reduced-motion: reduce)")
        : null;
    if (mq?.matches) return;

    const id = window.setTimeout(() => {
      setIndex((i) => (i + 1) % total);
    }, SLIDE_MS);
    return () => window.clearTimeout(id);
  }, [index, paused, total]);

  const next = () => setIndex((i) => (i + 1) % total);
  const prev = () => setIndex((i) => (i - 1 + total) % total);
  const go = (i: number) => setIndex((i + total) % total);

  const stage = LP_STAGES[index];
  const Visual = SLIDE_VISUALS[index];

  return (
    <div
      ref={rootRef}
      role="region"
      aria-roledescription="carousel"
      aria-label="Alur kerja pelaporan Civitas"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") next();
        if (e.key === "ArrowLeft") prev();
      }}
      onMouseEnter={() => setHovering(true)}
      onMouseLeave={() => setHovering(false)}
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0].clientX;
      }}
      onTouchEnd={(e) => {
        const sx = touchStartX.current;
        touchStartX.current = null;
        if (sx === null) return;
        const dx = e.changedTouches[0].clientX - sx;
        if (Math.abs(dx) > 40) {
          if (dx < 0) next();
          else prev();
        }
      }}
      className="space-y-6 focus:outline-none"
    >
      {/* Top Counter & Playback Controls */}
      <div className="flex items-center justify-between gap-3">
        <span className="font-mono text-xs font-bold tracking-wider text-[#14213D]/70 tabular-nums">
          {String(index + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}
        </span>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={prev}
            aria-label="Tahap sebelumnya"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5E5E5] bg-white text-[#14213D] transition-colors hover:border-[#14213D]/40 hover:bg-[#14213D]/5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FCA311]"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? "Jeda animasi" : "Putar animasi"}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5E5E5] bg-white text-[#14213D] transition-colors hover:border-[#14213D]/40 hover:bg-[#14213D]/5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FCA311]"
          >
            {playing ? (
              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={next}
            aria-label="Tahap berikutnya"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5E5E5] bg-white text-[#14213D] transition-colors hover:border-[#14213D]/40 hover:bg-[#14213D]/5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FCA311]"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Active Slide Stage (2-Column Editorial + Animated Preview) */}
      <div
        key={`${index}-${cycle}`}
        className="grid items-center gap-8 lg:grid-cols-12 lg:gap-12 min-h-[380px]"
      >
        <div className="lg:col-span-5 space-y-4">
          <p
            className="cvl-anim font-mono text-xs font-bold uppercase tracking-wider text-[#14213D]/65"
            style={{ "--d": "0ms" } as React.CSSProperties}
          >
            {stage.kicker}
          </p>
          <h3
            className="cvl-anim font-display text-3xl font-extrabold leading-[1.12] tracking-tight text-[#14213D] sm:text-4xl"
            style={{ "--d": "110ms" } as React.CSSProperties}
          >
            <span className="block">{stage.title[0]}</span>
            <span className="block text-[#14213D]/80">{stage.title[1]}</span>
          </h3>
          <p
            className="cvl-anim max-w-md text-sm leading-relaxed text-[#14213D]/75 sm:text-base"
            style={{ "--d": "220ms" } as React.CSSProperties}
          >
            {stage.desc}
          </p>
        </div>

        <div className="lg:col-span-7 min-w-0">
          <Visual />
        </div>
      </div>

      {/* Bottom 4-Stage Progress Rail */}
      <div
        role="tablist"
        aria-label="Pilih tahap alur kerja"
        className="grid grid-cols-2 gap-3 pt-2 md:grid-cols-4"
      >
        {LP_STAGES.map((s, i) => {
          const active = i === index;
          return (
            <button
              key={s.code}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => go(i)}
              className={`group rounded-xl border px-3.5 py-3 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FCA311] ${
                active
                  ? "border-[#14213D] bg-white"
                  : "border-[#E5E5E5] bg-white/70 hover:border-[#14213D]/35 hover:bg-white"
              }`}
            >
              <div className="flex items-center gap-2 text-xs font-bold">
                <span
                  className={`font-mono tabular-nums ${
                    active ? "text-[#14213D]" : "text-[#14213D]/55"
                  }`}
                >
                  {s.code}
                </span>
                <span
                  className={`truncate ${
                    active ? "text-[#14213D]" : "text-[#14213D]/70"
                  }`}
                >
                  {s.label}
                </span>
              </div>
              <div className="mt-2.5 h-1 w-full overflow-hidden rounded-full bg-[#E5E5E5]">
                {active && (
                  <div
                    key={`rail-${index}-${cycle}`}
                    className={`cvl-rail-progress h-full w-full rounded-full bg-[#FCA311] ${
                      paused ? "is-paused" : ""
                    }`}
                    style={{ "--dur": `${SLIDE_MS}ms` } as React.CSSProperties}
                  />
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

const AGENCY_CATEGORY_META: Record<
  string,
  {
    categoryTitle: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  DISHUB: {
    categoryTitle: "Penerangan & Lalu Lintas",
    icon: Lightbulb,
  },
  DPU: {
    categoryTitle: "Jalan & Infrastruktur",
    icon: HardHat,
  },
  DLH: {
    categoryTitle: "Lingkungan & Kebersihan",
    icon: Leaf,
  },
  SATPOL: {
    categoryTitle: "Ketertiban Umum",
    icon: ShieldAlert,
  },
  DINSOS: {
    categoryTitle: "Layanan Sosial",
    icon: HeartHandshake,
  },
};

function getAgencyCategoryMeta(code: string, fallbackName: string) {
  return (
    AGENCY_CATEGORY_META[code.toUpperCase()] ?? {
      categoryTitle: fallbackName,
      icon: Building2,
    }
  );
}

/* ---------------- Main Landing Page ---------------- */

export function LandingPage({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  const { tickets, agencies, settings, nowMs, addRecentTrackCode } = useCivitas();
  const [quickCode, setQuickCode] = useState("");
  const [quickError, setQuickError] = useState("");
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const categoryTrackRef = useRef<HTMLDivElement | null>(null);
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(true);

  const total = tickets.length;
  const completed = tickets.filter((t) => t.status === "COMPLETED").length;
  const inProgress = tickets.filter(
    (t) => t.status === "IN_PROGRESS" || t.status === "ACCEPTED",
  ).length;
  const onTimeCompleted = tickets.filter(
    (t) =>
      t.status === "COMPLETED" &&
      getSlaMetrics(t, settings.slaMethod, nowMs).health === "COMPLETED_ONTIME",
  ).length;
  const onTimePct =
    completed > 0 ? Math.round((onTimeCompleted / completed) * 100) : 0;

  const activeAgencies = agencies.filter((a) => a.isActive);

  const updateCategoryScrollState = useCallback(() => {
    const el = categoryTrackRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    setCanScrollPrev(el.scrollLeft > 4);
    setCanScrollNext(el.scrollLeft < maxScroll - 4);
  }, []);

  useEffect(() => {
    const el = categoryTrackRef.current;
    if (!el) return;
    updateCategoryScrollState();

    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(updateCategoryScrollState);
    ro.observe(el);
    return () => ro.disconnect();
  }, [activeAgencies.length, updateCategoryScrollState]);

  const scrollCategoryBy = (direction: -1 | 1) => {
    const el = categoryTrackRef.current;
    if (!el) return;
    const cards = Array.from(el.children) as HTMLElement[];
    if (cards.length === 0) return;

    const currentLeft = el.scrollLeft;
    let closestIdx = 0;
    let minDist = Infinity;
    cards.forEach((card, idx) => {
      const dist = Math.abs(card.offsetLeft - currentLeft);
      if (dist < minDist) {
        minDist = dist;
        closestIdx = idx;
      }
    });

    const targetIdx = Math.max(
      0,
      Math.min(cards.length - 1, closestIdx + direction),
    );
    const reducedMotion =
      typeof window !== "undefined" &&
      !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    el.scrollTo({
      left: cards[targetIdx].offsetLeft,
      behavior: reducedMotion ? "auto" : "smooth",
    });
  };

  const handleQuickTrack = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = quickCode.trim().toUpperCase();
    if (!cleaned) {
      setQuickError("Masukkan kode tiket, contoh: CIV-2026-001.");
      return;
    }
    const found = tickets.find(
      (t) => t.trackingCode.toUpperCase() === cleaned,
    );
    if (!found) {
      setQuickError(`Kode "${cleaned}" tidak ditemukan.`);
      return;
    }
    setQuickError("");
    addRecentTrackCode(found.trackingCode);
    onNavigate(`/track/${encodeURIComponent(found.trackingCode)}`);
  };

  const serviceCategories = activeAgencies.map((ag) => {
    const meta = getAgencyCategoryMeta(ag.code, ag.shortName || ag.name);
    return {
      id: ag.id,
      title: meta.categoryTitle,
      agencyCode: ag.code,
      agencyName: ag.shortName || ag.name,
      desc: ag.description,
      icon: meta.icon,
    };
  });

  const quickHighlights = [
    {
      label: "Total Laporan",
      value: `${fmtInt(total)} Tiket`,
      icon: BarChart3,
      to: "/transparency",
    },
    {
      label: "Sedang Diproses",
      value: `${fmtInt(inProgress)} Aktif`,
      icon: Clock,
      to: "/transparency",
    },
    {
      label: "Telah Selesai",
      value: `${fmtInt(completed)} Tuntas`,
      icon: Check,
      to: "/transparency",
    },
    {
      label: "Ketepatan SLA",
      value: `${fmtInt(onTimePct)}% Tepat`,
      icon: ShieldCheck,
      to: "/transparency",
    },
    {
      label: "Visualisasi",
      value: "Alur 3D",
      icon: Box,
      to: "/alur",
    },
  ];

  return (
    <div className="bg-[#F6F8FC] text-[#14213D]">
      {/* 1. Clean Architectural Hero */}
      <section
        id="beranda"
        className="relative overflow-hidden bg-[#14213D] text-white"
      >
        <div className="absolute inset-0">
          <ResilientImage
            src={HERO_IMAGE}
            alt="Arsitektur gedung pelayanan publik modern"
            className="h-full w-full object-cover object-center"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#0F1B33]/92 via-[#14213D]/68 to-[#14213D]/28"
          />
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#0F1B33]/70 to-transparent"
          />
        </div>

        <div className="relative mx-auto max-w-6xl px-4 pt-20 pb-28 sm:px-6 sm:pt-24 sm:pb-32 lg:px-8 lg:pt-28 lg:pb-36">
          <div className="max-w-xl space-y-5">
            <h1 className="font-display text-[clamp(2.35rem,5vw,3.75rem)] font-extrabold leading-[1.08] tracking-tight text-white [text-wrap:balance]">
              Lapor Publik,
              <br />
              Pantau Terbuka.
            </h1>

            <p className="max-w-md text-sm leading-relaxed text-white/85 sm:text-base">
              Tanpa login. Instansi tujuan jelas, target SLA terukur, dan
              riwayat terverifikasi SHA-256.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate("/report")}
                className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#FCA311] px-6 py-3 text-sm font-bold text-[#14213D] shadow-sm transition-colors hover:bg-[#FCA311]/90 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FCA311] focus-visible:ring-offset-2 focus-visible:ring-offset-[#14213D]"
              >
                <FilePlus2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                Buat Laporan
              </button>
              <button
                type="button"
                onClick={() => onNavigate("/alur")}
                className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-white/12 px-5 py-3 text-sm font-semibold text-white backdrop-blur-xs transition-colors hover:bg-white/20 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <Box className="h-4 w-4 shrink-0 text-[#FCA311]" aria-hidden="true" />
                Alur 3D
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Floating Search & Quick-Metrics Bar (Overlapping Hero Edge) */}
      <div className="relative z-20 mx-auto -mt-14 max-w-5xl px-4 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-[#E5E5E5]/80 bg-white p-4 shadow-[0_24px_60px_-24px_rgba(20,33,61,0.22)] sm:p-5">
          <form onSubmit={handleQuickTrack}>
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#14213D]/50"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={quickCode}
                  onChange={(e) => {
                    setQuickCode(e.target.value);
                    if (quickError) setQuickError("");
                  }}
                  placeholder={`Lacak kode tiket, misal ${tickets[0]?.trackingCode || "CIV-2026-001"}`}
                  aria-label="Cari kode tiket laporan"
                  className="h-12 w-full rounded-xl border border-[#E5E5E5] bg-[#F6F8FC] pl-11 pr-4 font-mono text-sm text-[#14213D] placeholder:font-sans placeholder:text-[#14213D]/45 transition-colors focus:border-[#14213D] focus:bg-white focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="h-12 rounded-xl bg-[#14213D] px-7 text-sm font-semibold text-white transition-colors hover:bg-[#000000] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FCA311]"
              >
                Lacak Sekarang
              </button>
            </div>
            {quickError && (
              <p className="mt-2 text-xs font-medium text-[#C0392B]">
                {quickError}
              </p>
            )}
          </form>

          {/* 5 Compact Soft-Surface Metric & Shortcut Tiles */}
          <div className="mt-3.5 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
            {quickHighlights.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => onNavigate(item.to)}
                  className="group flex flex-col justify-between rounded-xl bg-[#F6F8FC] px-3.5 py-2.5 text-left transition-colors hover:bg-[#EDF1F8] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D]"
                >
                  <span className="text-[11px] font-medium text-[#14213D]/55">
                    {item.label}
                  </span>
                  <span className="mt-1 inline-flex items-center gap-1.5 text-xs font-bold text-[#14213D] tabular-nums">
                    <Icon
                      className="h-3.5 w-3.5 shrink-0 text-[#14213D]"
                      aria-hidden="true"
                    />
                    <span className="truncate">{item.value}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 2. Category Horizontal Snap Scroller */}
      <section
        id="layanan"
        className="mx-auto max-w-6xl px-4 pt-16 pb-12 sm:px-6 lg:px-8 lg:pt-20 lg:pb-14"
      >
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#14213D] sm:text-3xl">
            Layanan Pengaduan Utama
          </h2>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate("/report")}
              className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold text-[#14213D]/75 transition-colors hover:text-[#14213D] cursor-pointer"
            >
              Semua kategori
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            <div className="hidden md:inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => scrollCategoryBy(-1)}
                disabled={!canScrollPrev}
                aria-label="Geser kategori ke kiri"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5E5E5] bg-white text-[#14213D] transition-colors hover:border-[#14213D] hover:bg-[#F6F8FC] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FCA311]"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => scrollCategoryBy(1)}
                disabled={!canScrollNext}
                aria-label="Geser kategori ke kanan"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5E5E5] bg-white text-[#14213D] transition-colors hover:border-[#14213D] hover:bg-[#F6F8FC] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FCA311]"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        <div
          ref={categoryTrackRef}
          onScroll={updateCategoryScrollState}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") {
              e.preventDefault();
              scrollCategoryBy(1);
            } else if (e.key === "ArrowLeft") {
              e.preventDefault();
              scrollCategoryBy(-1);
            }
          }}
          tabIndex={0}
          role="region"
          aria-label="Daftar kategori layanan pengaduan utama"
          className="cvl-category-scroller -my-2 flex gap-5 overflow-x-auto py-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FCA311] focus-visible:rounded-2xl"
        >
          {serviceCategories.map((item) => {
            const Icon = item.icon;
            const count = tickets.filter((t) => t.agencyId === item.id).length;
            return (
              <article
                key={item.id}
                className="group flex flex-[0_0_88%] sm:flex-[0_0_calc((100%-1.25rem)/2)] lg:flex-[0_0_calc((100%-2.5rem)/3)] snap-start flex-col justify-between rounded-2xl border border-[#E5E5E5] bg-white p-5 sm:p-6 shadow-[0_12px_32px_-18px_rgba(20,33,61,0.16)] transition-transform duration-200 hover:-translate-y-1 hover:border-[#14213D]/30"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#14213D] text-[#FCA311] transition-colors group-hover:bg-[#FCA311] group-hover:text-[#14213D]">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="rounded-md bg-[#E5E5E5]/70 px-2.5 py-1 font-mono text-[11px] font-bold text-[#14213D] tabular-nums">
                      {item.agencyCode}
                    </span>
                  </div>

                  <h3 className="mt-5 font-display text-base font-bold text-[#14213D]">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs font-medium text-[#14213D]/65 tabular-nums">
                    {item.agencyName} · {fmtInt(count)} laporan
                  </p>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#14213D]/75">
                    {item.desc}
                  </p>
                </div>

                <div className="mt-5 pt-2">
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate(
                        `/transparency?agency=${encodeURIComponent(item.id)}`,
                      )
                    }
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#E5E5E5]/55 px-3.5 py-2 text-xs font-semibold text-[#14213D] transition-colors hover:bg-[#14213D] hover:text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D]"
                  >
                    Lihat Kinerja
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* 3. Split Rounded Spotlight Card (Transparansi & Privasi) */}
      <section
        id="transparansi"
        className="mx-auto max-w-6xl px-4 pb-16 sm:px-6 lg:px-8 lg:pb-20"
      >
        <div className="grid items-stretch gap-6 overflow-hidden rounded-3xl bg-white p-4 shadow-[0_16px_44px_-22px_rgba(20,33,61,0.16)] sm:p-6 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-6 overflow-hidden rounded-2xl bg-[#14213D]/5">
            <ResilientImage
              src={HERO_IMAGE}
              alt="Gedung pemerintahan dan layanan transparansi publik"
              className="h-full min-h-[240px] w-full object-cover"
            />
          </div>

          <div className="lg:col-span-6 flex flex-col justify-center py-2 sm:py-4 lg:pr-4 space-y-5">
            <h2 className="font-display text-2xl font-bold leading-tight tracking-tight text-[#14213D] sm:text-3xl [text-wrap:balance]">
              Transparansi Terbuka, Privasi Tetap Aman
            </h2>

            <p className="text-sm leading-relaxed text-[#14213D]/70 sm:text-[15px]">
              Pantau kinerja antarinstansi dan verifikasi riwayat SHA-256 secara
              langsung tanpa menampilkan identitas pribadi pelapor.
            </p>

            <div className="flex flex-wrap items-baseline gap-x-8 gap-y-3 border-y border-[#EDF1F8] py-4 tabular-nums">
              <div>
                <p className="font-display text-2xl font-extrabold text-[#14213D]">
                  {fmtInt(onTimePct)}%
                </p>
                <p className="text-xs text-[#14213D]/60">Tepat waktu SLA</p>
              </div>
              <div>
                <p className="font-display text-2xl font-extrabold text-[#14213D]">
                  {fmtInt(activeAgencies.length)} Instansi
                </p>
                <p className="text-xs text-[#14213D]/60">Terhubung aktif</p>
              </div>
              <div>
                <p className="font-display text-2xl font-extrabold text-[#14213D]">
                  SHA-256
                </p>
                <p className="text-xs text-[#14213D]/60">Audit terverifikasi</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onNavigate("/transparency")}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#14213D] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#000000] whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FCA311]"
              >
                Buka Transparansi
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate("/track/CIV-2026-006")}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-[#14213D]/75 transition-colors hover:text-[#14213D] cursor-pointer"
              >
                Contoh Audit Tiket
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Interactive Workflow Section (Clean & Airy) */}
      <section
        id="alur"
        className="border-y border-[#E5E5E5]/80 bg-white py-16 lg:py-20"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-[#14213D] sm:text-3xl">
                Alur Penanganan Laporan
              </h2>
              <p className="mt-1.5 text-sm text-[#14213D]/65">
                Empat tahap terukur dari laporan masuk hingga bukti kerja
                diverifikasi.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("/alur")}
              className="inline-flex min-h-[40px] items-center gap-2 self-start rounded-xl bg-[#FCA311] px-4 py-2 text-xs font-bold text-[#14213D] transition-colors hover:bg-[#FCA311]/90 whitespace-nowrap sm:self-auto cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D]"
            >
              <Box className="h-4 w-4 shrink-0" aria-hidden="true" />
              Jelajahi Alur 3D
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <WorkflowSlider />
        </div>
      </section>

      {/* 5. Compact Agencies Strip + Minimalist FAQ */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20 space-y-16">
        {/* Compact Agencies Row */}
        <div id="instansi" className="space-y-6">
          <div className="flex items-end justify-between gap-4">
            <h2 className="font-display text-xl font-bold tracking-tight text-[#14213D] sm:text-2xl">
              Instansi Terhubung
            </h2>
            <button
              type="button"
              onClick={() => onNavigate("/transparency")}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#14213D]/70 hover:text-[#14213D] cursor-pointer"
            >
              Lihat perbandingan
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5">
            {activeAgencies.map((ag) => {
              const agTickets = tickets.filter((t) => t.agencyId === ag.id);
              return (
                <button
                  key={ag.id}
                  type="button"
                  onClick={() =>
                    onNavigate(
                      `/transparency?agency=${encodeURIComponent(ag.id)}`,
                    )
                  }
                  className="group flex flex-col justify-between gap-3 rounded-2xl bg-white p-4 text-left shadow-[0_8px_24px_-16px_rgba(20,33,61,0.16)] transition-transform duration-150 hover:-translate-y-0.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D]"
                >
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#F6F8FC] text-[#14213D] transition-colors group-hover:bg-[#FCA311]">
                    <AgencyLineIcon code={ag.code} />
                  </span>
                  <div>
                    <p className="text-xs font-bold text-[#14213D] line-clamp-1">
                      {ag.shortName}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#14213D]/55 tabular-nums">
                      {fmtInt(agTickets.length)} laporan
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Clean Editorial 2-Column FAQ */}
        <div
          id="faq"
          className="grid items-start gap-8 pt-2 lg:grid-cols-12 lg:gap-12"
        >
          {/* Left Sticky Summary & Quick CTA */}
          <div className="space-y-6 lg:col-span-4 lg:sticky lg:top-24">
            <div className="space-y-2.5">
              <h2 className="font-display text-2xl font-bold tracking-tight text-[#14213D] sm:text-3xl [text-wrap:balance]">
                Pertanyaan Umum
              </h2>
              <p className="text-sm leading-relaxed text-[#14213D]/68">
                Ringkasan cara melapor, perhitungan SLA, dan keamanan data
                pelapor di CIVITAS.
              </p>
            </div>

            <div className="rounded-2xl bg-[#14213D] p-6 text-white space-y-4">
              <div className="space-y-1.5">
                <p className="font-display text-base font-bold leading-snug text-white">
                  Ada kendala fasilitas di sekitar Anda?
                </p>
                <p className="text-xs leading-relaxed text-white/75">
                  Kirim laporan dalam satu menit dan pantau progresnya dengan
                  kode tiket.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate("/report")}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#FCA311] px-4 py-2 text-xs font-bold text-[#14213D] transition-colors hover:bg-[#FCA311]/90 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FCA311] focus-visible:ring-offset-2 focus-visible:ring-offset-[#14213D]"
                >
                  <FilePlus2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  Buat Laporan
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate("/alur")}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/18 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  Alur 3D
                  <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          {/* Right Numbered Accordion Stack */}
          <div className="space-y-3 lg:col-span-8">
            {LP_FAQ.map((item, idx) => {
              const open = openFaq === idx;
              const num = String(idx + 1).padStart(2, "0");
              return (
                <div
                  key={item.q}
                  className={`rounded-2xl border bg-white transition-colors duration-200 ${
                    open
                      ? "border-[#14213D]/25 shadow-[0_14px_34px_-22px_rgba(20,33,61,0.22)]"
                      : "border-[#E5E5E5] hover:border-[#14213D]/25"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(open ? null : idx)}
                    aria-expanded={open}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4.5 text-left sm:px-6 sm:py-5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#14213D] rounded-2xl"
                  >
                    <div className="flex items-baseline gap-3.5 min-w-0">
                      <span
                        className={`font-mono text-xs font-bold tabular-nums shrink-0 transition-colors ${
                          open ? "text-[#14213D]" : "text-[#14213D]/40"
                        }`}
                      >
                        {num}
                      </span>
                      <span className="text-sm font-bold leading-snug text-[#14213D] sm:text-[15px]">
                        {item.q}
                      </span>
                    </div>

                    <span
                      aria-hidden="true"
                      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors duration-200 ${
                        open
                          ? "bg-[#14213D] text-white"
                          : "bg-[#F4F6FA] text-[#14213D]"
                      }`}
                    >
                      <Plus
                        className={`h-4 w-4 transition-transform duration-200 ${
                          open ? "rotate-45" : ""
                        }`}
                      />
                    </span>
                  </button>

                  <div
                    className={`grid transition-[grid-template-rows] duration-200 ease-out ${
                      open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                    }`}
                  >
                    <div className="overflow-hidden">
                      <div className="px-5 pb-5 pl-[3.25rem] sm:px-6 sm:pb-6 sm:pl-[3.6rem] space-y-3">
                        <p className="text-sm leading-relaxed text-[#14213D]/72">
                          {item.a}
                        </p>
                        <button
                          type="button"
                          onClick={() => onNavigate(item.to)}
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#14213D] transition-colors hover:text-[#14213D]/75 cursor-pointer"
                        >
                          {item.linkLabel}
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
