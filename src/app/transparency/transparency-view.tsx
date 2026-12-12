"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { TransparencyDashboardData } from "@/lib/server/transparency";
import {
  computeTransparencyAnalytics,
  filterTransparencyTickets,
  type TransparencyDateRange,
} from "@/lib/transparency";
import { STATUS_LABELS } from "@/lib/sla";
import {
  PublicHorizontalBarChart,
  PublicTrendBarChart,
} from "@/components/shared/transparency-charts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { AlertCircle, Info, RotateCcw, ShieldCheck } from "lucide-react";

const DATE_RANGE_OPTIONS: Array<{
  value: TransparencyDateRange;
  label: string;
}> = [
  { value: "ALL", label: "Semua Waktu" },
  { value: "30D", label: "30 Hari Terakhir" },
  { value: "7D", label: "7 Hari Terakhir" },
  { value: "3D", label: "3 Hari Terakhir" },
];

export function TransparencyView({
  data,
}: {
  data: TransparencyDashboardData;
}) {
  const [dateRange, setDateRange] = useState<TransparencyDateRange>("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [agencyFilter, setAgencyFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const categories = useMemo(
    () =>
      Array.from(new Set(data.tickets.map((t) => t.category))).sort((a, b) =>
        a.localeCompare(b),
      ),
    [data.tickets],
  );

  const activeAgencies = useMemo(
    () => data.agencies.filter((a) => a.isActive),
    [data.agencies],
  );

  const filteredTickets = useMemo(
    () =>
      filterTransparencyTickets(
        data.tickets,
        {
          range: dateRange,
          category: categoryFilter,
          agencyId: agencyFilter,
          status: statusFilter,
        },
        data.fetchedAtMs,
      ),
    [
      data.tickets,
      data.fetchedAtMs,
      dateRange,
      categoryFilter,
      agencyFilter,
      statusFilter,
    ],
  );

  const analytics = useMemo(
    () =>
      computeTransparencyAnalytics(
        filteredTickets,
        data.agencies,
        data.fetchedAtMs,
      ),
    [filteredTickets, data.agencies, data.fetchedAtMs],
  );

  const hasActiveFilters =
    dateRange !== "ALL" ||
    categoryFilter !== "ALL" ||
    agencyFilter !== "ALL" ||
    statusFilter !== "ALL";

  const resetFilters = () => {
    setDateRange("ALL");
    setCategoryFilter("ALL");
    setAgencyFilter("ALL");
    setStatusFilter("ALL");
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Badge variant="secondary" className="mb-2">
            Transparansi Publik
          </Badge>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Dashboard Transparansi Kinerja Instansi
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Statistik agregat layanan publik berdasarkan data langsung sistem,
            waktu respons, penyelesaian, dan kepatuhan SLA per instansi.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline">
            Mode SLA:{" "}
            {data.slaMode === "BUSINESS" ? "Jam Kerja WIB" : "Kalender 24/7"}
          </Badge>
          <Button variant="outline" size="sm" asChild>
            <Link href="/track">Lacak Laporan &amp; Audit</Link>
          </Button>
        </div>
      </div>

      {!data.configured && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-sla-warning"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            Koneksi database Supabase belum dikonfigurasi pada environment ini.
            Statistik publik akan tampil otomatis setelah kredensial backend
            tersedia.
          </p>
        </div>
      )}

      {data.configured && data.loadError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            Gagal memuat data transparansi dari server. Silakan muat ulang
            halaman beberapa saat lagi.
          </p>
        </div>
      )}

      {data.truncated && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-lg border bg-muted/50 p-3 text-xs text-muted-foreground"
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            Menampilkan agregasi dari {data.tickets.length.toLocaleString("id-ID")}{" "}
            laporan terbaru dari total{" "}
            {data.totalCount.toLocaleString("id-ID")} laporan tercatat.
          </p>
        </div>
      )}

      {/* Filter Toolbar */}
      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label
              htmlFor="trans-range"
              className="mb-1 block text-xs font-medium text-muted-foreground"
            >
              Periode Laporan
            </label>
            <select
              id="trans-range"
              value={dateRange}
              onChange={(e) =>
                setDateRange(e.target.value as TransparencyDateRange)
              }
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              {DATE_RANGE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="trans-category"
              className="mb-1 block text-xs font-medium text-muted-foreground"
            >
              Kategori
            </label>
            <select
              id="trans-category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="ALL">Semua Kategori</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="trans-agency"
              className="mb-1 block text-xs font-medium text-muted-foreground"
            >
              Instansi
            </label>
            <select
              id="trans-agency"
              value={agencyFilter}
              onChange={(e) => setAgencyFilter(e.target.value)}
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="ALL">Semua Instansi</option>
              {activeAgencies.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.code})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="trans-status"
              className="mb-1 block text-xs font-medium text-muted-foreground"
            >
              Status
            </label>
            <select
              id="trans-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="ALL">Semua Status</option>
              {Object.entries(STATUS_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end">
            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={resetFilters}
              disabled={!hasActiveFilters}
            >
              <RotateCcw className="h-4 w-4" />
              Reset Filter
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* 8 Real KPIs */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="p-4">
            <CardDescription>Total Laporan</CardDescription>
            <CardTitle className="text-2xl">{analytics.kpis.total}</CardTitle>
            <p className="text-xs text-muted-foreground">
              {analytics.kpis.totalTransfers} kali pengalihan antar-instansi
            </p>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="p-4">
            <CardDescription>Laporan Selesai</CardDescription>
            <CardTitle className="text-2xl text-sla-safe">
              {analytics.kpis.completed}
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              {analytics.kpis.total > 0
                ? `${Math.round((analytics.kpis.completed / analytics.kpis.total) * 100)}% dari total`
                : "0% dari total"}
            </p>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="p-4">
            <CardDescription>Sedang Diproses</CardDescription>
            <CardTitle className="text-2xl text-primary">
              {analytics.kpis.inProgress}
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              {analytics.kpis.open} baru terbuka • {analytics.kpis.rejected}{" "}
              ditolak
            </p>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="p-4">
            <CardDescription>Terlambat Aktif</CardDescription>
            <CardTitle className="text-2xl text-destructive">
              {analytics.kpis.overdue}
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              {analytics.kpis.escalated} laporan tercatat eskalasi
            </p>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="p-4">
            <CardDescription>Tepat Waktu SLA</CardDescription>
            <CardTitle className="text-2xl text-accent-strong">
              {analytics.kpis.onTimePct}%
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              {analytics.kpis.onTimeCount} dari {analytics.kpis.completed}{" "}
              laporan selesai
            </p>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="p-4">
            <CardDescription>Rata-rata Respons Awal</CardDescription>
            <CardTitle className="text-2xl">
              {analytics.kpis.avgResponseLabel}
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Dari {analytics.kpis.responseSampleCount} tiket yang sudah
              direspons
            </p>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="p-4">
            <CardDescription>Rata-rata Penyelesaian</CardDescription>
            <CardTitle className="text-2xl">
              {analytics.kpis.avgResolutionLabel}
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Dari {analytics.kpis.resolutionSampleCount} tiket berstatus
              selesai
            </p>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="p-4">
            <CardDescription>Selesai Melewati SLA</CardDescription>
            <CardTitle className="text-2xl text-sla-warning">
              {analytics.kpis.lateCompleted}
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Tetap dipantau hingga tuntas
            </p>
          </CardHeader>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Tren Laporan 7 Hari Terakhir (WIB)
            </CardTitle>
            <CardDescription>
              Perbandingan jumlah laporan masuk dan laporan selesai per hari.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <PublicTrendBarChart
              data={analytics.trend7Days}
              ariaLabel="Grafik tren laporan masuk dan selesai 7 hari terakhir"
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Distribusi Kategori</CardTitle>
            <CardDescription>
              Sebaran pengaduan masyarakat berdasarkan bidang permasalahan.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <PublicHorizontalBarChart
              data={analytics.categoryDistribution}
              ariaLabel="Distribusi laporan berdasarkan kategori"
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Distribusi Prioritas</CardTitle>
            <CardDescription>
              Tingkat urgensi hasil smart triage berbasis aturan.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <PublicHorizontalBarChart
              data={analytics.priorityDistribution}
              ariaLabel="Distribusi laporan berdasarkan tingkat prioritas"
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Distribusi Status</CardTitle>
            <CardDescription>
              Proporsi posisi penanganan tiket publik saat ini.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <PublicHorizontalBarChart
              data={analytics.statusDistribution}
              ariaLabel="Distribusi laporan berdasarkan status penanganan"
            />
          </CardContent>
        </Card>
      </div>

      {/* Agency Comparison Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Perbandingan Kinerja Instansi
          </CardTitle>
          <CardDescription>
            Diurutkan berdasarkan persentase ketepatan waktu SLA, jumlah
            laporan selesai, dan total beban tiket.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {analytics.agencyComparison.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Belum ada data kinerja instansi yang tersedia untuk filter ini.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Instansi</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead className="text-right">Selesai</TableHead>
                    <TableHead className="text-right">Diproses</TableHead>
                    <TableHead className="text-right">Terlambat</TableHead>
                    <TableHead className="text-right">Pengalihan</TableHead>
                    <TableHead className="text-right">
                      Tepat Waktu SLA
                    </TableHead>
                    <TableHead className="text-right">
                      Rata-rata Respons
                    </TableHead>
                    <TableHead className="text-right">
                      Rata-rata Selesai
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {analytics.agencyComparison.map((row) => (
                    <TableRow key={row.agencyId}>
                      <TableCell className="font-medium">
                        {row.agencyName}{" "}
                        <span className="text-xs text-muted-foreground">
                          ({row.agencyCode})
                        </span>
                      </TableCell>
                      <TableCell className="text-right font-mono">
                        {row.total}
                      </TableCell>
                      <TableCell className="text-right font-mono text-sla-safe">
                        {row.completed}
                      </TableCell>
                      <TableCell className="text-right font-mono">
                        {row.inProgress}
                      </TableCell>
                      <TableCell className="text-right font-mono text-destructive">
                        {row.overdue}
                      </TableCell>
                      <TableCell className="text-right font-mono">
                        {row.transfers}
                      </TableCell>
                      <TableCell className="text-right">
                        <Badge
                          variant={
                            row.onTimePct >= 75
                              ? "safe"
                              : row.completed === 0
                                ? "secondary"
                                : "warning"
                          }
                        >
                          {row.onTimePct}%
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs">
                        {row.avgResponseLabel}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs">
                        {row.avgResolutionLabel}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Methodology & Privacy Notice */}
      <Card className="border-primary/20 bg-muted/30">
        <CardContent className="flex items-start gap-3 p-4 text-xs text-muted-foreground">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <div className="space-y-1">
            <p className="font-medium text-foreground">
              Metodologi Perhitungan &amp; Perlindungan Privasi
            </p>
            <p>
              Waktu respons dihitung dari saat laporan dibuat hingga aksi
              penanganan pertama oleh petugas. Waktu penyelesaian dihitung dari
              saat laporan dibuat hingga berstatus Selesai. Dashboard ini hanya
              mempublikasikan statistik agregat tanpa menampilkan identitas
              pelapor maupun catatan internal petugas.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
