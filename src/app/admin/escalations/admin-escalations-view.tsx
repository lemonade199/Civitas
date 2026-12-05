"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { staffFetch } from "@/lib/client/fetch-with-timeout";
import { getSlaMetrics } from "@/lib/sla";
import { formatWibDateTime } from "@/lib/public-tracking";
import type {
  AdminEscalationsData,
  EscalationRunResult,
} from "@/lib/server/admin";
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
import { AlertCircle, AlertTriangle, Info, Loader2, Play } from "lucide-react";

export function AdminEscalationsView({ data }: { data: AdminEscalationsData }) {
  const router = useRouter();
  const [nowMs, setNowMs] = useState(data.fetchedAtMs);
  const [running, setRunning] = useState(false);
  const busyRef = useRef(false);
  const [runError, setRunError] = useState<string | null>(null);
  const [runResult, setRunResult] = useState<EscalationRunResult | null>(null);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const handleRunEscalation = async () => {
    if (busyRef.current || running) return;
    busyRef.current = true;
    setRunning(true);
    setRunError(null);
    setRunResult(null);
    try {
      const res = await staffFetch("/api/admin/escalations/run", {
        method: "POST",
      });
      const json = (await res.json().catch(() => null)) as
        | (EscalationRunResult & { error?: string })
        | null;
      if (!res.ok) {
        setRunError(json?.error ?? "Gagal menjalankan pemeriksaan eskalasi.");
        return;
      }
      if (json) {
        setRunResult(json);
      }
      router.refresh();
    } catch {
      setRunError("Terjadi gangguan koneksi saat menjalankan eskalasi.");
    } finally {
      busyRef.current = false;
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Badge variant="overdue" className="gap-1">
            <AlertTriangle className="h-3 w-3" />
            Eskalasi Otomatis (Idempotent)
          </Badge>
          <h1 className="mt-1 text-2xl font-bold text-primary">
            Pengelolaan Eskalasi Tiket
          </h1>
          <p className="text-sm text-muted-foreground">
            Tiket aktif yang melewati batas SLA ditandai eskalasi otomatis
            tanpa event ganda dan masuk pengawasan Admin.
          </p>
        </div>
        <Button
          onClick={handleRunEscalation}
          disabled={!data.configured || running}
        >
          {running ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Play className="h-4 w-4" />
          )}
          {running ? "Memeriksa..." : "Jalankan Pemeriksaan Eskalasi"}
        </Button>
      </div>

      {!data.configured && (
        <div className="flex items-start gap-2.5 rounded-lg border border-sla-warning/40 bg-sla-warning/10 p-3.5 text-xs text-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-sla-warning" />
          <span>
            Layanan database belum aktif. Daftar eskalasi dan scheduler
            otomatis membutuhkan konfigurasi backend aktif.
          </span>
        </div>
      )}

      {data.loadError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-destructive/40 bg-destructive/10 p-3.5 text-xs text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>Gagal memuat daftar tiket ter-eskalasi dari server.</span>
        </div>
      )}

      {data.configured && data.pendingOverdueCount > 0 && (
        <div className="flex items-start gap-2.5 rounded-lg border border-sla-overdue/40 bg-sla-overdue/10 p-3.5 text-xs text-sla-overdue">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Terdeteksi{" "}
            <strong>{data.pendingOverdueCount} tiket aktif overdue</strong>{" "}
            yang belum ditandai eskalasi. Klik{" "}
            <strong>Jalankan Pemeriksaan Eskalasi</strong> atau tunggu jadwal
            cron berkala.
          </span>
        </div>
      )}

      {runError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{runError}</span>
        </div>
      )}

      {runResult && (
        <div
          role="status"
          className="rounded-lg border border-sla-safe/40 bg-sla-safe/10 p-3 text-xs text-foreground"
        >
          Pemeriksaan selesai: <strong>{runResult.checked}</strong> tiket
          diperiksa, <strong>{runResult.escalated}</strong> dieskalasi baru,{" "}
          <strong>{runResult.alreadyEscalated}</strong> sudah ter-eskalasi
          sebelumnya, <strong>{runResult.failed}</strong> gagal.
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Daftar Tiket Ter-eskalasi ({data.escalatedTickets.length})
          </CardTitle>
          <CardDescription>
            Status scheduler berkala:{" "}
            {data.cronConfigured
              ? "CRON_SECRET aktif (/api/cron/escalate tiap 15 menit)"
              : "CRON_SECRET belum diset — jalankan pemeriksaan manual atau atur CRON_SECRET di deployment."}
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
                <TableHead>Waktu Eskalasi</TableHead>
                <TableHead>Alasan</TableHead>
                <TableHead>Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.escalatedTickets.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={9}
                    className="py-8 text-center text-muted-foreground"
                  >
                    Belum ada tiket yang ter-eskalasi.
                  </TableCell>
                </TableRow>
              ) : (
                data.escalatedTickets.map((t) => {
                  const sla = getSlaMetrics(t, nowMs, data.slaMode);
                  return (
                    <TableRow key={t.id}>
                      <TableCell className="font-mono font-semibold text-primary">
                        {t.trackingCode}
                      </TableCell>
                      <TableCell className="max-w-[200px] truncate font-medium">
                        {t.title}
                      </TableCell>
                      <TableCell className="text-xs">{t.agencyCode}</TableCell>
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
                        {t.escalatedAt
                          ? (formatWibDateTime(t.escalatedAt) ?? t.escalatedAt)
                          : "-"}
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
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
