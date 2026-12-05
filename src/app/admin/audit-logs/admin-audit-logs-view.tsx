"use client";

import { useMemo, useRef, useState } from "react";
import { staffFetch } from "@/lib/client/fetch-with-timeout";
import type {
  AdminAuditLogRow,
  AdminAuditLogsData,
} from "@/lib/server/audit-logs";
import type {
  AuditChainVerificationResult,
  AuditFailureReason,
  AuditTamperSimulationResult,
} from "@/lib/server/audit";
import { formatWibDateTime } from "@/lib/public-tracking";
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  FlaskConical,
  Search,
  ShieldCheck,
} from "lucide-react";

const FAILURE_LABELS: Record<AuditFailureReason, string> = {
  EMPTY_CHAIN: "Belum ada catatan audit pada tiket ini.",
  SEQUENCE_MISMATCH:
    "Urutan sequence event tidak berurutan atau ada celah/duplikasi.",
  INVALID_TIMESTAMP:
    "Timestamp event tidak valid sehingga hash tidak dapat direkonstruksi.",
  GENESIS_MISMATCH: "Event pertama tidak merujuk ke Genesis Hash (64 nol).",
  PREV_HASH_MISMATCH:
    "prev_hash tidak cocok dengan hash event sebelumnya (rantai terputus).",
  HASH_MISMATCH:
    "current_hash tidak cocok dengan hasil kalkulasi ulang SHA-256.",
};

function describeFailure(reason: AuditFailureReason | null): string {
  if (!reason) return "Integritas rantai hash SHA-256 terverifikasi valid.";
  return FAILURE_LABELS[reason];
}

interface AllAuditSummary {
  totalTickets: number;
  validTickets: number;
  brokenTickets: number;
  totalEvents: number;
  truncated: boolean;
  checkedAt: string;
  brokenDetails: Array<{
    ticketId: string;
    trackingCode: string;
    firstBrokenSequence: number | null;
    failureReason: AuditFailureReason | null;
    totalEvents: number;
  }>;
}

export function AdminAuditLogsView({ data }: { data: AdminAuditLogsData }) {
  const [selectedTicketId, setSelectedTicketId] = useState(
    data.tickets[0]?.ticketId ?? "",
  );
  const [search, setSearch] = useState("");
  const [eventFilter, setEventFilter] = useState("ALL");
  const [visibleCount, setVisibleCount] = useState(80);
  const busyRef = useRef(false);
  const [busyMode, setBusyMode] = useState<
    "ticket" | "all" | "simulate_tamper" | null
  >(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [ticketCheckMap, setTicketCheckMap] = useState<
    Record<
      string,
      { trackingCode: string; checkedAt: string; result: AuditChainVerificationResult }
    >
  >({});
  const [allCheckSummary, setAllCheckSummary] =
    useState<AllAuditSummary | null>(null);
  const [simulationResult, setSimulationResult] = useState<{
    trackingCode: string;
    simulation: AuditTamperSimulationResult;
  } | null>(null);
  const [detailEntry, setDetailEntry] = useState<AdminAuditLogRow | null>(null);

  const eventTypes = useMemo(
    () => Array.from(new Set(data.logs.map((l) => l.eventType))).sort(),
    [data.logs],
  );

  const selectedTicketSummary = useMemo(
    () => data.tickets.find((t) => t.ticketId === selectedTicketId) ?? null,
    [data.tickets, selectedTicketId],
  );

  const selectedChainLogs = useMemo(
    () =>
      data.logs
        .filter((l) => l.ticketId === selectedTicketId)
        .sort((a, b) => a.sequenceNumber - b.sequenceNumber),
    [data.logs, selectedTicketId],
  );

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.logs.filter((row) => {
      if (eventFilter !== "ALL" && row.eventType !== eventFilter) return false;
      if (q) {
        const hay = [
          row.trackingCode,
          row.ticketTitle,
          row.actorName,
          row.eventType,
          row.eventLabel,
          row.currentHash,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data.logs, eventFilter, search]);

  const activeTicketCheck = selectedTicketId
    ? ticketCheckMap[selectedTicketId] ?? null
    : null;

  const handleVerifyTicket = async () => {
    if (!selectedTicketId || busyRef.current) return;
    busyRef.current = true;
    setBusyMode("ticket");
    setActionError(null);
    try {
      const res = await staffFetch("/api/admin/audit-logs/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "ticket", ticketId: selectedTicketId }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        error?: string;
        trackingCode?: string;
        checkedAt?: string;
        result?: AuditChainVerificationResult;
      };
      if (!res.ok || !json.result) {
        setActionError(
          json.error ?? "Gagal memverifikasi rantai audit tiket.",
        );
        return;
      }
      setTicketCheckMap((prev) => ({
        ...prev,
        [selectedTicketId]: {
          trackingCode: json.trackingCode ?? selectedTicketSummary?.trackingCode ?? "-",
          checkedAt: json.checkedAt ?? new Date().toISOString(),
          result: json.result!,
        },
      }));
    } catch {
      setActionError("Terjadi kesalahan jaringan saat memverifikasi audit.");
    } finally {
      busyRef.current = false;
      setBusyMode(null);
    }
  };

  const handleVerifyAll = async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusyMode("all");
    setActionError(null);
    try {
      const res = await staffFetch("/api/admin/audit-logs/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "all" }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        error?: string;
        summary?: AllAuditSummary;
      };
      if (!res.ok || !json.summary) {
        setActionError(
          json.error ?? "Gagal memverifikasi seluruh rantai audit.",
        );
        return;
      }
      setAllCheckSummary(json.summary);
    } catch {
      setActionError(
        "Terjadi kesalahan jaringan saat memverifikasi seluruh audit.",
      );
    } finally {
      busyRef.current = false;
      setBusyMode(null);
    }
  };

  const handleSimulateTamper = async () => {
    if (!selectedTicketId || busyRef.current) return;
    busyRef.current = true;
    setBusyMode("simulate_tamper");
    setActionError(null);
    try {
      const res = await staffFetch("/api/admin/audit-logs/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "simulate_tamper",
          ticketId: selectedTicketId,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        error?: string;
        trackingCode?: string;
        simulation?: AuditTamperSimulationResult;
      };
      if (!res.ok || !json.simulation) {
        setActionError(
          json.error ?? "Gagal menjalankan simulasi deteksi manipulasi.",
        );
        return;
      }
      setSimulationResult({
        trackingCode:
          json.trackingCode ?? selectedTicketSummary?.trackingCode ?? "-",
        simulation: json.simulation,
      });
    } catch {
      setActionError("Terjadi kesalahan jaringan saat menjalankan simulasi.");
    } finally {
      busyRef.current = false;
      setBusyMode(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <Badge variant="secondary" className="mb-2">
          Audit Trail SHA-256
        </Badge>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Audit Logs &amp; Verifikasi Integritas
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Setiap perubahan kritis dicatat secara append-only dan ditautkan
          menggunakan hash SHA-256 berantai per tiket.
        </p>
      </div>

      {!data.configured && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-sla-warning"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            Koneksi Supabase belum dikonfigurasi pada environment ini. Audit log
            produksi akan tampil otomatis setelah kredensial backend tersedia.
          </p>
        </div>
      )}

      {data.configured && data.loadError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>Gagal memuat audit logs dari server.</p>
        </div>
      )}

      {/* KPI Summary */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="p-4">
            <CardDescription>Total Event Audit</CardDescription>
            <CardTitle className="text-2xl">
              {data.totalAuditLogsCount}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="p-4">
            <CardDescription>Tiket Diperiksa</CardDescription>
            <CardTitle className="text-2xl">
              {data.inspectedTicketCount}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="p-4">
            <CardDescription>Rantai Valid</CardDescription>
            <CardTitle className="text-2xl text-sla-safe">
              {data.validChainsCount}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="p-4">
            <CardDescription>Rantai Bermasalah</CardDescription>
            <CardTitle className="text-2xl text-destructive">
              {data.brokenChainsCount}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Verify Integrity & Controlled Tamper Simulation */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Verifikasi Hash Chain Tiket (SHA-256)
          </CardTitle>
          <CardDescription>
            Pilih tiket untuk memeriksa keterkaitan{" "}
            <code className="font-mono">prev_hash</code> dan kalkulasi ulang{" "}
            <code className="font-mono">current_hash</code> di server, atau uji
            deteksi manipulasi secara aman di memori.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
            <div className="flex-1">
              <label
                htmlFor="audit-ticket-select"
                className="mb-1 block text-xs font-medium text-muted-foreground"
              >
                Pilih Tiket
              </label>
              <select
                id="audit-ticket-select"
                value={selectedTicketId}
                onChange={(e) => {
                  setSelectedTicketId(e.target.value);
                  setSimulationResult(null);
                }}
                disabled={data.tickets.length === 0}
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                {data.tickets.length === 0 ? (
                  <option value="">Belum ada tiket beraudit</option>
                ) : (
                  data.tickets.map((t) => (
                    <option key={t.ticketId} value={t.ticketId}>
                      {t.trackingCode} — {t.title} ({t.totalEvents} event)
                    </option>
                  ))
                )}
              </select>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                onClick={handleVerifyTicket}
                disabled={!selectedTicketId || busyMode !== null}
              >
                <ShieldCheck className="h-4 w-4" />
                {busyMode === "ticket"
                  ? "Memverifikasi..."
                  : "Verify Integrity"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={handleVerifyAll}
                disabled={data.tickets.length === 0 || busyMode !== null}
              >
                {busyMode === "all"
                  ? "Memindai..."
                  : "Verifikasi Semua Tiket"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={handleSimulateTamper}
                disabled={!selectedTicketId || busyMode !== null}
              >
                <FlaskConical className="h-4 w-4" />
                {busyMode === "simulate_tamper"
                  ? "Mensimulasikan..."
                  : "Uji Deteksi Manipulasi"}
              </Button>
            </div>
          </div>

          {actionError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>{actionError}</p>
            </div>
          )}

          {activeTicketCheck && (
            <div
              role="status"
              className={`flex items-start gap-2.5 rounded-lg border p-3 text-sm ${
                activeTicketCheck.result.valid
                  ? "border-emerald-200 bg-emerald-50 text-sla-safe"
                  : "border-destructive/40 bg-destructive/10 text-destructive"
              }`}
            >
              {activeTicketCheck.result.valid ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              ) : (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              )}
              <div className="space-y-1">
                <p className="font-semibold">
                  {activeTicketCheck.result.valid
                    ? `VALID — ${activeTicketCheck.trackingCode}: ${activeTicketCheck.result.verifiedEvents}/${activeTicketCheck.result.totalEvents} event terverifikasi`
                    : `INTEGRITAS RUSAK — ${activeTicketCheck.trackingCode} pada Sequence #${activeTicketCheck.result.firstBrokenSequence ?? "-"}`}
                </p>
                <p className="text-xs opacity-90">
                  {describeFailure(activeTicketCheck.result.failureReason)} •
                  Diperiksa:{" "}
                  {formatWibDateTime(activeTicketCheck.checkedAt) ??
                    activeTicketCheck.checkedAt}
                </p>
              </div>
            </div>
          )}

          {allCheckSummary && (
            <div
              role="status"
              className={`rounded-lg border p-3 text-xs ${
                allCheckSummary.brokenTickets === 0
                  ? "border-emerald-200 bg-emerald-50 text-sla-safe"
                  : "border-destructive/40 bg-destructive/10 text-destructive"
              }`}
            >
              <p className="font-semibold">
                Hasil Pemindaian Seluruh Tiket ({allCheckSummary.totalTickets}{" "}
                tiket, {allCheckSummary.totalEvents} event):{" "}
                {allCheckSummary.validTickets} valid,{" "}
                {allCheckSummary.brokenTickets} bermasalah
                {allCheckSummary.truncated ? " (maks. 500 tiket terbaru)" : ""}.
              </p>
              {allCheckSummary.brokenDetails.length > 0 && (
                <ul className="mt-1.5 list-disc pl-4 space-y-0.5">
                  {allCheckSummary.brokenDetails.slice(0, 5).map((item) => (
                    <li key={item.ticketId}>
                      <span className="font-mono font-semibold">
                        {item.trackingCode}
                      </span>{" "}
                      — Seq #{item.firstBrokenSequence ?? "-"}:{" "}
                      {describeFailure(item.failureReason)}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {simulationResult && (
            <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-4 space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold text-foreground">
                  Simulasi Deteksi Manipulasi ({simulationResult.trackingCode})
                </p>
                <Badge variant="warning">Simulasi Memori (DB Aman)</Badge>
              </div>
              <p className="text-muted-foreground">
                {simulationResult.simulation.mutationDescription}
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                <div className="rounded border bg-background p-2.5">
                  <p className="font-semibold text-sla-safe">
                    1. Rantai Asli (Database)
                  </p>
                  <p className="text-muted-foreground">
                    Status:{" "}
                    {simulationResult.simulation.originalResult.valid
                      ? "VALID"
                      : "BERMASALAH"}{" "}
                    ({simulationResult.simulation.originalResult.verifiedEvents}
                    /{simulationResult.simulation.originalResult.totalEvents}{" "}
                    event valid)
                  </p>
                </div>
                <div className="rounded border border-destructive/40 bg-background p-2.5">
                  <p className="font-semibold text-destructive">
                    2. Salinan Termodifikasi (Terdeteksi)
                  </p>
                  <p className="text-muted-foreground">
                    Gagal pada Seq #
                    {
                      simulationResult.simulation.tamperedResult
                        .firstBrokenSequence
                    }{" "}
                    —{" "}
                    {describeFailure(
                      simulationResult.simulation.tamperedResult.failureReason,
                    )}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Hash Chain Visual Timeline */}
          {selectedChainLogs.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">
                Visualisasi Hash Chain ({selectedTicketSummary?.trackingCode}):
              </p>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {selectedChainLogs.map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => setDetailEntry(entry)}
                    className={`rounded-md border p-3 text-left text-xs transition-colors hover:bg-muted/50 cursor-pointer ${
                      !entry.valid
                        ? "border-destructive bg-destructive/5"
                        : "bg-card"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-primary">
                        Seq #{entry.sequenceNumber}
                      </span>
                      <Badge variant={entry.valid ? "safe" : "overdue"}>
                        {entry.valid ? "Valid" : "Rusak"}
                      </Badge>
                    </div>
                    <p className="mt-1 font-medium text-foreground">
                      {entry.eventLabel}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {entry.actorName} •{" "}
                      {formatWibDateTime(entry.createdAt) ?? entry.createdAt}
                    </p>
                    <p className="mt-1.5 font-mono text-[10px] text-muted-foreground truncate">
                      prev: {entry.prevHash.slice(0, 12)}…
                    </p>
                    <p className="font-mono text-[10px] text-primary truncate">
                      curr: {entry.currentHash.slice(0, 12)}…
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Audit Log Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Daftar Lengkap Audit Logs</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari kode tiket, aktor, event, atau potongan hash..."
                aria-label="Cari audit log"
                className="pl-9"
              />
            </div>
            <select
              value={eventFilter}
              onChange={(e) => setEventFilter(e.target.value)}
              aria-label="Filter jenis event"
              className="flex h-9 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="ALL">Semua Event</option>
              {eventTypes.map((et) => (
                <option key={et} value={et}>
                  {et}
                </option>
              ))}
            </select>
          </div>

          {filteredLogs.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Tidak ada catatan audit yang cocok dengan filter saat ini.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Waktu (WIB)</TableHead>
                    <TableHead>Tiket</TableHead>
                    <TableHead>Seq</TableHead>
                    <TableHead>Event</TableHead>
                    <TableHead>Aktor</TableHead>
                    <TableHead>Current Hash</TableHead>
                    <TableHead>Integritas</TableHead>
                    <TableHead className="text-right">Detail</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredLogs.slice(0, visibleCount).map((entry) => (
                    <TableRow key={entry.id}>
                      <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                        {formatWibDateTime(entry.createdAt) ?? entry.createdAt}
                      </TableCell>
                      <TableCell className="font-mono text-xs font-semibold text-primary">
                        {entry.trackingCode}
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        #{entry.sequenceNumber}
                      </TableCell>
                      <TableCell className="text-xs font-medium">
                        {entry.eventLabel}
                      </TableCell>
                      <TableCell className="text-xs">
                        {entry.actorName}
                      </TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {entry.currentHash.slice(0, 14)}…
                      </TableCell>
                      <TableCell>
                        <Badge variant={entry.valid ? "safe" : "overdue"}>
                          {entry.valid ? "Valid" : "Rusak"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => setDetailEntry(entry)}
                        >
                          Detail
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
          {filteredLogs.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs text-muted-foreground">
              <span>
                Menampilkan {Math.min(visibleCount, filteredLogs.length)} dari{" "}
                {filteredLogs.length} log audit.
              </span>
              {filteredLogs.length > visibleCount && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setVisibleCount((c) => c + 80)}
                >
                  Tampilkan 80 Berikutnya
                </Button>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Detail Dialog */}
      <Dialog
        open={Boolean(detailEntry)}
        onOpenChange={(o) => !o && setDetailEntry(null)}
      >
        <DialogContent>
          {detailEntry && (
            <>
              <DialogHeader>
                <DialogTitle>
                  Audit Event {detailEntry.trackingCode} • Seq #
                  {detailEntry.sequenceNumber}
                </DialogTitle>
                <DialogDescription>
                  {detailEntry.eventLabel} ({detailEntry.eventType}) oleh{" "}
                  {detailEntry.actorName} pada{" "}
                  {formatWibDateTime(detailEntry.createdAt) ??
                    detailEntry.createdAt}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3 text-xs">
                <div className="flex items-center gap-2">
                  <Badge variant={detailEntry.valid ? "safe" : "overdue"}>
                    {detailEntry.valid ? "Hash Chain Valid" : "Integritas Rusak"}
                  </Badge>
                  {detailEntry.failureReason && (
                    <span className="text-destructive font-medium">
                      {describeFailure(detailEntry.failureReason)}
                    </span>
                  )}
                </div>
                <div>
                  <p className="font-semibold text-muted-foreground">
                    prev_hash (tersimpan)
                  </p>
                  <p className="break-all rounded bg-muted p-2 font-mono text-[11px]">
                    {detailEntry.prevHash}
                  </p>
                </div>
                {detailEntry.expectedPrevHash &&
                  detailEntry.expectedPrevHash !== detailEntry.prevHash && (
                    <div>
                      <p className="font-semibold text-destructive">
                        expected_prev_hash (seharusnya)
                      </p>
                      <p className="break-all rounded bg-destructive/10 p-2 font-mono text-[11px] text-destructive">
                        {detailEntry.expectedPrevHash}
                      </p>
                    </div>
                  )}
                <div>
                  <p className="font-semibold text-muted-foreground">
                    current_hash (tersimpan)
                  </p>
                  <p className="break-all rounded bg-muted p-2 font-mono text-[11px]">
                    {detailEntry.currentHash}
                  </p>
                </div>
                {detailEntry.expectedHash && (
                  <div>
                    <p className="font-semibold text-muted-foreground">
                      expected_hash (kalkulasi ulang SHA-256)
                    </p>
                    <p className="break-all rounded bg-muted p-2 font-mono text-[11px]">
                      {detailEntry.expectedHash}
                    </p>
                  </div>
                )}
                <div>
                  <p className="font-semibold text-muted-foreground">
                    Payload (JSON)
                  </p>
                  <pre className="max-h-48 overflow-auto rounded bg-muted p-2 font-mono text-[11px]">
                    {JSON.stringify(detailEntry.payload, null, 2)}
                  </pre>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
