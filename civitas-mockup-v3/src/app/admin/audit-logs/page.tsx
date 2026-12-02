"use client";

import { useMemo, useState } from "react";
import { useCivitas } from "@/context/civitas-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { AuditLogEntry } from "@/types/civitas";
import { AlertTriangle, CheckCircle2, Search, ShieldCheck } from "lucide-react";

export default function AdminAuditLogsPage() {
  const { auditLogs, pushToast } = useCivitas();
  const [search, setSearch] = useState("");
  const [eventFilter, setEventFilter] = useState("ALL");
  const [selectedTicketCode, setSelectedTicketCode] = useState("CIV-2026-001");
  const [verifiedMap, setVerifiedMap] = useState<
    Record<string, { checked: boolean; valid: boolean; brokenSeq?: number }>
  >({});
  const [detailEntry, setDetailEntry] = useState<AuditLogEntry | null>(null);

  const eventTypes = useMemo(
    () => Array.from(new Set(auditLogs.map((l) => l.eventType))),
    [auditLogs],
  );

  const auditedTickets = useMemo(
    () => Array.from(new Set(auditLogs.map((l) => l.trackingCode))).sort(),
    [auditLogs],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return auditLogs.filter((l) => {
      if (
        q &&
        !l.trackingCode.toLowerCase().includes(q) &&
        !l.actorName.toLowerCase().includes(q) &&
        !l.id.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (eventFilter !== "ALL" && l.eventType !== eventFilter) return false;
      return true;
    });
  }, [auditLogs, search, eventFilter]);

  const chainForSelected = useMemo(() => {
    return auditLogs
      .filter((l) => l.trackingCode === selectedTicketCode)
      .sort((a, b) => a.sequenceNumber - b.sequenceNumber);
  }, [auditLogs, selectedTicketCode]);

  const handleVerifyIntegrity = (code: string) => {
    const chain = auditLogs
      .filter((l) => l.trackingCode === code)
      .sort((a, b) => a.sequenceNumber - b.sequenceNumber);

    const broken = chain.find(
      (entry) => entry.currentHash !== entry.expectedHash || entry.isTampered,
    );

    const valid = !broken;
    setVerifiedMap((prev) => ({
      ...prev,
      [code]: {
        checked: true,
        valid,
        brokenSeq: broken?.sequenceNumber,
      },
    }));

    pushToast({
      title: valid
        ? `Chain ${code} VALID`
        : `PERINGATAN: Tampering terdeteksi pada ${code}`,
      description: valid
        ? "Seluruh hash SHA-256 cocok dari genesis hingga event terakhir."
        : `Hash mismatch ditemukan pada Sequence #${broken?.sequenceNumber}.`,
      variant: valid ? "success" : "error",
    });
  };

  const selectedVerification = verifiedMap[selectedTicketCode];

  return (
    <div className="space-y-6">
      <div>
        <Badge variant="outline">FR-07 • Cryptographic Audit Trail</Badge>
        <h1 className="mt-1 text-2xl font-bold text-primary">
          Audit Logs & Verifikasi Integritas SHA-256
        </h1>
        <p className="text-sm text-muted-foreground">
          Setiap event penting dirangkai dalam hash chain. Demo kasus
          manipulasi tersedia pada tiket{" "}
          <span className="font-mono font-bold text-sla-overdue">
            CIV-2026-014
          </span>
          .
        </p>
      </div>

      {/* Integrity Verifier Panel */}
      <Card className="border-primary/25">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="h-4 w-4 text-accent-strong" />
              Visualisasi & Verifikasi Hash Chain Tiket
            </CardTitle>
            <CardDescription>
              Pilih tiket lalu klik Verify Integrity untuk memeriksa rantai hash
              SHA-256.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedTicketCode}
              onChange={(e) => setSelectedTicketCode(e.target.value)}
              className="h-9 rounded-md border bg-card px-2.5 font-mono text-xs"
            >
              {auditedTickets.map((code) => (
                <option key={code} value={code}>
                  {code}
                  {code === "CIV-2026-014" ? " (Demo Tampered)" : ""}
                </option>
              ))}
            </select>
            <Button
              variant="accent"
              size="sm"
              onClick={() => handleVerifyIntegrity(selectedTicketCode)}
            >
              <ShieldCheck className="h-4 w-4" />
              Verify Integrity
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-3">
          {selectedVerification?.checked && (
            <div
              className={`flex items-center gap-2 rounded-md border p-3 text-xs font-medium ${
                selectedVerification.valid
                  ? "border-sla-safe/40 bg-sla-safe/10 text-sla-safe"
                  : "border-sla-overdue/40 bg-sla-overdue/10 text-sla-overdue"
              }`}
            >
              {selectedVerification.valid ? (
                <>
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>
                    Chain VALID: Seluruh {chainForSelected.length} event pada{" "}
                    {selectedTicketCode} memiliki hash SHA-256 yang konsisten.
                  </span>
                </>
              ) : (
                <>
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>
                    CHAIN TIDAK VALID: Terdeteksi hash mismatch pada Sequence #
                    {selectedVerification.brokenSeq} ({selectedTicketCode}).
                    Payload telah dimodifikasi di luar prosedur resmi.
                  </span>
                </>
              )}
            </div>
          )}

          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {chainForSelected.map((entry) => {
              const broken = entry.currentHash !== entry.expectedHash;
              return (
                <div
                  key={entry.id}
                  onClick={() => setDetailEntry(entry)}
                  className={`cursor-pointer rounded-lg border p-3 text-xs transition-colors hover:bg-muted/40 ${
                    broken ? "border-sla-overdue bg-sla-overdue/5" : ""
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-primary">
                      SEQ #{entry.sequenceNumber} • {entry.eventType}
                    </span>
                    <Badge variant={broken ? "overdue" : "safe"}>
                      {broken ? "Mismatch" : "Valid"}
                    </Badge>
                  </div>
                  <p className="mt-1.5 text-muted-foreground">
                    Prev:{" "}
                    <span className="font-mono">
                      {entry.prevHash.slice(0, 14)}...
                    </span>
                  </p>
                  <p className="text-muted-foreground">
                    Curr:{" "}
                    <span className="font-mono">
                      {entry.currentHash.slice(0, 14)}...
                    </span>
                  </p>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Audit Log Table */}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
          <CardTitle className="text-base">
            Semua Event Audit ({filtered.length})
          </CardTitle>
          <div className="flex flex-wrap gap-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari tiket atau actor..."
                className="h-8 pl-8 text-xs w-48"
              />
            </div>
            <select
              value={eventFilter}
              onChange={(e) => setEventFilter(e.target.value)}
              className="h-8 rounded-md border bg-card px-2 text-xs"
            >
              <option value="ALL">Semua Event</option>
              {eventTypes.map((et) => (
                <option key={et} value={et}>
                  {et}
                </option>
              ))}
            </select>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Ticket</TableHead>
                <TableHead>Seq</TableHead>
                <TableHead>Event Type</TableHead>
                <TableHead>Actor</TableHead>
                <TableHead>Timestamp</TableHead>
                <TableHead>Hash Status</TableHead>
                <TableHead>Detail</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((l) => {
                const broken = l.currentHash !== l.expectedHash;
                return (
                  <TableRow key={l.id}>
                    <TableCell className="font-mono font-semibold text-primary">
                      {l.trackingCode}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      #{l.sequenceNumber}
                    </TableCell>
                    <TableCell className="text-xs font-medium">
                      {l.eventType}
                    </TableCell>
                    <TableCell className="text-xs">{l.actorName}</TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {new Date(l.timestamp).toLocaleString("id-ID")}
                    </TableCell>
                    <TableCell>
                      <Badge variant={broken ? "overdue" : "safe"}>
                        {broken ? "Tampered" : "Valid"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setDetailEntry(l)}
                      >
                        Inspeksi
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Detail Modal */}
      <Dialog
        open={Boolean(detailEntry)}
        onOpenChange={(open) => !open && setDetailEntry(null)}
      >
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>
              Detail Event Audit — {detailEntry?.trackingCode} (Seq #
              {detailEntry?.sequenceNumber})
            </DialogTitle>
            <DialogDescription>
              Event ID: {detailEntry?.id}
            </DialogDescription>
          </DialogHeader>
          {detailEntry && (
            <div className="space-y-3 text-xs">
              <div>
                <span className="font-semibold">Previous Hash:</span>
                <p className="mt-0.5 break-all rounded bg-muted p-2 font-mono">
                  {detailEntry.prevHash}
                </p>
              </div>
              <div>
                <span className="font-semibold">Current Hash:</span>
                <p className="mt-0.5 break-all rounded bg-muted p-2 font-mono">
                  {detailEntry.currentHash}
                </p>
              </div>
              {detailEntry.currentHash !== detailEntry.expectedHash && (
                <div>
                  <span className="font-semibold text-sla-overdue">
                    Expected Hash (Hasil Hitung Ulang):
                  </span>
                  <p className="mt-0.5 break-all rounded border border-sla-overdue/40 bg-sla-overdue/10 p-2 font-mono text-sla-overdue">
                    {detailEntry.expectedHash}
                  </p>
                </div>
              )}
              <div>
                <span className="font-semibold">Canonical Payload:</span>
                <pre className="mt-0.5 overflow-x-auto rounded bg-muted p-2 font-mono text-[11px]">
                  {JSON.stringify(detailEntry.payload, null, 2)}
                </pre>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
