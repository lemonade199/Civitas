"use client";

import { use, useState } from "react";
import Link from "next/link";
import { useCivitas } from "@/context/civitas-context";
import { STATUS_LABELS, getSlaMetrics } from "@/lib/sla";
import {
  PriorityBadge,
  SlaBadge,
  StatusBadge,
} from "@/components/shared/status-badges";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { TicketStatus } from "@/types/civitas";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRightLeft,
  CheckCircle2,
  FileImage,
  MapPin,
  MessageSquarePlus,
  Sparkles,
  Upload,
} from "lucide-react";

export default function OfficerTicketDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const {
    tickets,
    agencies,
    acceptTicket,
    updateTicketStatus,
    addTicketNote,
    addTicketEvidence,
    transferTicket,
  } = useCivitas();

  const ticket = tickets.find((t) => t.id === id || t.trackingCode === id);

  const [publicNote, setPublicNote] = useState("");
  const [internalNote, setInternalNote] = useState("");
  const [nextStatus, setNextStatus] = useState<TicketStatus>("IN_PROGRESS");

  // Transfer modal state
  const [transferOpen, setTransferOpen] = useState(false);
  const [targetAgencyId, setTargetAgencyId] = useState("ag-pu");
  const [transferReason, setTransferReason] = useState("");
  const [transferNote, setTransferNote] = useState("");

  // Completion modal state
  const [completeOpen, setCompleteOpen] = useState(false);
  const [completionNote, setCompletionNote] = useState("");
  const [completionFile, setCompletionFile] = useState("bukti-selesai-lapangan.jpg");

  if (!ticket) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Tiket tidak ditemukan</CardTitle>
        </CardHeader>
        <CardContent>
          <Button asChild>
            <Link href="/officer/tickets">Kembali ke Daftar Tiket</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const agency = agencies.find((a) => a.id === ticket.agencyId);
  const sla = getSlaMetrics(ticket);

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!publicNote.trim() && !internalNote.trim()) return;
    addTicketNote(ticket.id, publicNote.trim(), internalNote.trim());
    setPublicNote("");
    setInternalNote("");
  };

  const handleTransferSubmit = () => {
    if (!transferReason.trim()) return;
    transferTicket(
      ticket.id,
      targetAgencyId,
      transferReason.trim(),
      transferNote.trim(),
    );
    setTransferOpen(false);
    setTransferReason("");
    setTransferNote("");
  };

  const handleCompleteSubmit = () => {
    if (!completionNote.trim()) return;
    updateTicketStatus(
      ticket.id,
      "COMPLETED",
      completionNote.trim(),
      "Diselesaikan melalui alur penyelesaian resmi.",
      completionFile.trim() || "bukti-penyelesaian.jpg",
    );
    setCompleteOpen(false);
    setCompletionNote("");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/officer/tickets"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Inbox Tiket
        </Link>
        <Link
          href={`/track/${ticket.trackingCode}`}
          className="text-xs font-medium text-accent-strong hover:underline"
        >
          Lihat Tampilan Tracking Publik →
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Main Content & Timeline */}
        <div className="lg:col-span-8 space-y-6">
          <Card>
            <CardHeader className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded bg-primary/10 px-2.5 py-1 font-mono text-sm font-bold text-primary">
                  {ticket.trackingCode}
                </span>
                <StatusBadge status={ticket.status} />
                <PriorityBadge priority={ticket.priority} />
                <SlaBadge ticket={ticket} />
              </div>
              <CardTitle className="text-xl text-primary">
                {ticket.title}
              </CardTitle>
              <CardDescription className="text-foreground/85">
                {ticket.description}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 rounded-lg border bg-muted/40 p-4 text-xs sm:grid-cols-3">
                <div>
                  <span className="text-muted-foreground">Instansi Saat Ini</span>
                  <p className="font-semibold text-primary">
                    {agency?.name ?? "-"}
                  </p>
                </div>
                <div>
                  <span className="text-muted-foreground">Lokasi</span>
                  <p className="flex items-center gap-1 font-semibold">
                    <MapPin className="h-3.5 w-3.5" />
                    {ticket.location} ({ticket.kelurahan})
                  </p>
                </div>
                <div>
                  <span className="text-muted-foreground">Pelapor</span>
                  <p className="font-semibold">
                    {ticket.isAnonymous
                      ? "Anonim (Identitas Disembunyikan)"
                      : `${ticket.reporterName ?? "Warga"} (${ticket.reporterContact ?? "-"})`}
                  </p>
                </div>
              </div>

              <div className="rounded-md border border-accent/30 bg-accent/5 p-3 text-xs">
                <p className="flex items-center gap-1.5 font-semibold text-primary">
                  <Sparkles className="h-3.5 w-3.5 text-accent-strong" />
                  Alasan Smart Triage (Skor Urgensi: {ticket.urgencyScore}/100)
                </p>
                <p className="mt-1 text-muted-foreground">
                  {ticket.triageReason}
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Evidence */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base">
                  Bukti Laporan & Penanganan
                </CardTitle>
                <CardDescription>
                  Total {ticket.evidence.length} file terlampir.
                </CardDescription>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  addTicketEvidence(
                    ticket.id,
                    `foto-inspeksi-${ticket.evidence.length + 1}.jpg`,
                    "COMPLETION",
                  )
                }
              >
                <Upload className="h-4 w-4" />
                Simulasi Upload Bukti
              </Button>
            </CardHeader>
            <CardContent className="grid gap-2 sm:grid-cols-2">
              {ticket.evidence.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Belum ada file bukti.
                </p>
              ) : (
                ticket.evidence.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-center gap-3 rounded-md border p-3 text-xs"
                  >
                    <FileImage className="h-5 w-5 text-accent-strong shrink-0" />
                    <div>
                      <p className="font-semibold">{ev.fileName}</p>
                      <p className="text-muted-foreground">
                        {ev.kind} • {ev.fileSizeKb} KB
                      </p>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {/* Transfer History */}
          {ticket.transfers.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Riwayat Pengalihan ({ticket.transferCount}x)
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                {ticket.transfers.map((tr) => {
                  const from = agencies.find((a) => a.id === tr.fromAgencyId);
                  const to = agencies.find((a) => a.id === tr.toAgencyId);
                  return (
                    <div key={tr.id} className="rounded-md border p-3">
                      <p className="font-semibold text-primary">
                        {from?.shortName} → {to?.shortName}
                      </p>
                      <p className="mt-0.5 text-muted-foreground">
                        Alasan: {tr.reason}
                      </p>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          )}

          {/* Timeline */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Timeline Aktivitas (Termasuk Catatan Internal)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {ticket.events.map((evt) => (
                <div
                  key={evt.id}
                  className="border-l-2 border-primary/25 pl-4 space-y-1 text-xs"
                >
                  <div className="flex justify-between">
                    <span className="font-bold text-primary">
                      {evt.eventType.replace(/_/g, " ")}
                    </span>
                    <span className="font-mono text-muted-foreground">
                      {new Date(evt.createdAt).toLocaleString("id-ID")}
                    </span>
                  </div>
                  {evt.publicNote && (
                    <p className="text-sm text-foreground">{evt.publicNote}</p>
                  )}
                  {evt.internalNote && (
                    <p className="rounded bg-accent/10 border border-accent/40 px-2 py-1 text-primary-deep">
                      <strong>Catatan Internal:</strong> {evt.internalNote}
                    </p>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* Right Action Panel */}
        <aside className="lg:col-span-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Panel Aksi Petugas</CardTitle>
              <CardDescription>
                Utilisasi SLA saat ini: {sla.utilizationPct}%
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {ticket.status === "NEW" && (
                <Button
                  className="w-full"
                  onClick={() => acceptTicket(ticket.id)}
                >
                  Terima Laporan
                </Button>
              )}

              <div className="space-y-2 border-t pt-3">
                <label className="block text-xs font-semibold">
                  Ubah Status Penanganan
                </label>
                <select
                  value={nextStatus}
                  onChange={(e) =>
                    setNextStatus(e.target.value as TicketStatus)
                  }
                  className="h-9 w-full rounded-md border bg-card px-2.5 text-sm"
                >
                  {(
                    ["ACCEPTED", "IN_PROGRESS", "REJECTED"] as TicketStatus[]
                  ).map((st) => (
                    <option key={st} value={st}>
                      {STATUS_LABELS[st]}
                    </option>
                  ))}
                </select>
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() =>
                    updateTicketStatus(
                      ticket.id,
                      nextStatus,
                      `Status diperbarui oleh petugas menjadi ${STATUS_LABELS[nextStatus]}.`,
                    )
                  }
                >
                  Simpan Status
                </Button>
              </div>

              <div className="space-y-2 border-t pt-3">
                <Button
                  variant="accent"
                  className="w-full"
                  disabled={ticket.status === "COMPLETED"}
                  onClick={() => setCompleteOpen(true)}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Selesaikan Laporan
                </Button>
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => {
                    const other = agencies.find(
                      (a) => a.id !== ticket.agencyId,
                    );
                    if (other) setTargetAgencyId(other.id);
                    setTransferOpen(true);
                  }}
                >
                  <ArrowRightLeft className="h-4 w-4" />
                  Alihkan ke Instansi Lain
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <MessageSquarePlus className="h-4 w-4 text-primary" />
                Tambah Catatan
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddNote} className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    Catatan Publik (Terlihat Warga)
                  </label>
                  <textarea
                    rows={2}
                    value={publicNote}
                    onChange={(e) => setPublicNote(e.target.value)}
                    placeholder="Contoh: Tim teknis sudah tiba di lokasi..."
                    className="w-full rounded-md border bg-card px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    Catatan Internal (Khusus Staf)
                  </label>
                  <textarea
                    rows={2}
                    value={internalNote}
                    onChange={(e) => setInternalNote(e.target.value)}
                    placeholder="Catatan koordinasi internal..."
                    className="w-full rounded-md border bg-card px-3 py-2 text-xs"
                  />
                </div>
                <Button type="submit" size="sm" className="w-full">
                  Simpan Catatan
                </Button>
              </form>
            </CardContent>
          </Card>
        </aside>
      </div>

      {/* Transfer Modal */}
      <Dialog open={transferOpen} onOpenChange={setTransferOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Alihkan Laporan Antarinstansi</DialogTitle>
            <DialogDescription>
              Instansi saat ini: <strong>{agency?.name}</strong>
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            <div className="flex items-start gap-2 rounded-md border border-sla-warning/40 bg-sla-warning/10 p-3 text-xs text-sla-warning">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                <strong>Peringatan SLA:</strong> Pengalihan instansi tidak akan
                me-reset batas waktu SLA yang sedang berjalan.
              </span>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">
                Instansi Tujuan
              </label>
              <select
                value={targetAgencyId}
                onChange={(e) => setTargetAgencyId(e.target.value)}
                className="h-10 w-full rounded-md border bg-card px-3 text-sm"
              >
                {agencies
                  .filter((a) => a.id !== ticket.agencyId)
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">
                Alasan Pengalihan <span className="text-destructive">*</span>
              </label>
              <Input
                value={transferReason}
                onChange={(e) => setTransferReason(e.target.value)}
                placeholder="Wajib diisi, mis. kewenangan teknis berada di Dinas PU"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">
                Catatan Tambahan (Opsional)
              </label>
              <Input
                value={transferNote}
                onChange={(e) => setTransferNote(e.target.value)}
                placeholder="Catatan koordinasi..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTransferOpen(false)}>
              Batal
            </Button>
            <Button
              onClick={handleTransferSubmit}
              disabled={!transferReason.trim()}
            >
              Konfirmasi Pengalihan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Completion Modal */}
      <Dialog open={completeOpen} onOpenChange={setCompleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Selesaikan Laporan</DialogTitle>
            <DialogDescription>
              Penyelesaian laporan wajib menyertakan catatan penyelesaian publik
              dan bukti dokumentasi.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            <div>
              <label className="mb-1 block text-xs font-medium">
                Catatan Penyelesaian <span className="text-destructive">*</span>
              </label>
              <textarea
                rows={3}
                value={completionNote}
                onChange={(e) => setCompletionNote(e.target.value)}
                placeholder="Jelaskan tindakan perbaikan yang telah selesai dilakukan..."
                className="w-full rounded-md border bg-card px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">
                Nama File Bukti Penyelesaian
              </label>
              <Input
                value={completionFile}
                onChange={(e) => setCompletionFile(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCompleteOpen(false)}>
              Batal
            </Button>
            <Button
              variant="accent"
              onClick={handleCompleteSubmit}
              disabled={!completionNote.trim()}
            >
              Konfirmasi Selesai
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
