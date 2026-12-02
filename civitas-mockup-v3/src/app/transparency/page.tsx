"use client";

import { useMemo, useState } from "react";
import { useCivitas } from "@/context/civitas-context";
import { PRIORITY_LABELS, STATUS_LABELS, getSlaMetrics } from "@/lib/sla";
import {
  HorizontalBarChart,
  TrendBarChart,
} from "@/components/shared/simple-charts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Info } from "lucide-react";

export default function TransparencyDashboardPage() {
  const { tickets, agencies } = useCivitas();
  const [dateRange, setDateRange] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [agencyFilter, setAgencyFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [showMore, setShowMore] = useState(false);
  const [referenceNow] = useState(() => Date.now());

  const categories = useMemo(
    () => Array.from(new Set(tickets.map((t) => t.category))),
    [tickets],
  );

  const filtered = useMemo(() => {
    return tickets.filter((t) => {
      if (categoryFilter !== "ALL" && t.category !== categoryFilter)
        return false;
      if (agencyFilter !== "ALL" && t.agencyId !== agencyFilter) return false;
      if (statusFilter !== "ALL" && t.status !== statusFilter) return false;
      if (dateRange === "7D") {
        if (referenceNow - new Date(t.createdAt).getTime() > 7 * 86_400_000)
          return false;
      } else if (dateRange === "3D") {
        if (referenceNow - new Date(t.createdAt).getTime() > 3 * 86_400_000)
          return false;
      }
      return true;
    });
  }, [tickets, categoryFilter, agencyFilter, statusFilter, dateRange, referenceNow]);

  const total = filtered.length;
  const completed = filtered.filter((t) => t.status === "COMPLETED");
  const inProgress = filtered.filter(
    (t) => t.status === "IN_PROGRESS" || t.status === "ACCEPTED",
  );
  const open = filtered.filter((t) => t.status === "NEW");
  const overdue = filtered.filter(
    (t) => getSlaMetrics(t).health === "OVERDUE",
  );
  const onTimeCount = completed.filter(
    (t) => getSlaMetrics(t).health === "COMPLETED_ONTIME",
  ).length;
  const onTimePct =
    completed.length > 0
      ? Math.round((onTimeCount / completed.length) * 100)
      : 0;

  const avgResolveHours = useMemo(() => {
    if (completed.length === 0) return 0;
    const sumMs = completed.reduce((acc, t) => {
      const end = t.completedAt
        ? new Date(t.completedAt).getTime()
        : new Date(t.updatedAt).getTime();
      return acc + Math.max(end - new Date(t.createdAt).getTime(), 0);
    }, 0);
    return Math.round(sumMs / completed.length / 3_600_000);
  }, [completed]);

  const categoryBars = useMemo(() => {
    return categories.map((cat) => ({
      label: cat,
      value: filtered.filter((t) => t.category === cat).length,
      colorClass: "bg-primary",
    }));
  }, [categories, filtered]);

  const priorityBars = useMemo(() => {
    return (["EMERGENCY", "HIGH", "MEDIUM", "LOW"] as const).map((p) => ({
      label: PRIORITY_LABELS[p],
      value: filtered.filter((t) => t.priority === p).length,
      colorClass:
        p === "EMERGENCY"
          ? "bg-sla-overdue"
          : p === "HIGH"
            ? "bg-sla-warning"
            : "bg-accent",
    }));
  }, [filtered]);

  const agencyRanking = useMemo(() => {
    return agencies
      .map((ag) => {
        const agTickets = filtered.filter((t) => t.agencyId === ag.id);
        const agDone = agTickets.filter((t) => t.status === "COMPLETED");
        const agOnTime = agDone.filter(
          (t) => getSlaMetrics(t).health === "COMPLETED_ONTIME",
        ).length;
        const agTransfers = agTickets.reduce((s, t) => s + t.transferCount, 0);
        const rate =
          agTickets.length > 0
            ? Math.round((agDone.length / agTickets.length) * 100)
            : 0;
        const slaPct =
          agDone.length > 0 ? Math.round((agOnTime / agDone.length) * 100) : 0;
        return {
          agency: ag,
          total: agTickets.length,
          completed: agDone.length,
          overdue: agTickets.filter(
            (t) => getSlaMetrics(t).health === "OVERDUE",
          ).length,
          transfers: agTransfers,
          completionRate: rate,
          slaPct,
        };
      })
      .sort((a, b) => b.slaPct - a.slaPct);
  }, [agencies, filtered]);

  const trendData = [
    { label: "H-6", incoming: 4, resolved: 3 },
    { label: "H-5", incoming: 6, resolved: 4 },
    { label: "H-4", incoming: 5, resolved: 5 },
    { label: "H-3", incoming: 7, resolved: 4 },
    { label: "H-2", incoming: 4, resolved: 5 },
    { label: "H-1", incoming: 3, resolved: 3 },
    { label: "Hari Ini", incoming: 3, resolved: 2 },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Badge variant="accent">FR-06 • Data Simulasi Publik</Badge>
          <h1 className="mt-2 text-2xl font-bold text-primary sm:text-3xl">
            Dashboard Transparansi Publik
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Metrik agregat kinerja penanganan aduan dan kepatuhan SLA tanpa
            mengungkap identitas pelapor.
          </p>
        </div>
        <Badge variant="outline" className="text-xs">
          Label: Dataset Simulasi (32 Tiket)
        </Badge>
      </div>

      {/* Plain-language summary */}
      <Card className="rounded-3xl border-primary/20 bg-muted">
        <CardContent className="flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <div>
            <p className="text-base font-semibold text-primary">Ringkasan singkat</p>
            <p className="mt-2 text-xl leading-relaxed text-primary-deep">
              Dari <strong>{total}</strong> laporan, <strong>{completed.length}</strong> sudah
              selesai. Sebanyak <strong>{onTimePct}%</strong> diselesaikan tepat waktu, dan{" "}
              <strong>{overdue.length}</strong> laporan sudah melewati batas waktu.
            </p>
          </div>
          <Button
            variant="outline"
            size="lg"
            className="h-14 shrink-0 rounded-full px-6 text-base"
            onClick={() => window.print()}
          >
            Cetak ringkasan
          </Button>
        </CardContent>
      </Card>

      {/* Filters */}
      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">
              Rentang Tanggal
            </label>
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value)}
              className="h-9 w-full rounded-md border bg-card px-2.5 text-sm"
            >
              <option value="ALL">Semua Waktu</option>
              <option value="7D">7 Hari Terakhir</option>
              <option value="3D">3 Hari Terakhir</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">
              Kategori
            </label>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-9 w-full rounded-md border bg-card px-2.5 text-sm"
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
            <label className="mb-1 block text-xs font-medium text-muted-foreground">
              Instansi
            </label>
            <select
              value={agencyFilter}
              onChange={(e) => setAgencyFilter(e.target.value)}
              className="h-9 w-full rounded-md border bg-card px-2.5 text-sm"
            >
              <option value="ALL">Semua Instansi</option>
              {agencies.map((ag) => (
                <option key={ag.id} value={ag.id}>
                  {ag.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">
              Status
            </label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 w-full rounded-md border bg-card px-2.5 text-sm"
            >
              <option value="ALL">Semua Status</option>
              {(Object.keys(STATUS_LABELS) as Array<keyof typeof STATUS_LABELS>).map(
                (st) => (
                  <option key={st} value={st}>
                    {STATUS_LABELS[st]}
                  </option>
                ),
              )}
            </select>
          </div>
        </CardContent>
      </Card>

      {/* 8 KPIs */}
      <div className="scale-grid grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Total Laporan", val: total, sub: "Sesuai filter aktif" },
          {
            label: "Laporan Selesai",
            val: completed.length,
            sub: "Dengan bukti penyelesaian",
          },
          {
            label: "Dalam Proses",
            val: inProgress.length,
            sub: "Diterima & sedang ditangani",
          },
          { label: "Laporan Terbuka", val: open.length, sub: "Status Baru" },
          {
            label: "Laporan Terlambat",
            val: overdue.length,
            sub: "Melewati batas SLA aktif",
          },
          {
            label: "Tepat Waktu (SLA)",
            val: `${onTimePct}%`,
            sub: `${onTimeCount} dari ${completed.length} selesai`,
          },
          {
            label: "Rata-rata Respons",
            val: "25 mnt",
            sub: "Waktu hingga diterima petugas",
          },
          {
            label: "Rata-rata Penyelesaian",
            val: `${avgResolveHours} jam`,
            sub: "Dari laporan masuk hingga selesai",
          },
        ]
          .filter((_, i) => showMore || i < 4)
          .map((kpi) => (
          <Card key={kpi.label}>
            <CardHeader className="pb-1">
              <CardDescription>{kpi.label}</CardDescription>
              <CardTitle className="text-2xl font-bold text-primary">
                {kpi.val}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              {kpi.sub}
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="flex justify-center">
        <Button
          variant="outline"
          size="lg"
          className="h-14 rounded-full px-7 text-base"
          onClick={() => setShowMore((v) => !v)}
          aria-expanded={showMore}
        >
          {showMore ? "Sembunyikan detail" : "Lihat semua indikator dan grafik"}
        </Button>
      </div>

      {/* Charts with Context */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>Tren Laporan Masuk vs Selesai (7 Hari)</CardTitle>
            <CardDescription>
              Membandingkan volume aduan harian dengan kapasitas penyelesaian
              instansi.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <TrendBarChart data={trendData} />
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>Distribusi Berdasarkan Kategori</CardTitle>
            <CardDescription>
              Menunjukkan sektor layanan publik yang paling banyak dikeluhkan
              warga.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <HorizontalBarChart data={categoryBars} />
          </CardContent>
        </Card>

        <Card className={showMore ? "lg:col-span-6" : "hidden"}>
          <CardHeader>
            <CardTitle>Distribusi Prioritas Triage</CardTitle>
            <CardDescription>
              Proporsi tingkat urgensi laporan hasil klasifikasi Smart Triage.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <HorizontalBarChart data={priorityBars} />
          </CardContent>
        </Card>

        <Card className={showMore ? "lg:col-span-6" : "hidden"}>
          <CardHeader>
            <CardTitle>Perbandingan Kepatuhan SLA Instansi</CardTitle>
            <CardDescription>
              Persentase laporan yang diselesaikan sebelum melewati batas waktu
              SLA.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <HorizontalBarChart
              unit="%"
              data={agencyRanking.map((r) => ({
                label: r.agency.shortName,
                value: r.slaPct,
                sublabel: `${r.completed}/${r.total} selesai`,
                colorClass: r.slaPct >= 75 ? "bg-sla-safe" : "bg-sla-warning",
              }))}
            />
          </CardContent>
        </Card>
      </div>

      {/* Ranking Table */}
      <Card>
        <CardHeader>
          <CardTitle>Ranking & Detail Performa Instansi</CardTitle>
          <CardDescription>
            Diurutkan berdasarkan tingkat ketepatan waktu penyelesaian SLA.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Instansi</TableHead>
                <TableHead>Total</TableHead>
                <TableHead>Selesai</TableHead>
                <TableHead>Terlambat</TableHead>
                <TableHead>Pengalihan</TableHead>
                <TableHead>Ketepatan SLA</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {agencyRanking.map((row) => (
                <TableRow key={row.agency.id}>
                  <TableCell className="font-semibold text-primary">
                    {row.agency.name}
                  </TableCell>
                  <TableCell>{row.total}</TableCell>
                  <TableCell>{row.completed}</TableCell>
                  <TableCell>
                    {row.overdue > 0 ? (
                      <Badge variant="overdue">{row.overdue}</Badge>
                    ) : (
                      "0"
                    )}
                  </TableCell>
                  <TableCell>{row.transfers}x</TableCell>
                  <TableCell>
                    <Badge variant={row.slaPct >= 75 ? "safe" : "warning"}>
                      {row.slaPct}%
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Methodology */}
      <Card className="bg-muted/40">
        <CardContent className="flex items-start gap-3 p-4 text-xs text-muted-foreground">
          <Info className="h-4 w-4 shrink-0 text-primary mt-0.5" />
          <div>
            <p className="font-semibold text-foreground">
              Metode Penghitungan Statistik
            </p>
            <p className="mt-0.5">
              Ketepatan waktu SLA dihitung dari persentase tiket berstatus
              SELESAI dengan waktu penyelesaian kurang dari atau sama dengan
              deadline SLA awal. Pengalihan antarinstansi tidak me-reset SLA.
              Seluruh angka di halaman ini menggunakan dataset simulasi.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
