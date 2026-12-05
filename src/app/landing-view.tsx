"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  ChevronDown,
  Clock,
  FilePlus2,
  Lock,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

export interface LandingAgencyCard {
  id: string;
  name: string;
  code: string;
  description: string;
}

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

export function LandingView({
  configured,
  kpis,
  agencies,
}: {
  configured: boolean;
  kpis: {
    total: number;
    inProgress: number;
    completed: number;
    onTimePct: number;
  };
  agencies: LandingAgencyCard[];
}) {
  const router = useRouter();
  const [quickCode, setQuickCode] = useState("");
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const handleQuickTrack = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickCode.trim()) return;
    router.push(`/track/${encodeURIComponent(quickCode.trim().toUpperCase())}`);
  };

  return (
    <div>
      {/* Hero */}
      <section
        className="border-b border-primary-deep text-white"
        style={{
          background:
            "linear-gradient(135deg, #010038 0%, #293A80 62%, #3A5BA8 100%)",
        }}
      >
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-14 lg:grid-cols-12 lg:items-center lg:py-20">
          <div className="space-y-5 lg:col-span-7">
            <Badge variant="accent" className="gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5" />
              Civic Integrity &amp; Transparency System
            </Badge>
            <h1 className="text-3xl font-bold tracking-tight text-white sm:text-5xl">
              Sampaikan Aduan Publik, Pantau Penanganan Secara Terbuka.
            </h1>
            <p className="max-w-2xl text-base text-white/85 sm:text-lg">
              Civitas memastikan setiap laporan warga memiliki penanggung jawab
              instansi yang jelas, tenggat waktu SLA yang terukur, dan riwayat
              penanganan yang terverifikasi secara kriptografis.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Button size="lg" variant="accent" asChild>
                <Link href="/report">
                  <FilePlus2 className="h-4 w-4" />
                  Buat Laporan Sekarang
                </Link>
              </Button>
              <Button
                size="lg"
                variant="outline"
                asChild
                className="border-white/40 bg-transparent text-white hover:bg-white/10 hover:text-white"
              >
                <Link href="/track">
                  <Search className="h-4 w-4" />
                  Lacak Laporan
                </Link>
              </Button>
              <Button
                size="lg"
                variant="ghost"
                asChild
                className="text-white hover:bg-white/10 hover:text-white"
              >
                <Link href="/transparency">
                  Lihat Transparansi
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>

          <div className="lg:col-span-5">
            <Card className="border-primary/20 shadow-sm">
              <CardHeader>
                <CardTitle>Lacak Cepat Kode Tiket</CardTitle>
                <CardDescription>
                  Masukkan kode tracking (contoh: CIV-2026-ABC234)
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <form onSubmit={handleQuickTrack} className="flex gap-2">
                  <Input
                    value={quickCode}
                    onChange={(e) => setQuickCode(e.target.value)}
                    placeholder="CIV-2026-ABC234"
                    className="font-mono uppercase"
                    aria-label="Kode tracking"
                  />
                  <Button type="submit">Cari</Button>
                </form>
                <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                  <Link
                    href="/track"
                    className="font-medium text-primary hover:underline"
                  >
                    Lihat riwayat laporan saya
                  </Link>
                  <span>•</span>
                  <Link
                    href="/demo"
                    className="font-medium text-primary hover:underline"
                  >
                    Portal demo
                  </Link>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Public Stats Summary */}
      <section className="mx-auto max-w-7xl px-4 py-12">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold text-primary">
              Ringkasan Kinerja Pengaduan Publik
            </h2>
            <p className="text-sm text-muted-foreground">
              {configured
                ? "Statistik langsung dari database layanan publik Civitas."
                : "Statistik langsung akan tampil setelah koneksi database dikonfigurasi."}
            </p>
          </div>
          <Link
            href="/transparency"
            className="text-sm font-medium text-accent-strong hover:underline"
          >
            Buka Dashboard Transparansi →
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Total Laporan Masuk</CardDescription>
              <CardTitle className="text-3xl font-bold text-primary">
                {kpis.total}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Tersebar di {agencies.length} instansi layanan publik
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Sedang Ditangani</CardDescription>
              <CardTitle className="text-3xl font-bold text-sla-warning">
                {kpis.inProgress}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Status Diterima &amp; Diproses oleh petugas
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Laporan Selesai</CardDescription>
              <CardTitle className="text-3xl font-bold text-sla-safe">
                {kpis.completed}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Disertai catatan dan bukti penyelesaian
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Ketepatan Waktu SLA</CardDescription>
              <CardTitle className="text-3xl font-bold text-primary">
                {kpis.onTimePct}%
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Dari total laporan yang telah diselesaikan
            </CardContent>
          </Card>
        </div>
      </section>

      {/* How it works & Stages */}
      <section className="border-y bg-card py-12">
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
              <Card key={item.step}>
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
                  <span key={i} className="font-bold text-muted-foreground">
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
      <section className="mx-auto grid max-w-7xl gap-8 px-4 py-12 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-5">
          <Badge variant="outline" className="gap-1">
            <Lock className="h-3 w-3" /> Privasi &amp; Integritas
          </Badge>
          <h2 className="text-2xl font-bold text-primary">
            Transparansi Publik Tanpa Membuka Data Pribadi
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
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
            Instansi Terlibat ({agencies.length} Aktif)
          </h3>
          {agencies.length === 0 ? (
            <Card>
              <CardContent className="p-6 text-xs text-muted-foreground">
                Daftar instansi aktif akan tampil setelah koneksi database
                dikonfigurasi.
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {agencies.map((ag) => (
                <Card key={ag.id}>
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
                        <Building2 className="h-4 w-4 text-accent-strong" />
                        {ag.name}
                      </span>
                      <Badge
                        variant="secondary"
                        className="font-mono text-[10px]"
                      >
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
          )}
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
                    aria-expanded={open}
                    onClick={() => setOpenFaq(open ? null : idx)}
                    className="flex w-full cursor-pointer items-center justify-between px-4 py-3.5 text-left text-sm font-semibold text-foreground"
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
      <footer className="border-t bg-primary py-8 text-primary-foreground">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 text-xs sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-bold">CIVITAS</p>
            <p className="text-primary-foreground/75">
              Building Transparency, Empowering Citizens • Civic Integrity &amp;
              Transparency System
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
