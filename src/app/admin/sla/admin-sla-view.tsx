"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { staffFetch } from "@/lib/client/fetch-with-timeout";
import {
  formatSlaMinutesLabel,
  getSlaBadgeVariant,
  getSlaHealthLabel,
  getSlaMetrics,
  type SlaHealth,
} from "@/lib/sla";
import type { AdminSlaData, AdminTicketRow } from "@/lib/server/admin";
import { PriorityBadge } from "@/components/shared/status-badges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { AlertCircle, Info } from "lucide-react";

export function AdminSlaView({ data }: { data: AdminSlaData }) {
  const router = useRouter();
  const [healthFilter, setHealthFilter] = useState<string>("ALL");
  const [agencyFilter, setAgencyFilter] = useState<string>("ALL");
  const [nowMs, setNowMs] = useState(data.fetchedAtMs);

  const [editingTicket, setEditingTicket] = useState<AdminTicketRow | null>(
    null,
  );
  const [newMinutes, setNewMinutes] = useState(1440);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const enriched = useMemo(() => {
    return data.tickets
      .map((t) => ({
        ticket: t,
        sla: getSlaMetrics(t, nowMs, data.slaMode),
      }))
      .filter((item) => {
        if (healthFilter !== "ALL" && item.sla.health !== healthFilter) {
          return false;
        }
        if (agencyFilter !== "ALL" && item.ticket.agencyId !== agencyFilter) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.sla.utilizationPct - a.sla.utilizationPct);
  }, [data.tickets, data.slaMode, healthFilter, agencyFilter, nowMs]);

  const counts = useMemo(() => {
    const map: Record<SlaHealth, number> = {
      SAFE: 0,
      WARNING: 0,
      OVERDUE: 0,
      COMPLETED_ONTIME: 0,
      COMPLETED_LATE: 0,
      REJECTED: 0,
    };
    data.tickets.forEach((t) => {
      map[getSlaMetrics(t, nowMs, data.slaMode).health] += 1;
    });
    return map;
  }, [data.tickets, data.slaMode, nowMs]);

  const handleOpenEdit = (ticket: AdminTicketRow) => {
    setError(null);
    setFeedback(null);
    setEditingTicket(ticket);
    setNewMinutes(ticket.slaDurationMinutes);
    setReason("");
  };

  const handleSaveSla = async () => {
    if (!editingTicket || busyRef.current || busy) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      const res = await staffFetch(`/api/admin/tickets/${editingTicket.id}/sla`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slaDurationMinutes: Number(newMinutes),
          reason: reason.trim(),
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!res.ok) {
        setError(json?.error ?? "Gagal memperbarui target SLA.");
        return;
      }
      setFeedback(
        `Target SLA untuk ${editingTicket.trackingCode} diperbarui menjadi ${formatSlaMinutesLabel(Number(newMinutes))}.`,
      );
      setEditingTicket(null);
      router.refresh();
    } catch {
      setError("Terjadi gangguan koneksi ke server.");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <Badge variant="outline">Monitoring SLA • Mode {data.slaMode}</Badge>
        <h1 className="mt-1 text-2xl font-bold text-primary">
          Monitoring Service Level Agreement (SLA)
        </h1>
        <p className="text-sm text-muted-foreground">
          Hijau (0–74%), Kuning (75–99%), Merah (&ge;100% dan belum selesai).
          Perubahan SLA hanya oleh Admin dan wajib disertai alasan.
        </p>
      </div>

      {!data.configured && (
        <div className="flex items-start gap-2.5 rounded-lg border border-sla-warning/40 bg-sla-warning/10 p-3.5 text-xs text-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-sla-warning" />
          <span>
            Layanan database belum aktif. Data SLA akan tampil setelah backend
            terkonfigurasi.
          </span>
        </div>
      )}

      {data.loadError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-destructive/40 bg-destructive/10 p-3.5 text-xs text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>Gagal memuat data SLA dari server.</span>
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className="rounded-lg border border-sla-safe/40 bg-sla-safe/10 p-3 text-xs font-medium text-sla-safe"
        >
          {feedback}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {(
          [
            { key: "SAFE", label: "Aman (0-74%)", variant: "safe" },
            { key: "WARNING", label: "Mendekati (75-99%)", variant: "warning" },
            { key: "OVERDUE", label: "Terlambat (>=100%)", variant: "overdue" },
            {
              key: "COMPLETED_ONTIME",
              label: "Selesai Tepat Waktu",
              variant: "safe",
            },
            {
              key: "COMPLETED_LATE",
              label: "Selesai Terlambat",
              variant: "overdue",
            },
          ] as const
        ).map((item) => {
          const selected = healthFilter === item.key;
          return (
            <button
              key={item.key}
              type="button"
              aria-pressed={selected}
              onClick={() => setHealthFilter(selected ? "ALL" : item.key)}
              className={`rounded-lg border bg-card text-left transition-colors hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer ${
                selected ? "border-primary ring-1 ring-primary" : ""
              }`}
            >
              <div className="p-4 pb-2">
                <p className="text-xs text-muted-foreground">{item.label}</p>
                <p className="mt-1 text-2xl font-bold text-primary">
                  {counts[item.key]}
                </p>
              </div>
              <div className="p-4 pt-0">
                <Badge variant={item.variant} className="text-[10px]">
                  {selected ? "Filter Aktif" : "Klik untuk filter"}
                </Badge>
              </div>
            </button>
          );
        })}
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
            aria-label="Filter instansi SLA"
          >
            <option value="ALL">Semua Instansi</option>
            {data.agencies.map((a) => (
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
                <TableHead>Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {enriched.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="py-8 text-center text-muted-foreground"
                  >
                    Tidak ada tiket pada kategori SLA ini.
                  </TableCell>
                </TableRow>
              ) : (
                enriched.map(({ ticket, sla }) => {
                  const isClosed =
                    ticket.status === "COMPLETED" ||
                    ticket.status === "REJECTED";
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
                      <TableCell className="max-w-[220px] truncate font-medium">
                        {ticket.title}
                      </TableCell>
                      <TableCell className="text-xs">
                        {ticket.agencyCode}
                      </TableCell>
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
                      <TableCell>
                        {!isClosed ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleOpenEdit(ticket)}
                          >
                            Ubah SLA
                          </Button>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            Final
                          </span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog
        open={Boolean(editingTicket)}
        onOpenChange={(open) => !busy && !open && setEditingTicket(null)}
      >
        <DialogContent hideCloseButton={busy}>
          <DialogHeader>
            <DialogTitle>
              Ubah Target SLA — {editingTicket?.trackingCode}
            </DialogTitle>
            <DialogDescription>
              Durasi baru dihitung dari waktu laporan dibuat ({data.slaMode}).
              Alasan perubahan wajib diisi untuk audit trail.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            {error && (
              <div
                role="alert"
                className="rounded-md border border-destructive/40 bg-destructive/10 p-2.5 text-xs text-destructive"
              >
                {error}
              </div>
            )}
            <div>
              <label
                htmlFor="sla-duration-minutes"
                className="mb-1 block text-xs font-medium"
              >
                Durasi SLA Baru (menit)
              </label>
              <Input
                id="sla-duration-minutes"
                type="number"
                min={15}
                max={60 * 24 * 90}
                value={newMinutes}
                onChange={(e) => setNewMinutes(Number(e.target.value))}
              />
            </div>
            <div>
              <label
                htmlFor="sla-change-reason"
                className="mb-1 block text-xs font-medium"
              >
                Alasan Perubahan SLA <span className="text-destructive">*</span>
              </label>
              <Input
                id="sla-change-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Wajib diisi (min. 5 karakter)"
                maxLength={500}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => setEditingTicket(null)}
            >
              Batal
            </Button>
            <Button
              disabled={busy || reason.trim().length < 5 || newMinutes < 15}
              onClick={handleSaveSla}
            >
              {busy ? "Menyimpan..." : "Simpan SLA"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
