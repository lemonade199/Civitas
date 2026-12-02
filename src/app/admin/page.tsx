"use client";

import Link from "next/link";
import { useCivitas } from "@/context/civitas-context";
import { STATUS_LABELS, getSlaMetrics } from "@/lib/sla";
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
import { AlertTriangle, CheckCircle2, ShieldCheck } from "lucide-react";

export default function AdminDashboardPage() {
  const { tickets, agencies, users } = useCivitas();

  const total = tickets.length;
  const active = tickets.filter(
    (t) => t.status !== "COMPLETED" && t.status !== "REJECTED",
  ).length;
  const completed = tickets.filter((t) => t.status === "COMPLETED").length;
  const overdue = tickets.filter(
    (t) => getSlaMetrics(t).health === "OVERDUE",
  ).length;
  const escalated = tickets.filter((t) => t.isEscalated);

  const statusBars = (
    ["NEW", "ACCEPTED", "IN_PROGRESS", "COMPLETED", "REJECTED"] as const
  ).map((st) => ({
    label: STATUS_LABELS[st],
    value: tickets.filter((t) => t.status === st).length,
    colorClass:
      st === "COMPLETED"
        ? "bg-sla-safe"
        : st === "REJECTED"
          ? "bg-sla-overdue"
          : "bg-primary",
  }));

  const agencyPerf = agencies.map((ag) => {
    const agTickets = tickets.filter((t) => t.agencyId === ag.id);
    const done = agTickets.filter((t) => t.status === "COMPLETED");
    const onTime = done.filter(
      (t) => getSlaMetrics(t).health === "COMPLETED_ONTIME",
    ).length;
    const pct = done.length > 0 ? Math.round((onTime / done.length) * 100) : 0;
    return {
      label: ag.shortName,
      value: pct,
      sublabel: `${agTickets.length} tiket`,
      colorClass: pct >= 75 ? "bg-sla-safe" : "bg-sla-warning",
    };
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <Badge variant="outline">FR-10 • Pusat Monitoring Admin</Badge>
          <h1 className="mt-1 text-2xl font-bold text-primary">
            Dashboard Admin Platform
          </h1>
          <p className="text-sm text-muted-foreground">
            Pengawasan lintas instansi, eskalasi SLA, dan integritas audit.
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-md border bg-card px-3 py-1.5 text-xs">
          <CheckCircle2 className="h-4 w-4 text-sla-safe" />
          <span>System Health: Normal (Scheduler & Audit Chain Aktif)</span>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
        {[
          { label: "Total Laporan", val: total },
          { label: "Total Instansi", val: agencies.length },
          { label: "Total Petugas", val: users.length },
          { label: "Laporan Aktif", val: active },
          { label: "Selesai", val: completed },
          { label: "Overdue SLA", val: overdue },
          { label: "Escalated", val: escalated.length },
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
              Volume laporan masuk dibanding penyelesaian.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <TrendBarChart
              data={[
                { label: "H-6", incoming: 4, resolved: 3 },
                { label: "H-5", incoming: 6, resolved: 4 },
                { label: "H-4", incoming: 5, resolved: 5 },
                { label: "H-3", incoming: 7, resolved: 4 },
                { label: "H-2", incoming: 4, resolved: 5 },
                { label: "H-1", incoming: 3, resolved: 3 },
                { label: "Hari Ini", incoming: 3, resolved: 2 },
              ]}
            />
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
            <HorizontalBarChart data={agencyPerf} unit="%" />
          </CardContent>
        </Card>
      </div>

      {/* Escalation Alerts & Recent Reports */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6 border-sla-overdue/30">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base flex items-center gap-2 text-sla-overdue">
                <AlertTriangle className="h-4 w-4" />
                Escalation Alerts ({escalated.length})
              </CardTitle>
              <CardDescription>
                Tiket melewati SLA yang memerlukan intervensi admin.
              </CardDescription>
            </div>
            <Link
              href="/admin/escalations"
              className="text-xs font-semibold text-primary hover:underline"
            >
              Kelola Eskalasi →
            </Link>
          </CardHeader>
          <CardContent className="space-y-2">
            {escalated.slice(0, 5).map((t) => (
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
            ))}
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader className="flex flex-row items-center justify-between">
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
              className="text-xs font-semibold text-primary hover:underline"
            >
              Semua Laporan →
            </Link>
          </CardHeader>
          <CardContent className="space-y-2">
            {tickets.slice(0, 5).map((t) => (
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
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
