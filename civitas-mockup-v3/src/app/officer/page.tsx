"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useCivitas } from "@/context/civitas-context";
import { getSlaMetrics } from "@/lib/sla";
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
import { ArrowRight, Clock, Inbox } from "lucide-react";

const PRIORITY_WEIGHT = { EMERGENCY: 4, HIGH: 3, MEDIUM: 2, LOW: 1 };

export default function OfficerDashboardPage() {
  const { tickets, agencies, activeOfficerAgencyId } = useCivitas();
  const [sortBy, setSortBy] = useState<"PRIORITY" | "SLA" | "DATE" | "STATUS">(
    "PRIORITY",
  );

  const agency = agencies.find((a) => a.id === activeOfficerAgencyId);
  const agencyTickets = useMemo(
    () => tickets.filter((t) => t.agencyId === activeOfficerAgencyId),
    [tickets, activeOfficerAgencyId],
  );

  const stats = useMemo(() => {
    const baru = agencyTickets.filter((t) => t.status === "NEW").length;
    const diterima = agencyTickets.filter(
      (t) => t.status === "ACCEPTED",
    ).length;
    const diproses = agencyTickets.filter(
      (t) => t.status === "IN_PROGRESS",
    ).length;
    const selesai = agencyTickets.filter(
      (t) => t.status === "COMPLETED",
    ).length;
    const terlambat = agencyTickets.filter(
      (t) => getSlaMetrics(t).health === "OVERDUE",
    ).length;
    const mendekati = agencyTickets.filter(
      (t) => getSlaMetrics(t).health === "WARNING",
    ).length;
    return {
      total: agencyTickets.length,
      baru,
      diterima,
      diproses,
      selesai,
      terlambat,
      mendekati,
    };
  }, [agencyTickets]);

  const sortedInbox = useMemo(() => {
    const active = agencyTickets.filter(
      (t) => t.status !== "COMPLETED" && t.status !== "REJECTED",
    );
    return [...active].sort((a, b) => {
      if (sortBy === "PRIORITY") {
        return PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
      }
      if (sortBy === "SLA") {
        return getSlaMetrics(a).remainingMs - getSlaMetrics(b).remainingMs;
      }
      if (sortBy === "DATE") {
        return (
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
      }
      return a.status.localeCompare(b.status);
    });
  }, [agencyTickets, sortBy]);

  const recentlyUpdated = useMemo(() => {
    return [...agencyTickets]
      .sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
      )
      .slice(0, 4);
  }, [agencyTickets]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Badge variant="outline">FR-05 • Portal Petugas Instansi</Badge>
          <h1 className="mt-1 text-2xl font-bold text-primary">
            Dashboard Petugas — {agency?.name ?? "Instansi"}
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

      {/* 8 KPIs */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Total Tiket Instansi", val: stats.total, color: "text-primary" },
          { label: "Tiket Baru", val: stats.baru, color: "text-primary" },
          { label: "Tiket Diterima", val: stats.diterima, color: "text-foreground" },
          { label: "Sedang Diproses", val: stats.diproses, color: "text-sla-warning" },
          { label: "Tiket Selesai", val: stats.selesai, color: "text-sla-safe" },
          { label: "Tiket Terlambat", val: stats.terlambat, color: "text-sla-overdue" },
          { label: "Mendekati SLA (75-99%)", val: stats.mendekati, color: "text-sla-warning" },
          { label: "Rata-rata Penanganan", val: "14 jam", color: "text-primary" },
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
              sortedInbox.map((t) => (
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
                      {t.location} • Kel. {t.kelurahan}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <SlaBadge ticket={t} />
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
              <CardTitle className="text-base">Aktivitas Penanganan</CardTitle>
              <CardDescription>
                Tiket masuk vs selesai di instansi Anda.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <TrendBarChart
                data={[
                  { label: "Sen", incoming: 2, resolved: 1 },
                  { label: "Sel", incoming: 3, resolved: 2 },
                  { label: "Rab", incoming: 1, resolved: 2 },
                  { label: "Kam", incoming: 2, resolved: 1 },
                  { label: "Jum", incoming: 3, resolved: 3 },
                  { label: "Sab", incoming: 1, resolved: 1 },
                  { label: "Min", incoming: 1, resolved: 1 },
                ]}
              />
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
              {recentlyUpdated.map((t) => (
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
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
