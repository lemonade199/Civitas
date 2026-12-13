import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import {
  Alur3DController,
  createAlur3DScene,
} from "../../components/alur/Alur3DScene";

interface AlurStageSpec {
  code: string;
  title: string;
  desc: string;
  status: string;
  statusTone: string;
  highlights: Array<{ label: string; value: string }>;
}

const ALUR_STAGES: AlurStageSpec[] = [
  {
    code: "01",
    title: "Kirim Laporan",
    desc: "Warga menuliskan judul masalah, lokasi, dan foto bukti lapangan tanpa perlu membuat akun atau login. Opsi pelapor anonim tersedia, dan kode tiket unik langsung terbit setelah laporan terkirim.",
    status: "Baru",
    statusTone: "bg-white/15 text-white",
    highlights: [
      { label: "Kode Tiket", value: "CIV-2026-001" },
      { label: "Akses Warga", value: "Tanpa Login · Anonim Aktif" },
      { label: "Lampiran", value: "Foto Bukti + Titik Lokasi" },
    ],
  },
  {
    code: "02",
    title: "Smart Triage",
    desc: "Mesin klasifikasi membaca kata kunci dan kategori laporan secara otomatis untuk menetapkan instansi tujuan, tingkat prioritas, skor urgensi, serta target waktu SLA lengkap dengan alasan aturannya.",
    status: "Diterima",
    statusTone: "bg-[#FCA311] text-[#14213D]",
    highlights: [
      { label: "Aturan Cocok", value: 'Aturan #1 · "kabel putus"' },
      { label: "Instansi Tujuan", value: "Dinas Perhubungan (DISHUB)" },
      { label: "Skor & Prioritas", value: "96 / 100 · Darurat" },
    ],
  },
  {
    code: "03",
    title: "Penanganan & SLA",
    desc: "Petugas instansi memverifikasi dan menindaklanjuti laporan di lapangan sesuai hitungan mundur SLA (Hijau 0–74%, Kuning 75–99%, Merah ≥100%). Pengalihan antarinstansi wajib beralasan tertulis dan tidak pernah me-reset SLA.",
    status: "Diproses",
    statusTone: "bg-[#FCA311] text-[#14213D]",
    highlights: [
      { label: "Target SLA Darurat", value: "4 Jam (240 Menit)" },
      { label: "Sisa Waktu", value: "01:36:00 (62% Terpakai)" },
      { label: "Aturan Pengalihan", value: "SLA Tetap Berjalan" },
    ],
  },
  {
    code: "04",
    title: "Selesai & Audit",
    desc: "Petugas mengunggah catatan dan bukti foto penyelesaian yang tampil terbuka bagi publik. Seluruh riwayat status, catatan, dan pengalihan dikunci dalam rantai hash SHA-256 yang dapat diverifikasi kapan saja.",
    status: "Selesai",
    statusTone: "bg-[#2E7D5B] text-white",
    highlights: [
      { label: "Blok Audit", value: "3 Blok Terverifikasi" },
      { label: "Hash Akhir", value: "SHA-256 c81d6a0f…e04f" },
      { label: "Integritas", value: "Rantai Hash Valid" },
    ],
  },
];

function hasWebGLSupport(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

export function AlurPage({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  const [active, setActive] = useState(0);
  const [autoPlay, setAutoPlay] = useState(true);
  const [webglReady] = useState(() => hasWebGLSupport());
  const [controlsCollapsed, setControlsCollapsed] = useState(false);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<Alur3DController | null>(null);
  const activeRef = useRef(active);
  activeRef.current = active;

  // Mount Three.js scene once in isolated container
  useEffect(() => {
    if (!webglReady || !mountRef.current) return;
    const container = mountRef.current;

    const controller = createAlur3DScene(container, (pickedIndex) => {
      setAutoPlay(false);
      setActive(pickedIndex);
    });
    controllerRef.current = controller;

    const handleResize = () => {
      const rect = container.getBoundingClientRect();
      controller.resize(rect.width, rect.height);
    };
    handleResize();

    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(handleResize)
        : null;
    ro?.observe(container);

    const io =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries) => {
              if (entries[0]?.isIntersecting) {
                controller.start();
              } else {
                controller.stop();
              }
            },
            { threshold: 0.05 },
          )
        : null;

    if (io) {
      io.observe(container);
    } else {
      controller.start();
    }

    return () => {
      io?.disconnect();
      ro?.disconnect();
      controller.dispose();
      controllerRef.current = null;
    };
  }, [webglReady]);

  // Sync active stage to 3D camera
  useEffect(() => {
    controllerRef.current?.setActiveStage(active);
  }, [active]);

  // Auto-advance every 7.5s when playing
  useEffect(() => {
    if (!autoPlay) return;
    const mq =
      typeof window !== "undefined" && window.matchMedia
        ? window.matchMedia("(prefers-reduced-motion: reduce)")
        : null;
    if (mq?.matches) return;

    const id = window.setInterval(() => {
      setActive((prev) => (prev + 1) % ALUR_STAGES.length);
    }, 7500);
    return () => window.clearInterval(id);
  }, [autoPlay]);

  const pickStage = (idx: number) => {
    setAutoPlay(false);
    setActive((idx + ALUR_STAGES.length) % ALUR_STAGES.length);
  };

  const current = ALUR_STAGES[active];

  return (
    <div className="min-h-screen bg-[#0B1530] text-white">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
        {/* Intro Header */}
        <header className="space-y-3">
          <button
            type="button"
            onClick={() => onNavigate("/")}
            className="inline-flex items-center gap-1.5 rounded text-xs font-semibold text-white/75 transition-colors hover:text-[#FCA311] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FCA311]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Kembali ke Beranda
          </button>

          <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div className="space-y-2">
              <div className="flex items-center gap-2.5 text-xs font-semibold tracking-wide text-white/75">
                <span
                  aria-hidden="true"
                  className="h-[2px] w-7 rounded-full bg-[#FCA311]"
                />
                <span>Visualisasi 3D Alur Laporan CIVITAS</span>
              </div>
              <h1 className="font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl lg:text-[2.75rem] leading-[1.1]">
                Dari Laporan Warga{" "}
                <span className="text-[#FCA311]">Sampai Terverifikasi</span>
              </h1>
              <p className="max-w-2xl text-sm leading-relaxed text-white/75 sm:text-base">
                Jelajahi empat tahap utama penanganan laporan publik di CIVITAS.
                Seret layar 3D untuk memutar sudut pandang, klik stasiun pada
                panggung, atau pilih tahap di bawah ini.
              </p>
            </div>

            <div className="inline-flex items-center gap-2 self-start rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs text-white/80 lg:self-end">
              <ShieldCheck
                className="h-4 w-4 shrink-0 text-[#2E7D5B]"
                aria-hidden="true"
              />
              <span>Contoh Alur Tiket:</span>
              <span className="font-mono font-bold text-[#FCA311]">
                CIV-2026-001
              </span>
            </div>
          </div>
        </header>

        {/* 3D Interactive Stage */}
        <section
          aria-label="Panggung visualisasi 3D empat tahap alur laporan"
          className="relative h-[430px] sm:h-[500px] lg:h-[550px] overflow-hidden rounded-2xl border border-white/12 bg-[#0B1530] shadow-2xl"
        >
          {/* Isolated WebGL Mount Container */}
          {webglReady ? (
            <div ref={mountRef} className="h-full w-full" />
          ) : (
            <div className="flex h-full items-center justify-center p-8 text-center text-sm text-white/80">
              Visualisasi 3D WebGL tidak tersedia di perangkat ini. Anda tetap
              dapat mempelajari keempat tahap alur laporan pada tab di bawah.
            </div>
          )}

          {/* Minimal Top-Left Stage HUD (solid translucent surface, no backdrop-filter over WebGL) */}
          <div className="pointer-events-none absolute left-4 top-4 rounded-xl border border-white/12 bg-[#0B1530]/90 px-4 py-2.5 sm:left-5 sm:top-5">
            <p className="font-mono text-[11px] font-bold tracking-wider text-[#FCA311] tabular-nums">
              TAHAP {current.code} / 04
            </p>
            <p className="mt-0.5 font-display text-lg font-bold text-white sm:text-xl">
              {current.title}
            </p>
          </div>

          {/* Minimal Top-Right Orbit Hint */}
          <div className="pointer-events-none hidden sm:block absolute right-5 top-5 rounded-lg border border-white/12 bg-[#0B1530]/85 px-3 py-1.5 text-[11px] font-medium text-white/75">
            Seret untuk memutar 3D · Gulir untuk zoom · Klik stasiun
          </div>

          {/* Unified Collapsible Bottom Control Dock (Zero Center Occlusion) */}
          <div className="absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 flex-col items-center gap-1.5 max-w-[94%]">
            <button
              type="button"
              onClick={() => setControlsCollapsed((v) => !v)}
              aria-expanded={!controlsCollapsed}
              className="rounded-full border border-white/15 bg-[#0B1530]/90 px-3 py-1 text-[11px] font-semibold text-white/80 transition-colors hover:border-[#FCA311] hover:text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FCA311]"
            >
              {controlsCollapsed ? "Tampilkan Kontrol" : "Sembunyikan Kontrol"}
            </button>

            {!controlsCollapsed && (
              <div className="flex flex-wrap items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#0B1530]/92 px-2.5 py-2 shadow-lg">
                <button
                  type="button"
                  onClick={() => pickStage(active - 1)}
                  aria-label="Tahap sebelumnya"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white transition-colors hover:border-[#FCA311] hover:text-[#FCA311] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FCA311]"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={() => setAutoPlay((v) => !v)}
                  aria-label={autoPlay ? "Jeda tur otomatis" : "Putar tur otomatis"}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 text-xs font-semibold text-white transition-colors hover:border-[#FCA311] hover:text-[#FCA311] whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FCA311]"
                >
                  {autoPlay ? (
                    <>
                      <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Jeda Tur</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Putar Tur</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => pickStage(active + 1)}
                  aria-label="Tahap berikutnya"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white transition-colors hover:border-[#FCA311] hover:text-[#FCA311] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FCA311]"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>

                <span
                  aria-hidden="true"
                  className="mx-1 hidden h-5 w-px bg-white/15 sm:inline-block"
                />

                <button
                  type="button"
                  onClick={() => controllerRef.current?.resetCamera()}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 text-xs font-semibold text-white transition-colors hover:border-[#FCA311] hover:text-[#FCA311] whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FCA311]"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reset Kamera</span>
                </button>
              </div>
            )}
          </div>
        </section>

        {/* 4 Stage Tabs */}
        <div
          role="tablist"
          aria-label="Pilih tahap alur laporan"
          className="grid grid-cols-2 gap-2.5 md:grid-cols-4"
        >
          {ALUR_STAGES.map((stage, idx) => {
            const isSelected = idx === active;
            return (
              <button
                key={stage.code}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => pickStage(idx)}
                className={`flex items-center gap-2.5 rounded-xl border px-4 py-3.5 text-left text-sm font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FCA311] ${
                  isSelected
                    ? "border-[#FCA311] bg-[#FCA311] text-[#14213D]"
                    : "border-white/12 bg-white/5 text-white/85 hover:border-[#FCA311]/60 hover:bg-white/10"
                }`}
              >
                <span
                  className={`font-mono text-xs font-bold tabular-nums ${
                    isSelected ? "text-[#14213D]" : "text-[#FCA311]"
                  }`}
                >
                  {stage.code}
                </span>
                <span className="truncate">{stage.title}</span>
              </button>
            );
          })}
        </div>

        {/* Active Stage Contextual Detail Card */}
        <section
          key={current.code}
          aria-live="polite"
          className="cvl-anim rounded-2xl border border-white/12 bg-white/5 p-6 sm:p-7 space-y-6"
        >
          <div className="flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
            <div className="space-y-2 max-w-3xl">
              <p className="font-mono text-xs font-bold uppercase tracking-wider text-[#FCA311]">
                Tahap {current.code} · {current.title}
              </p>
              <h2 className="font-display text-2xl font-bold text-white sm:text-3xl">
                {current.title}
              </h2>
              <p className="text-sm leading-relaxed text-white/80 sm:text-base">
                {current.desc}
              </p>
            </div>

            <div className="flex flex-col items-start gap-2 md:items-end shrink-0">
              <span className="text-[11px] font-bold uppercase tracking-widest text-white/60">
                Status Tiket
              </span>
              <span
                className={`inline-flex items-center rounded-full px-4 py-1.5 text-xs font-bold ${current.statusTone}`}
              >
                {current.status}
              </span>
            </div>
          </div>

          <div className="grid gap-3 border-t border-white/12 pt-5 sm:grid-cols-3">
            {current.highlights.map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-white/10 bg-[#14213D]/70 px-4 py-3"
              >
                <p className="text-[11px] font-semibold uppercase tracking-wider text-white/60">
                  {item.label}
                </p>
                <p className="mt-1 font-mono text-xs font-bold text-white sm:text-sm">
                  {item.value}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Bottom CTAs */}
        <div className="flex flex-wrap items-center gap-3 pb-6">
          <button
            type="button"
            onClick={() => onNavigate("/report")}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#FCA311] px-6 py-3 text-sm font-bold text-[#14213D] transition-colors hover:bg-[#FCA311]/90 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FCA311]"
          >
            Buat Laporan Sekarang
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate("/track/CIV-2026-001")}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-white/20 bg-white/8 px-5 py-3 text-sm font-semibold text-white transition-colors hover:border-[#FCA311] hover:text-[#FCA311] whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FCA311]"
          >
            Lacak Contoh Tiket CIV-2026-001
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate("/transparency")}
            className="inline-flex min-h-[46px] items-center gap-1.5 px-3 py-3 text-sm font-semibold text-white/80 transition-colors hover:text-[#FCA311] whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FCA311]"
          >
            Dashboard Transparansi
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
