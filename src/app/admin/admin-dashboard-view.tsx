"use client";

import Link from "next/link";
import { STATUS_LABELS } from "@/lib/sla";
import type { AdminDashboardData } from "@/lib/server/admin";
import {
  HorizontalBarChart,
  TrendBarChart,
} from "@/components/shared/simple-charts";
import { StatusBadge } from "@/components/shared/status-badges";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  ShieldCheck,
} from "lucide-react";

export function AdminDashboardView({ data }: { data: AdminDashboardData }) {
  const statusBars = (
    ["NEW", "ACCEPTED", "IN_PROGRESS", "COMPLETED", "REJECTED"] as const
  ).map((st) => ({
    label: STATUS_LABELS[st],
    value: data.statusCounts[st] ?? 0,
    colorClass:
      st === "COMPLETED"
        ? "bg-sla-safe"
        : st === "REJECTED"
          ? "bg-sla-overdue"
          : "bg-primary",
  }));

  const agencyPerf = data.agencyPerformance.map((ag) => ({
    label: ag.code,
    value: ag.onTimePct,
    sublabel: `${ag.totalTickets} tiket`,
    colorClass: ag.onTimePct >= 75 ? "bg-sla-safe" : "bg-sla-warning",
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <Badge variant="outline">Pusat Monitoring Admin</Badge>
          <h1 className="mt-1 text-2xl font-bold text-primary">
            Dashboard Admin Platform
          </h1>
          <p className="text-sm text-muted-foreground">
            Pengawasan lintas instansi, eskalasi SLA ({data.slaMode}), dan
            integritas layanan.
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-md border bg-card px-3 py-1.5 text-xs">
          {data.configured && !data.loadError ? (
            <>
              <CheckCircle2 className="h-4 w-4 text-sla-safe" />
              <span>
                Database Terhubung •{" "}
                {data.cronConfigured
                  ? "Scheduler Eskalasi Siap"
                  : "Scheduler Manual Aktif"}
              </span>
            </>
          ) : (
            <>
              <AlertTriangle className="h-4 w-4 text-sla-warning" />
              <span>Database Belum Terkonfigurasi</span>
            </>
          )}
        </div>
      </div>

      {!data.configured && (
        <div className="flex items-start gap-2.5 rounded-lg border border-sla-warning/40 bg-sla-warning/10 p-3.5 text-xs text-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-sla-warning" />
          <span>
            Layanan database belum aktif di lingkungan ini. Metrik dan tiket
            lintas instansi akan tampil setelah konfigurasi backend tersedia.
          </span>
        </div>
      )}

      {data.loadError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-destructive/40 bg-destructive/10 p-3.5 text-xs text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Gagal memuat ringkasan dashboard admin dari server. Silakan muat
            ulang halaman.
          </span>
        </div>
      )}

      {/* KPIs */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
        {[
          { label: "Total Laporan", val: data.stats.totalTickets },
          {
            label: "Instansi Aktif",
            val: `${data.stats.activeAgencies}/${data.stats.totalAgencies}`,
          },
          {
            label: "Staf Aktif",
            val: `${data.stats.activeStaff}/${data.stats.totalStaff}`,
          },
          { label: "Laporan Aktif", val: data.stats.activeTickets },
          { label: "Selesai", val: data.stats.completedTickets },
          { label: "Overdue SLA", val: data.stats.overdueTickets },
          { label: "Escalated", val: data.stats.escalatedTickets },
        ].map((k) => (
          <Card key={k.label}>
            <CardHeader className="p-4 pb-1">
              <CardDescription className="text-xs">{k.label}</CardDescription>
              <CardTitle className="text-2xl font-bold text-primary">
                {k.val}
              </CardTitle>
            </CardHeader>
          </Card>
        ))}
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="text-base">Tren Laporan 7 Hari</CardTitle>
            <CardDescription>
              Volume laporan masuk dibanding penyelesaian (WIB).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <TrendBarChart data={data.trend} />
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle className="text-base">Distribusi Status</CardTitle>
            <CardDescription>Komposisi status seluruh tiket.</CardDescription>
          </CardHeader>
          <CardContent>
            <HorizontalBarChart data={statusBars} />
          </CardContent>
        </Card>

        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle className="text-base">Kepatuhan SLA Instansi</CardTitle>
            <CardDescription>
              Persentase selesai tepat waktu per instansi.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {agencyPerf.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Belum ada data instansi.
              </p>
            ) : (
              <HorizontalBarChart data={agencyPerf} unit="%" />
            )}
          </CardContent>
        </Card>
      </div>

      {/* Escalation Alerts & Recent Reports */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6 border-sla-overdue/30">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base flex items-center gap-2 text-sla-overdue">
                <AlertTriangle className="h-4 w-4" />
                Escalation Alerts ({data.stats.escalatedTickets})
              </CardTitle>
              <CardDescription>
                {data.stats.pendingEscalationTickets > 0
                  ? `${data.stats.pendingEscalationTickets} tiket melewati SLA belum dieskalasi.`
                  : "Tiket melewati SLA yang memerlukan pengawasan admin."}
              </CardDescription>
            </div>
            <Link
              href="/admin/escalations"
              className="text-xs font-semibold text-primary hover:underline shrink-0"
            >
              Kelola Eskalasi →
            </Link>
          </CardHeader>
          <CardContent className="space-y-2">
            {data.escalatedAlerts.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Belum ada tiket ter-eskalasi saat ini.
              </p>
            ) : (
              data.escalatedAlerts.map((t) => (
                <Link
                  key={t.id}
                  href={`/officer/tickets/${t.id}`}
                  className="flex items-center justify-between rounded-md border p-3 text-xs hover:bg-muted/50"
                >
                  <div className="min-w-0 pr-2">
                    <span className="font-mono font-bold text-primary">
                      {t.trackingCode}
                    </span>
                    <p className="font-medium truncate">{t.title}</p>
                  </div>
                  <Badge variant="overdue">Escalated</Badge>
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-accent-strong" />
                Laporan Terbaru
              </CardTitle>
              <CardDescription>
                Aktivitas tiket terbaru di seluruh instansi.
              </CardDescription>
            </div>
            <Link
              href="/admin/tickets"
              className="text-xs font-semibold text-primary hover:underline shrink-0"
            >
              Semua Laporan →
            </Link>
          </CardHeader>
          <CardContent className="space-y-2">
            {data.recentTickets.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Belum ada laporan yang masuk.
              </p>
            ) : (
              data.recentTickets.map((t) => (
                <Link
                  key={t.id}
                  href={`/officer/tickets/${t.id}`}
                  className="flex items-center justify-between rounded-md border p-3 text-xs hover:bg-muted/50"
                >
                  <div className="min-w-0 pr-2">
                    <span className="font-mono font-semibold text-primary">
                      {t.trackingCode}
                    </span>
                    <p className="font-medium truncate">{t.title}</p>
                  </div>
                  <StatusBadge status={t.status} />
                </Link>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
