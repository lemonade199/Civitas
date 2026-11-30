"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useCivitas } from "@/context/civitas-context";
import {
  getSlaBadgeVariant,
  getSlaHealthLabel,
  getSlaMetrics,
} from "@/lib/sla";
import { PriorityBadge } from "@/components/shared/status-badges";
import { Badge } from "@/components/ui/badge";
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
import type { SlaHealth } from "@/types/civitas";

export default function AdminSlaMonitoringPage() {
  const { tickets, agencies } = useCivitas();
  const [healthFilter, setHealthFilter] = useState<string>("ALL");
  const [agencyFilter, setAgencyFilter] = useState<string>("ALL");

  const enriched = useMemo(() => {
    return tickets
      .map((t) => ({ ticket: t, sla: getSlaMetrics(t) }))
      .filter((item) => {
        if (healthFilter !== "ALL" && item.sla.health !== healthFilter)
          return false;
        if (agencyFilter !== "ALL" && item.ticket.agencyId !== agencyFilter)
          return false;
        return true;
      })
      .sort((a, b) => b.sla.utilizationPct - a.sla.utilizationPct);
  }, [tickets, healthFilter, agencyFilter]);

  const counts = useMemo(() => {
    const map: Record<SlaHealth, number> = {
      SAFE: 0,
      WARNING: 0,
      OVERDUE: 0,
      COMPLETED_ONTIME: 0,
      COMPLETED_LATE: 0,
    };
    tickets.forEach((t) => {
      map[getSlaMetrics(t).health] += 1;
    });
    return map;
  }, [tickets]);

  return (
    <div className="space-y-6">
      <div>
        <Badge variant="outline">FR-04 • SLA Monitoring</Badge>
        <h1 className="mt-1 text-2xl font-bold text-primary">
          Monitoring Service Level Agreement (SLA)
        </h1>
        <p className="text-sm text-muted-foreground">
          Hijau (0–74%), Kuning (75–99%), Merah (&ge;100% dan belum selesai).
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {(
          [
            { key: "SAFE", label: "Aman (0-74%)", variant: "safe" },
            { key: "WARNING", label: "Mendekati (75-99%)", variant: "warning" },
            { key: "OVERDUE", label: "Terlambat (>=100%)", variant: "overdue" },
            { key: "COMPLETED_ONTIME", label: "Selesai Tepat Waktu", variant: "safe" },
            { key: "COMPLETED_LATE", label: "Selesai Terlambat", variant: "overdue" },
          ] as const
        ).map((item) => (
          <Card
            key={item.key}
            className="cursor-pointer hover:border-primary/40"
            onClick={() =>
              setHealthFilter(healthFilter === item.key ? "ALL" : item.key)
            }
          >
            <CardHeader className="p-4 pb-2">
              <CardDescription className="text-xs">
                {item.label}
              </CardDescription>
              <CardTitle className="text-2xl font-bold text-primary">
                {counts[item.key]}
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0">
              <Badge variant={item.variant} className="text-[10px]">
                {healthFilter === item.key ? "Filter Aktif" : "Klik untuk filter"}
              </Badge>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base">
            Detail Utilisasi SLA ({enriched.length} Tiket)
          </CardTitle>
          <select
            value={agencyFilter}
            onChange={(e) => setAgencyFilter(e.target.value)}
            className="h-9 rounded-md border bg-card px-2.5 text-xs"
          >
            <option value="ALL">Semua Instansi</option>
            {agencies.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Kode</TableHead>
                <TableHead>Judul</TableHead>
                <TableHead>Instansi</TableHead>
                <TableHead>Prioritas</TableHead>
                <TableHead>Utilisasi SLA</TableHead>
                <TableHead>Status SLA</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {enriched.map(({ ticket, sla }) => {
                const ag = agencies.find((a) => a.id === ticket.agencyId);
                return (
                  <TableRow key={ticket.id}>
                    <TableCell>
                      <Link
                        href={`/officer/tickets/${ticket.id}`}
                        className="font-mono font-semibold text-primary hover:underline"
                      >
                        {ticket.trackingCode}
                      </Link>
                    </TableCell>
                    <TableCell className="max-w-[240px] truncate font-medium">
                      {ticket.title}
                    </TableCell>
                    <TableCell className="text-xs">{ag?.shortName}</TableCell>
                    <TableCell>
                      <PriorityBadge priority={ticket.priority} />
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {sla.utilizationPct}%
                    </TableCell>
                    <TableCell>
                      <Badge variant={getSlaBadgeVariant(sla.health)}>
                        {getSlaHealthLabel(sla.health)} • {sla.countdownText}
                      </Badge>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
