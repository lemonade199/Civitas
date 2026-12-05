"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { getSlaMetrics } from "@/lib/sla";
import type { OfficerDashboardData } from "@/lib/server/officer";
import {
  PriorityBadge,
  SlaBadge,
  StatusBadge,
} from "@/components/shared/status-badges";
import { TrendBarChart } from "@/components/shared/simple-charts";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AlertCircle, ArrowRight, Clock, Inbox, Info } from "lucide-react";

const PRIORITY_WEIGHT = { EMERGENCY: 4, HIGH: 3, MEDIUM: 2, LOW: 1 };
const WORKFLOW_STATUS_ORDER = {
  NEW: 1,
  ACCEPTED: 2,
  IN_PROGRESS: 3,
  COMPLETED: 4,
  REJECTED: 5,
};

export function OfficerDashboardView({ data }: { data: OfficerDashboardData }) {
  const [sortBy, setSortBy] = useState<"PRIORITY" | "SLA" | "DATE" | "STATUS">(
    "PRIORITY",
  );
  const [nowMs, setNowMs] = useState(data.fetchedAtMs);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const sortedInbox = useMemo(() => {
    const active = data.tickets.filter(
      (t) => t.status !== "COMPLETED" && t.status !== "REJECTED",
    );
    return [...active].sort((a, b) => {
      if (sortBy === "PRIORITY") {
        if (PRIORITY_WEIGHT[b.priority] !== PRIORITY_WEIGHT[a.priority]) {
          return PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
        }
        return b.urgencyScore - a.urgencyScore;
      }
      if (sortBy === "SLA") {
        return (
          getSlaMetrics(a, nowMs, data.slaMode).remainingMs -
          getSlaMetrics(b, nowMs, data.slaMode).remainingMs
        );
      }
      if (sortBy === "DATE") {
        return (
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
      }
      return WORKFLOW_STATUS_ORDER[a.status] - WORKFLOW_STATUS_ORDER[b.status];
    });
  }, [data.tickets, data.slaMode, sortBy, nowMs]);

  const recentlyUpdated = useMemo(() => {
    return [...data.tickets]
      .sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
      )
      .slice(0, 4);
  }, [data.tickets]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Badge variant="outline">FR-05 • Portal Petugas Instansi</Badge>
          <h1 className="mt-1 text-2xl font-bold text-primary">
            Dashboard Petugas — {data.agencyName}
          </h1>
          <p className="text-sm text-muted-foreground">
            Fokus antrean kerja, prioritas urgensi, dan pemantauan tenggat SLA.
          </p>
        </div>
        <Button asChild>
          <Link href="/officer/tickets">
            <Inbox className="h-4 w-4" />
            Buka Semua Tiket Instansi
          </Link>
        </Button>
      </div>

      {!data.configured && (
        <div className="flex items-start gap-2.5 rounded-lg border border-sla-warning/40 bg-sla-warning/10 p-3.5 text-xs text-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-sla-warning" />
          <span>
            Layanan database belum aktif di lingkungan ini. Data tiket akan
            tampil setelah konfigurasi backend tersedia.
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
            Gagal memuat daftar tiket dari server. Silakan muat ulang halaman.
          </span>
        </div>
      )}

      {/* 8 KPIs */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: "Total Tiket Instansi",
            val: data.stats.total,
            color: "text-primary",
          },
          { label: "Tiket Baru", val: data.stats.baru, color: "text-primary" },
          {
            label: "Tiket Diterima",
            val: data.stats.diterima,
            color: "text-foreground",
          },
          {
            label: "Sedang Diproses",
            val: data.stats.diproses,
            color: "text-sla-warning",
          },
          {
            label: "Tiket Selesai",
            val: data.stats.selesai,
            color: "text-sla-safe",
          },
          {
            label: "Tiket Terlambat",
            val: data.stats.terlambat,
            color: "text-sla-overdue",
          },
          {
            label: "Mendekati SLA (75-99%)",
            val: data.stats.mendekati,
            color: "text-sla-warning",
          },
          {
            label: "Rata-rata Penanganan",
            val: data.stats.avgCompletionLabel,
            color: "text-primary",
          },
        ].map((k) => (
          <Card key={k.label}>
            <CardHeader className="pb-1">
              <CardDescription>{k.label}</CardDescription>
              <CardTitle className={`text-2xl font-bold ${k.color}`}>
                {k.val}
              </CardTitle>
            </CardHeader>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Priority Inbox */}
        <Card className="lg:col-span-8">
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Priority Inbox (Tiket Aktif)</CardTitle>
              <CardDescription>
                Urutkan berdasarkan urgensi atau sisa waktu SLA terdekat.
              </CardDescription>
            </div>
            <select
              value={sortBy}
              onChange={(e) =>
                setSortBy(
                  e.target.value as "PRIORITY" | "SLA" | "DATE" | "STATUS",
                )
              }
              className="h-9 rounded-md border bg-card px-2.5 text-xs font-medium"
              aria-label="Urutkan inbox"
            >
              <option value="PRIORITY">Urut: Prioritas</option>
              <option value="SLA">Urut: SLA Terdekat</option>
              <option value="DATE">Urut: Tanggal Masuk</option>
              <option value="STATUS">Urut: Status</option>
            </select>
          </CardHeader>
          <CardContent className="space-y-3">
            {sortedInbox.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Tidak ada tiket aktif pada instansi ini.
              </p>
            ) : (
              sortedInbox.slice(0, 12).map((t) => (
                <Link
                  key={t.id}
                  href={`/officer/tickets/${t.id}`}
                  className="flex flex-col justify-between gap-3 rounded-lg border p-3.5 transition-colors hover:bg-muted/50 sm:flex-row sm:items-center"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-primary">
                        {t.trackingCode}
                      </span>
                      <StatusBadge status={t.status} />
                      <PriorityBadge priority={t.priority} />
                    </div>
                    <p className="font-semibold text-sm text-foreground truncate">
                      {t.title}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {t.locationText}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <SlaBadge ticket={t} nowMs={nowMs} slaMode={data.slaMode} />
                    <ArrowRight className="h-4 w-4 text-muted-foreground" />
                  </div>
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        {/* Right column: Activity & Recently Updated */}
        <div className="lg:col-span-4 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Aktivitas 7 Hari Terakhir
              </CardTitle>
              <CardDescription>
                Tiket masuk vs selesai di instansi Anda.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <TrendBarChart data={data.trend} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Clock className="h-4 w-4 text-accent-strong" />
                Baru Diperbarui
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {recentlyUpdated.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Belum ada pembaruan tiket.
                </p>
              ) : (
                recentlyUpdated.map((t) => (
                  <Link
                    key={t.id}
                    href={`/officer/tickets/${t.id}`}
                    className="block rounded-md border p-2.5 text-xs hover:bg-muted/50"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-semibold text-primary">
                        {t.trackingCode}
                      </span>
                      <StatusBadge status={t.status} />
                    </div>
                    <p className="mt-1 font-medium truncate">{t.title}</p>
                  </Link>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
