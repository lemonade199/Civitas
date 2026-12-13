import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRightLeft,
  CheckCircle2,
  ExternalLink,
  FileImage,
  Loader2,
  Lock,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useCivitas } from "../../context/CivitasContext";
import {
  ALLOWED_STATUS_TRANSITIONS,
  formatDateTimeId,
  formatSlaMinutesLabel,
  getSlaMetrics,
  STATUS_LABELS,
} from "../../lib/sla";
import { TicketStatus } from "../../types/civitas";
import {
  PriorityText,
  SlaHealthText,
  TicketStatusText,
} from "../../components/StatusText";
import { ResilientImage } from "../../components/ResilientImage";
import {
  ProcessedUploadFile,
  processUploadFiles,
} from "../../services/fileService";

export function OfficerTicketDetailPage({
  ticketId,
  onNavigate,
}: {
  ticketId: string;
  onNavigate: (path: string) => void;
}) {
  const {
    tickets,
    agencies,
    settings,
    nowMs,
    role,
    getAgencyById,
    getTicketAuditEvents,
    acceptTicket,
    updateTicketStatus,
    completeTicket,
    reopenTicket,
    transferTicket,
    addTicketNote,
    addTicketEvidence,
  } = useCivitas();

  const ticket = tickets.find(
    (t) =>
      t.id === ticketId ||
      t.trackingCode.toUpperCase() === ticketId.toUpperCase(),
  );

  const availableNextStatuses: TicketStatus[] = ticket
    ? ALLOWED_STATUS_TRANSITIONS[ticket.status].filter((s) => s !== "COMPLETED")
    : [];

  const [statusChoice, setStatusChoice] = useState<TicketStatus>("IN_PROGRESS");
  const [statusReason, setStatusReason] = useState("");
  const [statusErr, setStatusErr] = useState("");
  const [publicNote, setPublicNote] = useState("");
  const [internalNote, setInternalNote] = useState("");
  const [evidenceUploading, setEvidenceUploading] = useState(false);
  const [evidenceErr, setEvidenceErr] = useState<string | null>(null);

  // Complete Modal
  const [completeOpen, setCompleteOpen] = useState(false);
  const [resolutionNote, setResolutionNote] = useState("");
  const [resFiles, setResFiles] = useState<ProcessedUploadFile[]>([]);
  const [resUploading, setResUploading] = useState(false);
  const [completeErr, setCompleteErr] = useState("");

  // Transfer Modal
  const [transferOpen, setTransferOpen] = useState(false);
  const [targetAgencyId, setTargetAgencyId] = useState("");
  const [transferReason, setTransferReason] = useState("");
  const [transferErr, setTransferErr] = useState("");

  // Reopen Modal (Admin only)
  const [reopenOpen, setReopenOpen] = useState(false);
  const [reopenReason, setReopenReason] = useState("");
  const [reopenErr, setReopenErr] = useState("");

  useEffect(() => {
    if (availableNextStatuses.length > 0 && !availableNextStatuses.includes(statusChoice)) {
      setStatusChoice(availableNextStatuses[0]);
    }
  }, [ticket?.status]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!ticket) {
    return (
      <div className="rounded-2xl border border-[#DCE3F1] bg-white p-10 text-center space-y-3">
        <h1 className="font-display text-xl font-bold text-[#010038]">
          Tiket Tidak Ditemukan
        </h1>
        <button
          type="button"
          onClick={() =>
            onNavigate(role === "ADMIN" ? "/admin/tickets" : "/officer/tickets")
          }
          className="rounded-lg bg-[#14213D] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
        >
          Kembali ke Daftar Tiket
        </button>
      </div>
    );
  }

  const agency = getAgencyById(ticket.agencyId);
  const sla = getSlaMetrics(ticket, settings.slaMethod, nowMs);
  const events = getTicketAuditEvents(ticket.id);
  const allEvidence = [...ticket.attachments, ...ticket.resolutionAttachments];
  const isClosed = ticket.status === "COMPLETED" || ticket.status === "REJECTED";
  const activeTransferTargets = agencies.filter(
    (a) => a.isActive && a.id !== ticket.agencyId,
  );

  const handleFieldEvidencePick = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const picked = e.target.files;
    if (!picked || picked.length === 0) return;
    setEvidenceErr(null);
    setEvidenceUploading(true);
    const result = await processUploadFiles(picked, 0, 3);
    setEvidenceUploading(false);
    if (result.errors.length > 0) {
      setEvidenceErr(result.errors.join(" "));
    }
    result.accepted.forEach((f) => addTicketEvidence(ticket.id, f));
    e.target.value = "";
  };

  const handleResolutionFilesPick = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const picked = e.target.files;
    if (!picked || picked.length === 0) return;
    setCompleteErr("");
    setResUploading(true);
    const result = await processUploadFiles(picked, resFiles.length, 3);
    setResUploading(false);
    if (result.accepted.length > 0) {
      setResFiles((prev) => [...prev, ...result.accepted].slice(0, 3));
    }
    if (result.errors.length > 0) {
      setCompleteErr(result.errors.join(" "));
    }
    e.target.value = "";
  };

  const handleStatusSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setStatusErr("");
    if (statusChoice === "REJECTED" && statusReason.trim().length < 10) {
      setStatusErr("Alasan penolakan publik wajib minimal 10 karakter.");
      return;
    }
    const ok = updateTicketStatus(ticket.id, statusChoice, statusReason);
    if (ok) {
      setStatusReason("");
    }
  };

  const handleNoteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!publicNote.trim() && !internalNote.trim()) return;
    addTicketNote(ticket.id, publicNote, internalNote);
    setPublicNote("");
    setInternalNote("");
  };

  const handleCompleteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (resolutionNote.trim().length < 10) {
      setCompleteErr("Catatan penyelesaian wajib diisi minimal 10 karakter.");
      return;
    }
    if (resFiles.length === 0) {
      setCompleteErr("Unggah minimal 1 foto atau dokumen bukti penyelesaian.");
      return;
    }
    setCompleteErr("");
    const ok = completeTicket(ticket.id, resolutionNote, resFiles);
    if (ok) {
      setCompleteOpen(false);
      setResolutionNote("");
      setResFiles([]);
    }
  };

  const handleTransferSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const dest = targetAgencyId || activeTransferTargets[0]?.id || "";
    if (!dest || dest === ticket.agencyId) {
      setTransferErr("Pilih instansi tujuan aktif yang berbeda.");
      return;
    }
    if (transferReason.trim().length < 10) {
      setTransferErr("Alasan pengalihan wajib diisi minimal 10 karakter.");
      return;
    }
    setTransferErr("");
    const ok = transferTicket(ticket.id, dest, transferReason);
    if (ok) {
      setTransferOpen(false);
      setTransferReason("");
    }
  };

  const handleReopenSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (reopenReason.trim().length < 10) {
      setReopenErr("Alasan pembukaan kembali minimal 10 karakter.");
      return;
    }
    const ok = reopenTicket(ticket.id, reopenReason);
    if (ok) {
      setReopenOpen(false);
      setReopenReason("");
      setReopenErr("");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() =>
            onNavigate(role === "ADMIN" ? "/admin/tickets" : "/officer/tickets")
          }
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#14213D] hover:underline cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Kembali ke Daftar Tiket
        </button>

        <button
          type="button"
          onClick={() => onNavigate(`/track/${ticket.trackingCode}`)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE3F1] bg-white px-3 py-1.5 text-xs font-semibold text-[#14213D] hover:border-[#14213D] cursor-pointer"
        >
          Lihat Tampilan Publik
          <ExternalLink className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left 8 Columns: Full Officer Ticket Detail */}
        <div className="lg:col-span-8 space-y-6">
          <section className="rounded-2xl border border-[#DCE3F1] bg-white p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EDF1F8] pb-4">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#4C5775]">
                <span className="font-mono text-sm font-bold text-[#010038]">
                  {ticket.trackingCode}
                </span>
                <span>·</span>
                <span>{ticket.category}</span>
                <span>·</span>
                <PriorityText priority={ticket.priority} />
                <span>·</span>
                <span className="font-mono font-semibold text-[#14213D] tabular-nums">
                  Urgensi {ticket.urgencyScore}/100
                </span>
              </div>
              <TicketStatusText status={ticket.status} />
            </div>

            <div>
              <h1 className="font-display text-2xl font-bold text-[#010038]">
                {ticket.title}
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-[#4C5775]">
                {ticket.description}
              </p>
            </div>

            <dl className="grid gap-4 border-y border-[#EDF1F8] py-4 text-xs sm:grid-cols-2">
              <div>
                <dt className="text-[#4C5775]">Instansi Penanggung Jawab</dt>
                <dd className="mt-1 font-semibold text-[#010038]">
                  {agency?.name}
                </dd>
              </div>
              <div>
                <dt className="text-[#4C5775]">Lokasi Kejadian</dt>
                <dd className="mt-1 font-semibold text-[#010038]">
                  {ticket.location}, Kel. {ticket.kelurahan} (RT/RW {ticket.rtRw})
                </dd>
              </div>
              <div>
                <dt className="text-[#4C5775]">Identitas Pelapor (Khusus Staf)</dt>
                <dd className="mt-1 flex items-center gap-1.5 font-semibold text-[#010038]">
                  <Lock className="h-3.5 w-3.5 text-[#14213D]" />
                  {ticket.isAnonymous
                    ? "Anonim (Identitas tidak dicatat)"
                    : `${ticket.reporterName || "Warga"} · ${ticket.reporterContact || "-"}`}
                </dd>
              </div>
              <div>
                <dt className="text-[#4C5775]">Alasan Smart Triage</dt>
                <dd className="mt-1 text-[#010038]">{ticket.triageReason}</dd>
              </div>
            </dl>

            {/* Real Evidence Uploader */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-sm font-bold text-[#010038]">
                  Bukti &amp; Dokumentasi ({allEvidence.length})
                </h2>
                {!isClosed && (
                  <label
                    className={`inline-flex items-center gap-1.5 rounded-lg border border-[#DCE3F1] bg-[#F6F8FC] px-3 py-1.5 text-xs font-semibold text-[#14213D] hover:border-[#14213D] ${
                      evidenceUploading ? "opacity-60 cursor-wait" : "cursor-pointer"
                    }`}
                  >
                    {evidenceUploading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Upload className="h-3.5 w-3.5" />
                    )}
                    {evidenceUploading ? "Mengunggah..." : "Unggah Bukti Lapangan"}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,.pdf"
                      multiple
                      disabled={evidenceUploading}
                      onChange={handleFieldEvidencePick}
                      className="sr-only"
                    />
                  </label>
                )}
              </div>

              {evidenceErr && (
                <p className="flex items-center gap-1.5 text-xs font-medium text-[#C0392B]">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  {evidenceErr}
                </p>
              )}

              {allEvidence.length === 0 ? (
                <p className="text-xs text-[#4C5775]">
                  Belum ada file bukti terlampir.
                </p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {allEvidence.map((att) => (
                    <div
                      key={att.id}
                      className="flex items-center gap-3 rounded-xl border border-[#DCE3F1] bg-[#F6F8FC] p-2.5 text-xs"
                    >
                      {att.previewUrl ? (
                        <div className="h-12 w-16 shrink-0 overflow-hidden rounded-lg">
                          <ResilientImage
                            src={att.previewUrl}
                            alt={att.name}
                            className="h-full w-full object-cover"
                          />
                        </div>
                      ) : (
                        <FileImage className="h-6 w-6 shrink-0 text-[#14213D]" />
                      )}
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-[#010038]">
                          {att.name}
                        </p>
                        <p className="text-[#4C5775]">
                          {att.uploadedBy === "OFFICER" ? "Petugas" : "Warga"} ·{" "}
                          {att.sizeKb} KB
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Transfer History */}
            {ticket.transferHistory.length > 0 && (
              <div className="rounded-xl border border-[#FCA311]/45 bg-[#FFF9F0] p-4 space-y-2">
                <p className="text-xs font-bold text-[#010038]">
                  Riwayat Pengalihan Instansi ({ticket.transferCount}x — SLA Tidak
                  Di-reset)
                </p>
                {ticket.transferHistory.map((tr) => (
                  <div key={tr.id} className="text-xs text-[#4C5775]">
                    <span className="font-semibold text-[#010038]">
                      {getAgencyById(tr.fromAgencyId)?.shortName} →{" "}
                      {getAgencyById(tr.toAgencyId)?.shortName}
                    </span>{" "}
                    ({formatDateTimeId(tr.timestamp)}): {tr.reason}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Full Timeline Including Internal Notes */}
          <section className="rounded-2xl border border-[#DCE3F1] bg-white p-6 space-y-4">
            <h2 className="font-display text-base font-bold text-[#010038]">
              Timeline Lengkap (Termasuk Catatan Internal Petugas)
            </h2>
            <ol className="space-y-4">
              {events.map((ev) => (
                <li
                  key={ev.id}
                  className="border-b border-[#EDF1F8] pb-4 last:border-b-0 last:pb-0 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-[#010038]">
                      #{ev.sequence} · {ev.actorLabel} ({ev.eventType})
                    </span>
                    <span className="font-mono text-[#4C5775] tabular-nums">
                      {formatDateTimeId(ev.timestamp)}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-[#010038]">
                    {ev.publicSummary}
                  </p>
                  {ev.internalNote && (
                    <p className="mt-2 rounded-lg bg-[#F6F8FC] px-3 py-2 text-xs text-[#14213D]">
                      <strong>Catatan Internal (Rahasia):</strong>{" "}
                      {ev.internalNote}
                    </p>
                  )}
                </li>
              ))}
            </ol>
          </section>
        </div>

        {/* Right 4 Columns: Officer Action Panel */}
        <aside className="lg:col-span-4 space-y-5">
          {/* SLA Status Box */}
          <div className="rounded-2xl border border-[#DCE3F1] bg-white p-5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#4C5775]">
                Status SLA ({formatSlaMinutesLabel(ticket.slaMinutes)})
              </span>
              <SlaHealthText health={sla.health} label={`${sla.utilizationPct}%`} />
            </div>
            <p className="font-display text-lg font-bold text-[#010038]">
              {sla.detail}
            </p>
            <p className="font-mono text-[11px] text-[#4C5775]">
              Batas: {formatDateTimeId(ticket.slaDeadline)}
            </p>
          </div>

          {/* Primary Actions */}
          <div className="rounded-2xl border border-[#DCE3F1] bg-white p-5 space-y-4">
            <h2 className="font-display text-sm font-bold text-[#010038]">
              Panel Aksi Penanganan
            </h2>

            {isClosed ? (
              <div className="space-y-3 rounded-xl border border-[#E5E5E5] bg-[#F6F8FC] p-4 text-xs text-[#4C5775]">
                <p className="font-semibold text-[#14213D]">
                  Tiket berstatus {STATUS_LABELS[ticket.status]} (Ditutup)
                </p>
                <p>
                  Status dan pengalihan terkunci secara otomatis untuk menjaga
                  integritas SLA serta Audit Trail SHA-256.
                </p>
                {role === "ADMIN" && (
                  <button
                    type="button"
                    onClick={() => setReopenOpen(true)}
                    className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-[#14213D] bg-white text-xs font-semibold text-[#14213D] hover:bg-[#14213D] hover:text-white cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Buka Kembali Tiket (Admin)
                  </button>
                )}
              </div>
            ) : (
              <>
                {ticket.status === "NEW" && (
                  <button
                    type="button"
                    onClick={() => acceptTicket(ticket.id)}
                    className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#14213D] text-xs font-semibold text-white hover:bg-[#000000] cursor-pointer"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Terima Laporan
                  </button>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setCompleteOpen(true)}
                    disabled={ticket.status === "NEW"}
                    title={
                      ticket.status === "NEW"
                        ? "Terima laporan terlebih dahulu sebelum menyelesaikan"
                        : undefined
                    }
                    className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-[#FCA311] px-3 text-xs font-bold text-[#14213D] hover:bg-[#FCA311]/90 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                  >
                    Selesaikan
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTargetAgencyId(activeTransferTargets[0]?.id || "");
                      setTransferOpen(true);
                    }}
                    disabled={activeTransferTargets.length === 0}
                    className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-[#DCE3F1] bg-white px-3 text-xs font-semibold text-[#010038] hover:border-[#14213D] disabled:opacity-45 cursor-pointer"
                  >
                    <ArrowRightLeft className="h-3.5 w-3.5" />
                    Alihkan
                  </button>
                </div>

                {/* Update Status Form (State-Machine Validated) */}
                {availableNextStatuses.length > 0 && (
                  <form
                    onSubmit={handleStatusSubmit}
                    className="space-y-2.5 border-t border-[#EDF1F8] pt-4"
                  >
                    <label
                      htmlFor="act-status"
                      className="block text-xs font-semibold text-[#010038]"
                    >
                      Ubah Status Penanganan
                    </label>
                    <select
                      id="act-status"
                      value={statusChoice}
                      onChange={(e) => {
                        setStatusChoice(e.target.value as TicketStatus);
                        setStatusErr("");
                      }}
                      className="h-9 w-full rounded-lg border border-[#DCE3F1] bg-[#F6F8FC] px-2.5 text-xs text-[#010038]"
                    >
                      {availableNextStatuses.map((st) => (
                        <option key={st} value={st}>
                          {STATUS_LABELS[st]} ({st})
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={statusReason}
                      onChange={(e) => {
                        setStatusReason(e.target.value);
                        if (statusErr) setStatusErr("");
                      }}
                      placeholder={
                        statusChoice === "REJECTED"
                          ? "Wajib isi alasan penolakan publik (min. 10 karakter)..."
                          : "Catatan singkat perubahan status (opsional)"
                      }
                      className="h-9 w-full rounded-lg border border-[#DCE3F1] bg-[#F6F8FC] px-3 text-xs text-[#010038]"
                    />
                    {statusErr && (
                      <p className="text-[11px] font-medium text-[#C0392B]">
                        {statusErr}
                      </p>
                    )}
                    <button
                      type="submit"
                      className="h-9 w-full rounded-lg border border-[#14213D] text-xs font-semibold text-[#14213D] hover:bg-[#14213D] hover:text-white cursor-pointer"
                    >
                      Terapkan Status
                    </button>
                  </form>
                )}
              </>
            )}

            {/* Add Public & Internal Note Form */}
            <form
              onSubmit={handleNoteSubmit}
              className="space-y-2.5 border-t border-[#EDF1F8] pt-4"
            >
              <p className="text-xs font-semibold text-[#010038]">
                Tambah Catatan Penanganan
              </p>
              <textarea
                rows={2}
                value={publicNote}
                onChange={(e) => setPublicNote(e.target.value)}
                placeholder="Catatan Publik (tampil di pelacakan warga)..."
                className="w-full rounded-lg border border-[#DCE3F1] bg-[#F6F8FC] p-2.5 text-xs text-[#010038]"
              />
              <textarea
                rows={2}
                value={internalNote}
                onChange={(e) => setInternalNote(e.target.value)}
                placeholder="Catatan Internal (rahasia, tidak tampil ke publik)..."
                className="w-full rounded-lg border border-[#DCE3F1] bg-[#F6F8FC] p-2.5 text-xs text-[#010038]"
              />
              <button
                type="submit"
                className="h-9 w-full rounded-lg bg-[#14213D] text-xs font-semibold text-white hover:bg-[#000000] cursor-pointer"
              >
                Simpan Catatan
              </button>
            </form>
          </div>
        </aside>
      </div>

      {/* Modal Selesaikan Laporan */}
      {completeOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#14213D]/55 p-4 backdrop-blur-xs"
        >
          <form
            onSubmit={handleCompleteSubmit}
            className="w-full max-w-lg rounded-2xl border border-[#DCE3F1] bg-white p-6 shadow-xl space-y-4"
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-display text-lg font-bold text-[#010038]">
                  Selesaikan Laporan {ticket.trackingCode}
                </h3>
                <p className="text-xs text-[#4C5775]">
                  Wajib menyertakan catatan penyelesaian publik dan minimal 1 file bukti.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCompleteOpen(false)}
                className="p-1 text-[#7A86A3] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {completeErr && (
              <p className="rounded-lg bg-[#FEF3F2] px-3 py-2 text-xs font-semibold text-[#C0392B]">
                {completeErr}
              </p>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#010038]">
                Catatan Penyelesaian Publik *
              </label>
              <textarea
                rows={3}
                value={resolutionNote}
                onChange={(e) => setResolutionNote(e.target.value)}
                placeholder="Jelaskan hasil pekerjaan yang telah tuntas di lapangan..."
                className="mt-1.5 w-full rounded-lg border border-[#DCE3F1] bg-[#F6F8FC] p-3 text-xs text-[#010038]"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-[#010038]">
                  File Bukti Penyelesaian * ({resFiles.length}/3)
                </label>
                <span className="text-[11px] text-[#4C5775]">
                  JPG/PNG/WEBP/PDF · maks. 5 MB
                </span>
              </div>
              <label
                className={`inline-flex items-center gap-1.5 rounded-lg border border-dashed border-[#14213D]/40 bg-[#F6F8FC] px-3.5 py-2 text-xs font-semibold text-[#14213D] ${
                  resFiles.length >= 3 || resUploading
                    ? "opacity-50 cursor-not-allowed"
                    : "cursor-pointer hover:border-[#14213D]"
                }`}
              >
                {resUploading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Upload className="h-3.5 w-3.5" />
                )}
                {resUploading ? "Memproses..." : "Pilih File Bukti Penyelesaian"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,.pdf"
                  multiple
                  disabled={resFiles.length >= 3 || resUploading}
                  onChange={handleResolutionFilesPick}
                  className="sr-only"
                />
              </label>

              {resFiles.length > 0 && (
                <div className="space-y-2 pt-1">
                  {resFiles.map((f, idx) => (
                    <div
                      key={`${f.name}-${idx}`}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[#DCE3F1] bg-[#F6F8FC] px-3 py-2 text-xs"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        {f.previewUrl ? (
                          <img
                            src={f.previewUrl}
                            alt={f.name}
                            className="h-8 w-10 shrink-0 rounded object-cover"
                          />
                        ) : (
                          <FileImage className="h-4 w-4 shrink-0 text-[#14213D]" />
                        )}
                        <span className="truncate font-semibold text-[#010038]">
                          {f.name}
                        </span>
                        <span className="text-[#4C5775] tabular-nums">
                          ({f.sizeKb} KB)
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setResFiles((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label={`Hapus ${f.name}`}
                        className="rounded p-1 text-[#C0392B] hover:bg-[#FEF3F2] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCompleteOpen(false)}
                className="h-10 rounded-lg border border-[#DCE3F1] px-4 text-xs font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="h-10 rounded-lg bg-[#2E7D5B] px-5 text-xs font-bold text-white cursor-pointer"
              >
                Konfirmasi Selesai
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Alihkan ke Instansi Lain */}
      {transferOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#14213D]/55 p-4 backdrop-blur-xs"
        >
          <form
            onSubmit={handleTransferSubmit}
            className="w-full max-w-lg rounded-2xl border border-[#DCE3F1] bg-white p-6 shadow-xl space-y-4"
          >
            <div className="flex items-start justify-between">
              <h3 className="font-display text-lg font-bold text-[#010038]">
                Alihkan {ticket.trackingCode} ke Instansi Lain
              </h3>
              <button
                type="button"
                onClick={() => setTransferOpen(false)}
                className="p-1 text-[#7A86A3] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-start gap-2 rounded-xl border border-[#FCA311]/55 bg-[#FFF9F0] p-3 text-xs text-[#14213D]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#14213D]" />
              <span>
                <strong>Peringatan SLA:</strong> Pengalihan menambah Transfer
                Count dan <strong>TIDAK me-reset batas SLA</strong> (
                {formatDateTimeId(ticket.slaDeadline)}).
              </span>
            </div>

            {transferErr && (
              <p className="rounded-lg bg-[#FEF3F2] px-3 py-2 text-xs font-semibold text-[#C0392B]">
                {transferErr}
              </p>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#010038]">
                Instansi Tujuan *
              </label>
              <select
                value={targetAgencyId}
                onChange={(e) => setTargetAgencyId(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-lg border border-[#DCE3F1] bg-[#F6F8FC] px-3 text-xs text-[#010038]"
              >
                {activeTransferTargets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#010038]">
                Alasan Pengalihan Wajib (Terbuka ke Publik) *
              </label>
              <textarea
                rows={3}
                value={transferReason}
                onChange={(e) => setTransferReason(e.target.value)}
                placeholder="Jelaskan alasan kewenangan teknis instansi tujuan..."
                className="mt-1.5 w-full rounded-lg border border-[#DCE3F1] bg-[#F6F8FC] p-3 text-xs text-[#010038]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setTransferOpen(false)}
                className="h-10 rounded-lg border border-[#DCE3F1] px-4 text-xs font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="h-10 rounded-lg bg-[#14213D] px-5 text-xs font-bold text-white hover:bg-[#000000] cursor-pointer"
              >
                Alihkan Laporan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Buka Kembali Tiket (Admin) */}
      {reopenOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#14213D]/55 p-4 backdrop-blur-xs"
        >
          <form
            onSubmit={handleReopenSubmit}
            className="w-full max-w-md rounded-2xl border border-[#DCE3F1] bg-white p-6 shadow-xl space-y-4"
          >
            <div className="flex items-start justify-between">
              <h3 className="font-display text-lg font-bold text-[#010038]">
                Buka Kembali {ticket.trackingCode}
              </h3>
              <button
                type="button"
                onClick={() => setReopenOpen(false)}
                className="p-1 text-[#7A86A3] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {reopenErr && (
              <p className="rounded-lg bg-[#FEF3F2] px-3 py-2 text-xs font-semibold text-[#C0392B]">
                {reopenErr}
              </p>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#010038]">
                Alasan Pembukaan Kembali (Dicatat di Audit Trail) *
              </label>
              <textarea
                rows={3}
                value={reopenReason}
                onChange={(e) => setReopenReason(e.target.value)}
                placeholder="Contoh: Warga melapor perbaikan belum tuntas di lapangan..."
                className="mt-1.5 w-full rounded-lg border border-[#DCE3F1] bg-[#F6F8FC] p-3 text-xs text-[#010038]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setReopenOpen(false)}
                className="h-10 rounded-lg border border-[#DCE3F1] px-4 text-xs font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="h-10 rounded-lg bg-[#14213D] px-5 text-xs font-bold text-white hover:bg-[#000000] cursor-pointer"
              >
                Buka Kembali
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
