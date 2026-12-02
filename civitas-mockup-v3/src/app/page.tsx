"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCivitas } from "@/context/civitas-context";
import { getSlaMetrics } from "@/lib/sla";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  interactiveCard,
} from "@/components/ui/card";
import { Reveal, Parallax } from "@/components/shared/motion";
import { StatPopupCard } from "@/components/shared/stat-popup-card";
import { cn } from "@/lib/utils/cn";
import { Badge } from "@/components/ui/badge";
import {
  ArrowRight,
  Building2,
  HeartHandshake,
  Lightbulb,
  MoreHorizontal,
  Route,
  ShieldAlert,
  Trash2,
  CheckCircle2,
  ChevronDown,
  Clock,
  FilePlus2,
  Lock,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

const FAQS = [
  {
    q: "Apakah saya harus membuat akun atau login untuk melapor?",
    a: "Tidak. Warga dapat mengirim laporan dan melacak proses penanganannya tanpa login. Anda juga dapat memilih opsi laporan anonim.",
  },
  {
    q: "Bagaimana Civitas menentukan instansi tujuan laporan?",
    a: "Sistem menggunakan Smart Triage berbasis aturan kata kunci dan kategori untuk mengisi instansi tujuan, prioritas, dan target SLA secara otomatis dan transparan.",
  },
  {
    q: "Apakah target waktu (SLA) di-reset jika laporan dialihkan ke instansi lain?",
    a: "Tidak. Pengalihan antarinstansi wajib disertai alasan, menambah transfer count, dan tidak pernah me-reset SLA yang sedang berjalan.",
  },
  {
    q: "Apa fungsi Audit Trail SHA-256 di Civitas?",
    a: "Setiap perubahan status, catatan, pengalihan, atau eskalasi dicatat dalam rantai hash SHA-256 sehingga integritas riwayat penanganan dapat diverifikasi.",
  },
];

const PROBLEM_TYPES = [
  { label: "Jalan Rusak", sub: "Lubang, jalan amblas, trotoar rusak", category: "Jalan & Infrastruktur", icon: Route },
  { label: "Lampu & Listrik", sub: "Lampu mati, kabel putus", category: "Lalu Lintas & Penerangan", icon: Lightbulb },
  { label: "Sampah & Kebersihan", sub: "Sampah menumpuk, got tersumbat", category: "Lingkungan & Kebersihan", icon: Trash2 },
  { label: "Ketertiban Umum", sub: "Parkir liar, gangguan ketertiban", category: "Ketertiban Umum", icon: ShieldAlert },
  { label: "Bantuan Sosial", sub: "Warga yang membutuhkan bantuan", category: "Layanan Sosial", icon: HeartHandshake },
  { label: "Masalah Lainnya", sub: "Selain kategori di atas", category: "Lainnya", icon: MoreHorizontal },
];

export default function LandingPage() {
  const router = useRouter();
  const { tickets, agencies } = useCivitas();
  const [quickCode, setQuickCode] = useState("");
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const total = tickets.length;
  const completed = tickets.filter((t) => t.status === "COMPLETED").length;
  const inProgress = tickets.filter(
    (t) => t.status === "IN_PROGRESS" || t.status === "ACCEPTED",
  ).length;
  const onTimeCompleted = tickets.filter(
    (t) =>
      t.status === "COMPLETED" &&
      getSlaMetrics(t).health === "COMPLETED_ONTIME",
  ).length;
  const onTimePct =
    completed > 0 ? Math.round((onTimeCompleted / completed) * 100) : 0;

  const handleQuickTrack = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickCode.trim()) return;
    router.push(`/track/${encodeURIComponent(quickCode.trim().toUpperCase())}`);
  };

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden bg-white">
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <div className="absolute -right-32 -top-32 h-[480px] w-[480px] rounded-full bg-info/15 blur-3xl" />
          <div className="absolute -bottom-40 -left-24 h-[420px] w-[420px] rounded-full bg-accent/15 blur-3xl" />
        </div>

        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 py-14 lg:grid-cols-12 lg:py-20">
          <div className="space-y-7 lg:col-span-6">
            <Reveal>
              <Badge
                variant="outline"
                className="gap-1.5 rounded-full border-primary/20 bg-white px-3 py-1 text-sm text-primary"
              >
                <ShieldCheck className="h-4 w-4" />
                Civic Integrity & Transparency System
              </Badge>
            </Reveal>
            <Reveal delay={100}>
              <h1 className="text-4xl font-bold leading-tight tracking-tight text-primary-deep sm:text-5xl">
                Laporkan masalah di sekitar Anda,{" "}
                <span className="text-primary">pantau penanganannya</span>{" "}
                dengan mudah.
              </h1>
            </Reveal>
            <Reveal delay={200}>
              <p className="max-w-xl text-lg text-muted-foreground">
                Tidak perlu daftar atau login. Setiap laporan punya penanggung
                jawab yang jelas dan batas waktu yang bisa Anda lihat sendiri.
              </p>
            </Reveal>
            <Reveal delay={300}>
              <div className="flex flex-wrap gap-3">
                <Button size="lg" variant="accent" className="h-14 rounded-full px-7 text-base" asChild>
                  <Link href="/report">
                    <FilePlus2 className="h-5 w-5" />
                    Buat Laporan Sekarang
                  </Link>
                </Button>
                <Button size="lg" variant="outline" className="h-14 rounded-full px-7 text-base" asChild>
                  <Link href="/track">
                    <Search className="h-5 w-5" />
                    Lacak Laporan
                  </Link>
                </Button>
              </div>
            </Reveal>
            <Reveal delay={400}>
              <ul className="flex flex-col gap-2 text-base text-muted-foreground sm:flex-row sm:flex-wrap sm:gap-x-6">
                {["Tanpa login", "Bisa lapor secara anonim", "Riwayat bisa diperiksa"].map((t) => (
                  <li key={t} className="inline-flex items-center gap-2">
                    <CheckCircle2 className="h-5 w-5 text-sla-safe" />
                    {t}
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>

          <div className="lg:col-span-6">
            <Parallax speed={0.04} className="mx-auto w-full max-w-[520px]">
              <div className="relative overflow-hidden rounded-[2.25rem] bg-gradient-to-br from-primary-deep via-primary to-info p-8 text-white shadow-[0_40px_80px_-30px_rgba(1,0,56,0.55)]">
                <div aria-hidden className="absolute -right-20 -top-20 h-64 w-64 rounded-full border border-white/15" />
                <p className="text-sm font-semibold uppercase tracking-[0.15em] text-white/80">
                  Contoh lacak laporan
                </p>
                <h3 className="mt-2 text-2xl font-semibold leading-snug">
                  Kabel putus menjuntai di simpang Jl. Pemuda
                </h3>
                <p className="mt-1 font-mono text-sm text-white/80">
                  CIV-2026-001 · Dinas Perhubungan
                </p>

                <ol className="mt-7 space-y-4">
                  {[
                    { t: "Laporan diterima", s: "done" },
                    { t: "Diverifikasi instansi", s: "done" },
                    { t: "Sedang ditindaklanjuti", s: "active" },
                    { t: "Selesai dan bukti dipublikasikan", s: "todo" },
                  ].map((step) => (
                    <li key={step.t} className="flex items-center gap-3 text-base">
                      <span
                        className={cn(
                          "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-bold",
                          step.s === "done" && "border-white bg-white text-primary-deep",
                          step.s === "active" && "border-accent bg-accent text-primary-deep",
                          step.s === "todo" && "border-white/40 text-white/70",
                        )}
                      >
                        {step.s === "done" ? "✓" : step.s === "active" ? "•" : ""}
                      </span>
                      <span className={cn(step.s === "todo" ? "text-white/70" : "text-white")}>
                        {step.t}
                      </span>
                    </li>
                  ))}
                </ol>

                <div className="mt-7 flex items-center justify-between gap-3 rounded-2xl bg-white/10 px-4 py-3 backdrop-blur">
                  <span className="text-sm text-white/90">Batas waktu darurat</span>
                  <span className="rounded-full bg-accent px-3 py-1 text-sm font-semibold text-primary-deep">
                    Sisa 35 menit
                  </span>
                </div>
              </div>
            </Parallax>
          </div>
        </div>
      </section>

      {/* Start here: pick the problem type */}
      <section className="mx-auto max-w-7xl px-4 py-16">
        <Reveal>
          <div className="mb-10 max-w-2xl">
            <p className="text-base font-semibold text-primary">Mulai dari sini</p>
            <h2 className="mt-1 text-3xl font-bold text-primary-deep">
              Apa masalah yang ingin Anda laporkan?
            </h2>
            <p className="mt-2 text-lg text-muted-foreground">
              Pilih salah satu. Formulir akan langsung terisi kategorinya.
            </p>
          </div>
        </Reveal>
        <div className="scale-grid grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {PROBLEM_TYPES.map((t) => (
            <Reveal key={t.label}>
              <Link
                href={`/report?kategori=${encodeURIComponent(t.category)}`}
                className={cn(
                  "flex h-full items-center gap-5 rounded-2xl border border-border/70 bg-card p-6 shadow-sm",
                  interactiveCard,
                )}
              >
                <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                  <t.icon className="h-8 w-8" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xl font-semibold text-primary-deep">{t.label}</span>
                  <span className="mt-1 block text-base text-muted-foreground">{t.sub}</span>
                </span>
                <ArrowRight className="h-6 w-6 shrink-0 text-primary" />
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Already have a code? */}
      <section className="mx-auto max-w-7xl px-4 pb-16">
        <Reveal>
          <div className="flex flex-col gap-5 rounded-3xl border border-border/70 bg-muted p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
            <div>
              <h2 className="text-2xl font-bold text-primary-deep">Sudah punya kode tiket?</h2>
              <p className="mt-1 text-base text-muted-foreground">
                Masukkan kode yang Anda terima setelah melapor, contohnya CIV-2026-001.
              </p>
            </div>
            <form onSubmit={handleQuickTrack} className="flex w-full gap-2 sm:w-auto">
              <Input
                value={quickCode}
                onChange={(e) => setQuickCode(e.target.value)}
                placeholder="CIV-2026-001"
                className="h-14 font-mono text-base sm:w-72"
                aria-label="Kode tracking"
              />
              <Button type="submit" size="lg" className="h-14 rounded-full px-7 text-base">
                Lacak
              </Button>
            </form>
          </div>
        </Reveal>
      </section>

      {/* Public Stats Summary */}
      <section className="mx-auto max-w-7xl px-4 py-12">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold text-primary">
              Ringkasan Kinerja Pengaduan Publik
            </h2>
            <p className="text-sm text-muted-foreground">
              Data simulasi langsung dari sistem Civitas (termasuk status SLA).
            </p>
          </div>
          <Link
            href="/transparency"
            className="text-sm font-medium text-accent-strong hover:underline"
          >
            Buka Dashboard Transparansi →
          </Link>
        </div>

        <Reveal>
          <div className="scale-grid grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                label: "Total Laporan Masuk",
                value: total,
                hint: `Tersebar di ${agencies.length} instansi layanan publik`,
                valueClass: "text-primary",
                detail:
                  "Seluruh laporan yang masuk ke sistem, termasuk laporan anonim. Identitas pelapor tidak pernah ditampilkan di data publik.",
              },
              {
                label: "Sedang Ditangani",
                value: inProgress,
                hint: "Status Diterima & Diproses oleh petugas",
                valueClass: "text-sla-warning",
                detail:
                  "Laporan yang sudah diterima instansi atau sedang dalam tindak lanjut lapangan, dan belum berstatus selesai maupun ditolak.",
              },
              {
                label: "Laporan Selesai",
                value: completed,
                hint: "Disertai catatan dan bukti penyelesaian",
                valueClass: "text-sla-safe",
                detail:
                  "Laporan berstatus Selesai. Setiap laporan selesai wajib memiliki catatan penyelesaian dan bukti yang diizinkan untuk publik.",
              },
              {
                label: "Ketepatan Waktu SLA",
                value: `${onTimePct}%`,
                hint: "Dari total laporan yang telah diselesaikan",
                valueClass: "text-primary",
                detail:
                  "Persentase laporan selesai dalam batas SLA. Keterlambatan tetap tercatat meskipun laporan sudah diselesaikan.",
              },
            ].map((item) => (
              <StatPopupCard key={item.label} {...item} />
            ))}
          </div>
        </Reveal>
      </section>

      {/* How it works & Stages */}
      <section className="border-y bg-muted/60 py-16">
        <div className="mx-auto max-w-7xl px-4">
          <div className="mb-8 max-w-2xl">
            <h2 className="text-2xl font-bold text-primary">
              Bagaimana Proses Pelaporan Bekerja
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Setiap laporan melewati alur terstruktur agar tidak hilang, tidak
              saling lempar tanpa alasan, dan terpantau batas waktunya.
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-4">
            {[
              {
                step: "01",
                title: "Kirim Laporan",
                desc: "Isi detail lokasi dan foto bukti tanpa perlu login. Tersedia opsi anonim.",
                icon: FilePlus2,
              },
              {
                step: "02",
                title: "Smart Triage",
                desc: "Sistem mengklasifikasikan kategori, instansi tujuan, prioritas, dan target SLA.",
                icon: Sparkles,
              },
              {
                step: "03",
                title: "Penanganan & SLA",
                desc: "Petugas menerima dan memproses laporan sesuai hitungan mundur SLA aktif.",
                icon: Clock,
              },
              {
                step: "04",
                title: "Selesai & Audit",
                desc: "Bukti penyelesaian dipublikasikan dan seluruh riwayat dikunci hash SHA-256.",
                icon: CheckCircle2,
              },
            ].map((item) => (
              <Card key={item.step} className={interactiveCard}>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-accent-strong">
                      TAHAP {item.step}
                    </span>
                    <item.icon className="h-4 w-4 text-primary" />
                  </div>
                  <CardTitle className="pt-1">{item.title}</CardTitle>
                </CardHeader>
                <CardContent className="text-sm text-muted-foreground">
                  {item.desc}
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="mt-8 rounded-lg border bg-muted/40 p-5">
            <h3 className="text-sm font-semibold text-primary">
              Tahapan Status Penanganan
            </h3>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
              {[
                "BARU (Masuk)",
                "→",
                "DITERIMA (Verifikasi Instansi)",
                "→",
                "DIPROSES (Tindak Lanjut Lapangan)",
                "→",
                "SELESAI / DITOLAK (Wajib Catatan & Bukti)",
              ].map((txt, i) =>
                txt === "→" ? (
                  <span key={i} className="text-muted-foreground font-bold">
                    →
                  </span>
                ) : (
                  <Badge key={i} variant="outline" className="py-1">
                    {txt}
                  </Badge>
                ),
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Transparency & Agencies */}
      <section className="mx-auto max-w-7xl px-4 py-12 grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-5 space-y-4">
          <Badge variant="outline" className="gap-1">
            <Lock className="h-3 w-3" /> Privasi & Integritas
          </Badge>
          <h2 className="text-2xl font-bold text-primary">
            Transparansi Publik Tanpa Membuka Data Pribadi
          </h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Halaman tracking dan dashboard transparansi hanya menampilkan
            informasi publik yang diizinkan. Identitas pelapor anonim, kontak
            pribadi, dan catatan internal petugas tidak pernah ditampilkan ke
            publik.
          </p>
          <Button variant="accent" asChild>
            <Link href="/transparency">Eksplorasi Data Transparansi</Link>
          </Button>
        </div>

        <div className="lg:col-span-7">
          <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Instansi Terlibat ({agencies.filter((a) => a.isActive).length} Aktif)
          </h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {agencies.map((ag) => (
              <Card key={ag.id}>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
                      <Building2 className="h-4 w-4 text-accent-strong" />
                      {ag.name}
                    </span>
                    <Badge variant="secondary" className="font-mono text-[10px]">
                      {ag.code}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground">
                  {ag.description}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="border-t bg-card py-12">
        <div className="mx-auto max-w-4xl px-4">
          <h2 className="mb-6 text-2xl font-bold text-primary">
            Pertanyaan yang Sering Diajukan (FAQ)
          </h2>
          <div className="space-y-3">
            {FAQS.map((item, idx) => {
              const open = openFaq === idx;
              return (
                <div key={item.q} className="rounded-lg border bg-background">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(open ? null : idx)}
                    className="flex w-full items-center justify-between px-4 py-3.5 text-left text-sm font-semibold text-foreground cursor-pointer"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
                    />
                  </button>
                  {open && (
                    <div className="border-t px-4 py-3 text-sm text-muted-foreground">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t bg-primary text-primary-foreground py-8">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 sm:flex-row sm:items-center sm:justify-between text-xs">
          <div>
            <p className="font-bold text-sm">CIVITAS</p>
            <p className="text-primary-foreground/75">
              Building Transparency, Empowering Citizens • Mockup Prototype
            </p>
          </div>
          <div className="flex flex-wrap gap-4 text-primary-foreground/85">
            <Link href="/report" className="hover:underline">
              Buat Laporan
            </Link>
            <Link href="/track" className="hover:underline">
              Lacak Laporan
            </Link>
            <Link href="/transparency" className="hover:underline">
              Transparansi
            </Link>
            <Link href="/demo" className="hover:underline">
              Demo Portal
            </Link>
            <Link href="/login" className="hover:underline">
              Login Petugas
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
