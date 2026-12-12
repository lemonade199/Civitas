"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { staffFetch } from "@/lib/client/fetch-with-timeout";
import { formatWibDateTime } from "@/lib/public-tracking";
import { STATUS_LABELS, getSlaMetrics, type SlaMode } from "@/lib/sla";
import type { OfficerTicketDetail } from "@/lib/server/officer";
import { ALLOWED_OFFICER_TRANSITIONS } from "@/lib/validations/officer";
import { validateEvidenceFile } from "@/lib/validations/report";
import {
  PriorityBadge,
  SlaBadge,
  StatusBadge,
} from "@/components/shared/status-badges";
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { TicketStatus, UserRole } from "@/types/database";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRightLeft,
  CheckCircle2,
  ExternalLink,
  FileImage,
  FileText,
  Loader2,
  MapPin,
  MessageSquarePlus,
  Sparkles,
  Upload,
} from "lucide-react";

export function OfficerTicketDetailView({
  detail,
  initialNowMs,
  staffRole,
  slaMode = "CALENDAR",
}: {
  detail: OfficerTicketDetail;
  initialNowMs: number;
  staffRole: UserRole;
  slaMode?: SlaMode;
}) {
  const router = useRouter();
  const { ticket, reporter, events, evidence, transfers, audit, agencies } =
    detail;
  const otherAgencies = agencies.filter((a) => a.id !== ticket.agencyId);

  const statusOptions = ALLOWED_OFFICER_TRANSITIONS[ticket.status].filter(
    (s) => s !== "COMPLETED",
  );

  const [nowMs, setNowMs] = useState(initialNowMs);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Status update state
  const [nextStatus, setNextStatus] = useState<TicketStatus>(
    statusOptions[0] ?? "REJECTED",
  );
  const [rejectReason, setRejectReason] = useState("");

  // Notes state
  const [publicNote, setPublicNote] = useState("");
  const [internalNote, setInternalNote] = useState("");

  // Evidence upload state
  const evidenceInputRef = useRef<HTMLInputElement>(null);
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);
  const [evidencePublic, setEvidencePublic] = useState(false);
  const [evidenceNote, setEvidenceNote] = useState("");

  // Transfer modal state
  const [transferOpen, setTransferOpen] = useState(false);
  const [targetAgencyId, setTargetAgencyId] = useState(
    otherAgencies[0]?.id ?? "",
  );
  const [transferReason, setTransferReason] = useState("");
  const [transferNote, setTransferNote] = useState("");

  // Completion modal state
  const completionInputRef = useRef<HTMLInputElement>(null);
  const [completeOpen, setCompleteOpen] = useState(false);
  const [completionNote, setCompletionNote] = useState("");
  const [completionFile, setCompletionFile] = useState<File | null>(null);
  const [completionFilePublic, setCompletionFilePublic] = useState(false);
  const [completionUploadedFileKey, setCompletionUploadedFileKey] = useState<
    string | null
  >(null);
  const busyRef = useRef(false);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const sla = getSlaMetrics(ticket, nowMs, slaMode);
  const isClosed =
    ticket.status === "COMPLETED" || ticket.status === "REJECTED";

  const postJson = async (url: string, body: unknown): Promise<boolean> => {
    if (busyRef.current) return false;
    busyRef.current = true;
    setBusy(true);
    setActionError(null);
    try {
      const res = await staffFetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!res.ok) {
        setActionError(json?.error ?? "Gagal memproses aksi petugas.");
        return false;
      }
      return true;
    } catch {
      setActionError("Terjadi gangguan koneksi ke server.");
      return false;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const uploadEvidenceFile = async (
    file: File,
    isPublic: boolean,
    note: string,
  ): Promise<boolean> => {
    if (busyRef.current) return false;
    const fileErr = validateEvidenceFile({
      name: file.name,
      type: file.type,
      size: file.size,
    });
    if (fileErr) {
      setActionError(fileErr);
      return false;
    }

    busyRef.current = true;
    setBusy(true);
    setActionError(null);
    try {
      const fd = new FormData();
      fd.set("file", file);
      fd.set("isPublic", String(isPublic));
      if (note.trim()) fd.set("publicNote", note.trim());

      const res = await staffFetch(`/api/officer/tickets/${ticket.id}/evidence`, {
        method: "POST",
        body: fd,
      });
      const json = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!res.ok) {
        setActionError(json?.error ?? "Gagal mengunggah bukti.");
        return false;
      }
      return true;
    } catch {
      setActionError("Terjadi gangguan koneksi saat mengunggah bukti.");
      return false;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const handleAccept = async () => {
    const ok = await postJson(`/api/officer/tickets/${ticket.id}/status`, {
      status: "ACCEPTED",
      publicNote: "Laporan telah diterima oleh petugas instansi.",
    });
    if (ok) router.refresh();
  };

  const handleStatusSave = async () => {
    const note =
      nextStatus === "REJECTED"
        ? rejectReason.trim()
        : `Status diperbarui oleh petugas menjadi ${STATUS_LABELS[nextStatus]}.`;

    const ok = await postJson(`/api/officer/tickets/${ticket.id}/status`, {
      status: nextStatus,
      publicNote: note,
    });
    if (ok) {
      setRejectReason("");
      router.refresh();
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!publicNote.trim() && !internalNote.trim()) return;
    const ok = await postJson(`/api/officer/tickets/${ticket.id}/notes`, {
      publicNote: publicNote.trim(),
      internalNote: internalNote.trim(),
    });
    if (ok) {
      setPublicNote("");
      setInternalNote("");
      router.refresh();
    }
  };

  const handleEvidenceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!evidenceFile) return;
    const ok = await uploadEvidenceFile(
      evidenceFile,
      evidencePublic,
      evidenceNote,
    );
    if (ok) {
      setEvidenceFile(null);
      setEvidenceNote("");
      if (evidenceInputRef.current) evidenceInputRef.current.value = "";
      router.refresh();
    }
  };

  const handleTransferSubmit = async () => {
    if (!transferReason.trim() || !targetAgencyId) return;
    const ok = await postJson(`/api/officer/tickets/${ticket.id}/transfer`, {
      toAgencyId: targetAgencyId,
      reason: transferReason.trim(),
      publicNote: transferNote.trim(),
    });
    if (ok) {
      setTransferOpen(false);
      setTransferReason("");
      setTransferNote("");
      if (staffRole !== "ADMIN") {
        router.push("/officer/tickets");
        router.refresh();
      } else {
        router.refresh();
      }
    }
  };

  const handleCompleteSubmit = async () => {
    if (!completionNote.trim()) return;
    if (completionFile) {
      const fileKey = `${completionFile.name}:${completionFile.size}:${completionFile.lastModified}`;
      if (completionUploadedFileKey !== fileKey) {
        const uploaded = await uploadEvidenceFile(
          completionFile,
          completionFilePublic,
          "Bukti penyelesaian lapangan",
        );
        if (!uploaded) return;
        setCompletionUploadedFileKey(fileKey);
        setCompletionFile(null);
        if (completionInputRef.current) completionInputRef.current.value = "";
        router.refresh();
      }
    }

    const ok = await postJson(`/api/officer/tickets/${ticket.id}/status`, {
      status: "COMPLETED",
      publicNote: completionNote.trim(),
    });
    if (ok) {
      setCompleteOpen(false);
      setCompletionNote("");
      setCompletionFile(null);
      setCompletionUploadedFileKey(null);
      if (completionInputRef.current) completionInputRef.current.value = "";
      router.refresh();
    }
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
          href={`/track/${encodeURIComponent(ticket.trackingCode)}`}
          className="text-xs font-medium text-accent-strong hover:underline"
        >
          Lihat Tampilan Tracking Publik →
        </Link>
      </div>

      {actionError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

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
                <SlaBadge ticket={ticket} nowMs={nowMs} slaMode={slaMode} />
              </div>
              <h1 className="text-xl font-semibold text-primary">
                {ticket.title}
              </h1>
              <CardDescription className="text-foreground/85 whitespace-pre-line break-words">
                {ticket.description}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 rounded-lg border bg-muted/40 p-4 text-xs sm:grid-cols-3">
                <div>
                  <span className="text-muted-foreground">
                    Instansi Saat Ini
                  </span>
                  <p className="font-semibold text-primary">
                    {ticket.agencyName}
                  </p>
                </div>
                <div>
                  <span className="text-muted-foreground">Lokasi</span>
                  <p className="flex items-center gap-1 font-semibold">
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    {ticket.locationText}
                  </p>
                </div>
                <div>
                  <span className="text-muted-foreground">Pelapor</span>
                  <p className="font-semibold">
                    {ticket.isAnonymous
                      ? "Anonim (Identitas Disembunyikan)"
                      : `${reporter?.name || "Warga"} (${reporter?.contact || "-"})`}
                  </p>
                </div>
              </div>

              <div className="rounded-md border border-accent/30 bg-accent/5 p-3 text-xs">
                <p className="flex items-center gap-1.5 font-semibold text-primary">
                  <Sparkles className="h-3.5 w-3.5 text-accent-strong" />
                  Alasan Smart Triage (Skor Urgensi: {ticket.urgencyScore}/100)
                </p>
                <p className="mt-1 text-muted-foreground">
                  {ticket.triageReason ?? "Klasifikasi otomatis."}
                </p>
                {audit.latestHashPrefix && (
                  <p className="mt-1 font-mono text-[11px] text-primary">
                    Audit Chain: {audit.totalEvents} event • Seq #
                    {audit.latestSequence} ({audit.latestHashPrefix}…)
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Evidence */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Bukti Laporan & Penanganan ({evidence.length})
              </CardTitle>
              <CardDescription>
                Unggah foto atau dokumen penyelesaian untuk verifikasi dan
                transparansi.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {evidence.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Belum ada file bukti.
                </p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {evidence.map((ev) => (
                    <div
                      key={ev.id}
                      className="space-y-2 rounded-md border p-3 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5 min-w-0">
                          {ev.mimeType === "application/pdf" ? (
                            <FileText className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                          ) : (
                            <FileImage className="h-5 w-5 text-accent-strong shrink-0 mt-0.5" />
                          )}
                          <div className="min-w-0">
                            <div className="mb-1 flex flex-wrap gap-1">
                              <Badge
                                variant={
                                  ev.kind === "COMPLETION"
                                    ? "safe"
                                    : "secondary"
                                }
                                className="text-[10px]"
                              >
                                {ev.kind}
                              </Badge>
                              <Badge variant="outline" className="text-[10px]">
                                {ev.isPublic ? "Publik" : "Privat"}
                              </Badge>
                            </div>
                            <p className="font-semibold truncate">
                              {ev.fileName}
                            </p>
                            <p className="text-muted-foreground">
                              {Math.max(1, Math.round(ev.fileSize / 1024))} KB
                            </p>
                          </div>
                        </div>
                        {ev.signedUrl && (
                          <a
                            href={ev.signedUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex shrink-0 items-center gap-1 font-medium text-primary hover:underline"
                          >
                            Buka
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                      {ev.signedUrl && ev.mimeType.startsWith("image/") && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={ev.signedUrl}
                          alt={ev.fileName}
                          className="h-32 w-full rounded border object-cover"
                        />
                      )}
                    </div>
                  ))}
                </div>
              )}

              {isClosed ? (
                <p className="rounded-md border bg-muted/30 p-3 text-xs text-muted-foreground">
                  Tiket sudah berstatus final (Selesai/Ditolak). Unggah bukti
                  tindak lanjut tidak lagi tersedia.
                </p>
              ) : (
                <form
                  onSubmit={handleEvidenceSubmit}
                  className="space-y-3 rounded-md border bg-muted/30 p-3 text-xs"
                >
                  <p className="font-semibold text-primary">
                    Unggah Bukti Penyelesaian (JPG/PNG/WebP/PDF, maks. 4 MB)
                  </p>
                  <input
                    ref={evidenceInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    onChange={(e) =>
                      setEvidenceFile(e.target.files?.[0] ?? null)
                    }
                    className="block w-full text-xs"
                    aria-label="Pilih file bukti penyelesaian"
                  />
                  <Input
                    value={evidenceNote}
                    onChange={(e) => setEvidenceNote(e.target.value)}
                    placeholder="Keterangan singkat bukti (opsional)"
                    maxLength={500}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={evidencePublic}
                        onChange={(e) => setEvidencePublic(e.target.checked)}
                      />
                      <span>Tampilkan di halaman tracking publik</span>
                    </label>
                    <Button
                      type="submit"
                      size="sm"
                      variant="outline"
                      disabled={busy || !evidenceFile}
                    >
                      {busy ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Upload className="h-4 w-4" />
                      )}
                      Unggah Bukti
                    </Button>
                  </div>
                </form>
              )}
            </CardContent>
          </Card>

          {/* Transfer History */}
          {transfers.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Riwayat Pengalihan ({ticket.transferCount}x)
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                {transfers.map((tr) => (
                  <div key={tr.id} className="rounded-md border p-3">
                    <p className="font-semibold text-primary">
                      {tr.fromAgencyName} → {tr.toAgencyName}
                    </p>
                    <p className="mt-0.5 text-muted-foreground">
                      Alasan: {tr.reason}
                    </p>
                  </div>
                ))}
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
              {events.map((evt) => (
                <div
                  key={evt.id}
                  className="border-l-2 border-primary/25 pl-4 space-y-1 text-xs"
                >
                  <div className="flex flex-wrap justify-between gap-2">
                    <span className="font-bold text-primary">
                      {evt.eventLabel}
                    </span>
                    <span className="font-mono text-muted-foreground">
                      {formatWibDateTime(evt.createdAt) ?? evt.createdAt}
                    </span>
                  </div>
                  {evt.publicNote && (
                    <p className="text-sm text-foreground">{evt.publicNote}</p>
                  )}
                  {evt.internalNote && (
                    <p className="rounded bg-accent/10 border border-accent/40 px-2 py-1 text-foreground">
                      <strong>Catatan Internal:</strong> {evt.internalNote}
                    </p>
                  )}
                  <p className="text-[11px] text-muted-foreground">
                    Oleh: {evt.actorLabel}
                  </p>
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
                {ticket.status === "REJECTED"
                  ? "Laporan ditolak (SLA tidak berlaku)"
                  : `Utilisasi SLA saat ini: ${sla.utilizationPct}%`}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {ticket.status === "NEW" && (
                <Button
                  className="w-full"
                  disabled={busy}
                  onClick={handleAccept}
                >
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                  Terima Laporan
                </Button>
              )}

              <div className="space-y-2 border-t pt-3">
                <label
                  htmlFor="officer-next-status"
                  className="block text-xs font-semibold"
                >
                  Ubah Status Penanganan
                </label>
                <select
                  id="officer-next-status"
                  value={nextStatus}
                  disabled={busy || isClosed || statusOptions.length === 0}
                  onChange={(e) =>
                    setNextStatus(e.target.value as TicketStatus)
                  }
                  className="h-9 w-full rounded-md border bg-card px-2.5 text-sm"
                >
                  {statusOptions.map((st) => (
                    <option key={st} value={st}>
                      {STATUS_LABELS[st]}
                    </option>
                  ))}
                </select>
                {nextStatus === "REJECTED" && !isClosed && (
                  <textarea
                    rows={2}
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    placeholder="Alasan penolakan publik wajib diisi (min. 5 karakter)..."
                    className="w-full rounded-md border bg-card px-3 py-2 text-xs"
                    maxLength={2000}
                  />
                )}
                <Button
                  variant="outline"
                  className="w-full"
                  disabled={
                    busy ||
                    isClosed ||
                    statusOptions.length === 0 ||
                    (nextStatus === "REJECTED" && rejectReason.trim().length < 5)
                  }
                  onClick={handleStatusSave}
                >
                  Simpan Status
                </Button>
              </div>

              <div className="space-y-2 border-t pt-3">
                <Button
                  variant="accent"
                  className="w-full"
                  disabled={busy || isClosed}
                  onClick={() => {
                    setActionError(null);
                    setCompleteOpen(true);
                  }}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Selesaikan Laporan
                </Button>
                <Button
                  variant="outline"
                  className="w-full"
                  disabled={busy || isClosed || otherAgencies.length === 0}
                  onClick={() => {
                    setActionError(null);
                    if (otherAgencies[0]) {
                      setTargetAgencyId(otherAgencies[0].id);
                    }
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
              {isClosed ? (
                <p className="rounded-md border bg-muted/30 p-3 text-xs text-muted-foreground">
                  Tiket sudah berstatus final (Selesai/Ditolak). Penambahan
                  catatan tidak lagi tersedia.
                </p>
              ) : (
                <form onSubmit={handleAddNote} className="space-y-3">
                  <div>
                    <label
                      htmlFor="officer-public-note"
                      className="mb-1 block text-xs font-medium"
                    >
                      Catatan Publik (Terlihat Warga)
                    </label>
                    <textarea
                      id="officer-public-note"
                      rows={2}
                      value={publicNote}
                      onChange={(e) => setPublicNote(e.target.value)}
                      placeholder="Contoh: Tim teknis sudah tiba di lokasi..."
                      className="w-full rounded-md border bg-card px-3 py-2 text-xs"
                      maxLength={2000}
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="officer-internal-note"
                      className="mb-1 block text-xs font-medium"
                    >
                      Catatan Internal (Khusus Staf)
                    </label>
                    <textarea
                      id="officer-internal-note"
                      rows={2}
                      value={internalNote}
                      onChange={(e) => setInternalNote(e.target.value)}
                      placeholder="Catatan koordinasi internal..."
                      className="w-full rounded-md border bg-card px-3 py-2 text-xs"
                      maxLength={2000}
                    />
                  </div>
                  <Button
                    type="submit"
                    size="sm"
                    className="w-full"
                    disabled={busy || (!publicNote.trim() && !internalNote.trim())}
                  >
                    Simpan Catatan
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>
        </aside>
      </div>

      {/* Transfer Modal */}
      <Dialog
        open={transferOpen}
        onOpenChange={(open) => !busy && setTransferOpen(open)}
      >
        <DialogContent hideCloseButton={busy}>
          <DialogHeader>
            <DialogTitle>Alihkan Laporan Antarinstansi</DialogTitle>
            <DialogDescription>
              Instansi saat ini: <strong>{ticket.agencyName}</strong>
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            {actionError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-2.5 text-xs text-destructive"
              >
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{actionError}</span>
              </div>
            )}
            <div className="flex items-start gap-2 rounded-md border border-sla-warning/40 bg-sla-warning/10 p-3 text-xs text-sla-warning">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                <strong>Peringatan SLA:</strong> Pengalihan instansi tidak akan
                me-reset batas waktu SLA yang sedang berjalan.
              </span>
            </div>
            <div>
              <label
                htmlFor="officer-transfer-agency"
                className="mb-1 block text-xs font-medium"
              >
                Instansi Tujuan
              </label>
              <select
                id="officer-transfer-agency"
                value={targetAgencyId}
                onChange={(e) => setTargetAgencyId(e.target.value)}
                className="h-10 w-full rounded-md border bg-card px-3 text-sm"
              >
                {otherAgencies.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="officer-transfer-reason"
                className="mb-1 block text-xs font-medium"
              >
                Alasan Pengalihan <span className="text-destructive">*</span>
              </label>
              <Input
                id="officer-transfer-reason"
                value={transferReason}
                onChange={(e) => setTransferReason(e.target.value)}
                placeholder="Wajib diisi (min. 5 karakter)"
                maxLength={500}
              />
            </div>
            <div>
              <label
                htmlFor="officer-transfer-note"
                className="mb-1 block text-xs font-medium"
              >
                Catatan Publik Tambahan (Opsional)
              </label>
              <Input
                id="officer-transfer-note"
                value={transferNote}
                onChange={(e) => setTransferNote(e.target.value)}
                placeholder="Catatan koordinasi..."
                maxLength={1000}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => setTransferOpen(false)}
            >
              Batal
            </Button>
            <Button
              onClick={handleTransferSubmit}
              disabled={busy || transferReason.trim().length < 5}
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              Konfirmasi Pengalihan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Completion Modal */}
      <Dialog
        open={completeOpen}
        onOpenChange={(open) => !busy && setCompleteOpen(open)}
      >
        <DialogContent hideCloseButton={busy}>
          <DialogHeader>
            <DialogTitle>Selesaikan Laporan</DialogTitle>
            <DialogDescription>
              Penyelesaian laporan wajib menyertakan catatan penyelesaian
              publik. Anda juga dapat melampirkan foto/dokumen bukti.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            {actionError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-2.5 text-xs text-destructive"
              >
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{actionError}</span>
              </div>
            )}
            <div>
              <label
                htmlFor="officer-completion-note"
                className="mb-1 block text-xs font-medium"
              >
                Catatan Penyelesaian <span className="text-destructive">*</span>
              </label>
              <textarea
                id="officer-completion-note"
                rows={3}
                value={completionNote}
                onChange={(e) => setCompletionNote(e.target.value)}
                placeholder="Jelaskan tindakan perbaikan yang telah selesai dilakukan (min. 5 karakter)..."
                className="w-full rounded-md border bg-card px-3 py-2 text-sm"
                maxLength={2000}
              />
            </div>
            <div>
              <label
                htmlFor="officer-completion-file"
                className="mb-1 block text-xs font-medium"
              >
                Bukti Penyelesaian (Opsional, JPG/PNG/WebP/PDF maks. 4 MB)
              </label>
              <input
                id="officer-completion-file"
                ref={completionInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={(e) => {
                  setCompletionFile(e.target.files?.[0] ?? null);
                  setCompletionUploadedFileKey(null);
                }}
                className="block w-full text-xs"
              />
              {completionFile && (
                <label className="mt-2 inline-flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={completionFilePublic}
                    onChange={(e) =>
                      setCompletionFilePublic(e.target.checked)
                    }
                  />
                  <span>Tampilkan bukti ini di halaman tracking publik</span>
                </label>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => setCompleteOpen(false)}
            >
              Batal
            </Button>
            <Button
              variant="accent"
              onClick={handleCompleteSubmit}
              disabled={busy || completionNote.trim().length < 5}
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              Konfirmasi Selesai
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
