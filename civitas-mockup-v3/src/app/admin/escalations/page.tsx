"use client";

import Link from "next/link";
import { useCivitas } from "@/context/civitas-context";
import { getSlaMetrics } from "@/lib/sla";
import { PriorityBadge, StatusBadge } from "@/components/shared/status-badges";
import { Button } from "@/components/ui/button";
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
import { AlertTriangle } from "lucide-react";

export default function AdminEscalationsPage() {
  const { tickets, agencies } = useCivitas();
  const escalatedTickets = tickets.filter((t) => t.isEscalated);

  return (
    <div className="space-y-6">
      <div>
        <Badge variant="overdue" className="gap-1">
          <AlertTriangle className="h-3 w-3" />
          FR-08 • Automatic Escalation
        </Badge>
        <h1 className="mt-1 text-2xl font-bold text-primary">
          Pengelolaan Eskalasi Tiket
        </h1>
        <p className="text-sm text-muted-foreground">
          Tiket yang melewati batas SLA ditandai eskalasi otomatis (idempotent)
          dan masuk panel pengawasan Admin.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Daftar Tiket Ter-eskalasi ({escalatedTickets.length})
          </CardTitle>
          <CardDescription>
            Admin dapat meninjau detail laporan dan berkoordinasi dengan
            instansi terkait.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Kode</TableHead>
                <TableHead>Judul</TableHead>
                <TableHead>Instansi</TableHead>
                <TableHead>Prioritas</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Keterlambatan</TableHead>
                <TableHead>Alasan Eskalasi</TableHead>
                <TableHead>Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {escalatedTickets.map((t) => {
                const ag = agencies.find((a) => a.id === t.agencyId);
                const sla = getSlaMetrics(t);
                return (
                  <TableRow key={t.id}>
                    <TableCell className="font-mono font-semibold text-primary">
                      {t.trackingCode}
                    </TableCell>
                    <TableCell className="max-w-[200px] truncate font-medium">
                      {t.title}
                    </TableCell>
                    <TableCell className="text-xs">{ag?.shortName}</TableCell>
                    <TableCell>
                      <PriorityBadge priority={t.priority} />
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={t.status} />
                    </TableCell>
                    <TableCell className="font-mono text-xs text-sla-overdue">
                      {sla.countdownText}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {t.escalationReason ?? "Melewati SLA 100%"}
                    </TableCell>
                    <TableCell>
                      <Button size="sm" variant="outline" asChild>
                        <Link href={`/officer/tickets/${t.id}`}>Buka</Link>
                      </Button>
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
