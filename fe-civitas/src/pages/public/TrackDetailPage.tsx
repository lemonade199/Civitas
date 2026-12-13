import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  FileImage,
  Lock,
  ShieldCheck,
  ThumbsUp,
} from "lucide-react";
import { useCivitas } from "../../context/CivitasContext";
import {
  findSimilarTickets,
  formatDateTimeId,
  formatSlaMinutesLabel,
  getSlaMetrics,
  STATUS_LABELS,
  verifyTicketAuditChain,
} from "../../lib/sla";
import { TicketStatus } from "../../types/civitas";
import {
  PriorityText,
  SlaHealthText,
  TicketStatusText,
} from "../../components/StatusText";
import { ResilientImage } from "../../components/ResilientImage";

const PROGRESS_STEPS: TicketStatus[] = [
  "NEW",
  "ACCEPTED",
  "IN_PROGRESS",
  "COMPLETED",
];

export function TrackDetailPage({
  code,
  onNavigate,
}: {
  code: string;
  onNavigate: (path: string) => void;
}) {
  const {
    tickets,
    settings,
    supportedTicketIds,
    getAgencyById,
    getTicketAuditEvents,
    supportTicket,
    addRecentTrackCode,
    pushToast,
  } = useCivitas();

  const [verified, setVerified] = useState<null | {
    valid: boolean;
    totalBlocks: number;
    brokenSequences: number[];
  }>(null);

  const ticket = tickets.find(
    (t) => t.trackingCode.toUpperCase() === code.trim().toUpperCase(),
  );

  useEffect(() => {
    setVerified(null);
    if (ticket) {
      addRecentTrackCode(ticket.trackingCode);
    }
  }, [code, ticket?.id]);

  const events = useMemo(
    () => (ticket ? getTicketAuditEvents(ticket.id) : []),
    [ticket, getTicketAuditEvents],
  );

  const similarTickets = useMemo(() => {
    if (!ticket) return [];
    return findSimilarTickets(
      ticket.title,
      ticket.description,
      ticket.category,
      tickets,
      ticket.id,
    );
  }, [ticket, tickets]);

  if (!ticket) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center space-y-4">
        <AlertTriangle className="mx-auto h-10 w-10 text-[#F39422]" aria-hidden="true" />
        <h1 className="font-display text-2xl font-bold text-[#010038]">
          Tiket <span className="font-mono text-[#293A80]">{code}</span> Tidak
          Ditemukan
        </h1>
        <p className="text-sm text-[#4C5775]">
          Pastikan kode tracking sudah benar atau cari dari daftar skenario.
        </p>
        <button
          type="button"
          onClick={() => onNavigate("/track")}
          className="rounded-lg bg-[#293A80] px-5 py-2.5 text-sm font-semibold text-white cursor-pointer"
        >
          Kembali ke Pencarian Tiket
        </button>
      </div>
    );
  }

  const agency = getAgencyById(ticket.agencyId);
  const sla = getSlaMetrics(ticket, settings.slaMethod);
  const alreadySupported = supportedTicketIds.includes(ticket.id);
  const stepIndex =
    ticket.status === "REJECTED" ? 3 : PROGRESS_STEPS.indexOf(ticket.status);
  const progressPct = Math.round(((stepIndex + 1) / 4) * 100);

  const allPublicEvidence = [
    ...ticket.attachments,
    ...ticket.resolutionAttachments,
  ];

  const slaBarColor =
    sla.health === "OVERDUE" || sla.health === "COMPLETED_LATE"
      ? "bg-[#B42318]"
      : sla.health === "WARNING"
        ? "bg-[#F39422]"
        : "bg-[#157A4B]";

  const handleVerify = () => {
    const res = verifyTicketAuditChain(events);
    setVerified({
      valid: res.valid,
      totalBlocks: res.totalBlocks,
      brokenSequences: res.brokenSequences,
    });
    pushToast({
      title: res.valid
        ? `Audit Trail ${ticket.trackingCode} valid (${res.totalBlocks} blok)`
        : `Peringatan: Chain ${ticket.trackingCode} tidak valid`,
      variant: res.valid ? "success" : "error",
    });
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onNavigate("/track")}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#293A80] hover:underline cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Kembali ke Pencarian Tiket
        </button>
        <span className="font-mono text-xs text-[#4C5775]">
          Pelacakan Publik Terbuka
        </span>
      </div>

      {/* Public Privacy Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DCE3F1] bg-[#010038] px-5 py-3.5 text-xs text-[#D8E2F6]">
        <span className="inline-flex items-center gap-2">
          <Lock className="h-4 w-4 shrink-0 text-[#F39422]" aria-hidden="true" />
          <span>
            <strong className="text-white">Mode Privasi Publik:</strong>{" "}
            {ticket.isAnonymous
              ? "Laporan dikirim secara Anonim (identitas tidak dicatat)."
              : "Nama & kontak pelapor dirahasiakan."}{" "}
            Catatan internal petugas tidak pernah ditampilkan di halaman ini.
          </span>
        </span>
      </div>

      <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
        {/* Main Left 8 Columns */}
        <div className="lg:col-span-8 space-y-6">
          <section className="rounded-2xl border border-[#DCE3F1] bg-white p-6 sm:p-8 space-y-6">
            {/* Top Metadata Line */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EDF1F8] pb-4">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#4C5775]">
                <span className="font-mono text-sm font-bold text-[#010038]">
                  {ticket.trackingCode}
                </span>
                <span aria-hidden="true">·</span>
                <span>{ticket.category}</span>
                <span aria-hidden="true">·</span>
                <PriorityText priority={ticket.priority} />
                {ticket.isEscalated && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-[#B42318]">
                      Eskalasi Otomatis Aktif
                    </span>
                  </>
                )}
              </div>
              <TicketStatusText status={ticket.status} />
            </div>

            {/* Title & Description + Support CTA */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-2">
                <h1 className="font-display text-2xl font-bold tracking-tight text-[#010038]">
                  {ticket.title}
                </h1>
                <p className="text-sm leading-relaxed text-[#4C5775]">
                  {ticket.description}
                </p>
              </div>
              <button
                type="button"
                onClick={() => supportTicket(ticket.id)}
                className={`inline-flex min-h-[42px] shrink-0 items-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  alreadySupported
                    ? "border-[#293A80] bg-[#293A80] text-white"
                    : "border-[#DCE3F1] bg-[#F6F8FC] text-[#010038] hover:border-[#537EC5]"
                }`}
              >
                <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />
                {alreadySupported ? "Sudah Didukung" : "Dukung Laporan Serupa"} (
                <span className="tabular-nums">{ticket.supportCount}</span>)
              </button>
            </div>

            {/* Progress Bar */}
            <div className="space-y-3 border-y border-[#EDF1F8] py-5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#010038]">
                  Progres Penanganan
                </span>
                <span className="font-mono font-semibold text-[#293A80] tabular-nums">
                  {progressPct}%
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {PROGRESS_STEPS.map((st, idx) => {
                  const done = idx <= stepIndex;
                  const label =
                    idx === 3 && ticket.status === "REJECTED"
                      ? "Ditolak"
                      : STATUS_LABELS[st];
                  return (
                    <div key={st} className="space-y-1.5">
                      <div
                        className={`h-2 w-full rounded-full ${
                          done
                            ? ticket.status === "REJECTED" && idx === 3
                              ? "bg-[#B42318]"
                              : "bg-[#293A80]"
                            : "bg-[#E2E8F0]"
                        }`}
                      />
                      <span
                        className={`block text-xs ${
                          done
                            ? "font-semibold text-[#010038]"
                            : "text-[#7A86A3]"
                        }`}
                      >
                        {label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Structured Metadata */}
            <dl className="grid gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-[#4C5775]">Instansi Penanggung Jawab</dt>
                <dd className="mt-1 font-semibold text-[#010038]">
                  {agency?.name || ticket.agencyId}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#4C5775]">Lokasi Kejadian</dt>
                <dd className="mt-1 font-medium text-[#010038]">
                  {ticket.location}, Kel. {ticket.kelurahan} (RT/RW {ticket.rtRw})
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#4C5775]">Hasil Smart Triage</dt>
                <dd className="mt-1 text-xs leading-relaxed text-[#4C5775]">
                  {ticket.triageReason}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#4C5775]">Jumlah Pengalihan (Transfer)</dt>
                <dd className="mt-1 font-mono text-sm font-semibold text-[#010038] tabular-nums">
                  {ticket.transferCount} kali{" "}
                  <span className="font-sans text-xs font-normal text-[#4C5775]">
                    (SLA tidak pernah di-reset)
                  </span>
                </dd>
              </div>
            </dl>

            {/* Resolution or Rejection Public Note */}
            {ticket.resolutionNote && (
              <div className="rounded-xl border border-[#157A4B]/25 bg-[#F3FAF6] p-4">
                <p className="text-xs font-semibold text-[#157A4B]">
                  Catatan Penyelesaian Resmi
                </p>
                <p className="mt-1 text-sm text-[#010038]">
                  {ticket.resolutionNote}
                </p>
              </div>
            )}

            {ticket.rejectionReason && (
              <div className="rounded-xl border border-[#B42318]/25 bg-[#FEF3F2] p-4">
                <p className="text-xs font-semibold text-[#B42318]">
                  Alasan Penolakan Publik
                </p>
                <p className="mt-1 text-sm text-[#010038]">
                  {ticket.rejectionReason}
                </p>
              </div>
            )}

            {/* Public Evidence Gallery */}
            {allPublicEvidence.length > 0 && (
              <div className="space-y-3">
                <h2 className="font-display text-sm font-bold text-[#010038]">
                  Galeri Bukti Publik ({allPublicEvidence.length})
                </h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  {allPublicEvidence.map((att) => (
                    <div
                      key={att.id}
                      className="overflow-hidden rounded-xl border border-[#DCE3F1] bg-[#F6F8FC]"
                    >
                      {att.previewUrl ? (
                        <div className="aspect-[16/10] w-full overflow-hidden">
                          <ResilientImage
                            src={att.previewUrl}
                            alt={att.name}
                            className="h-full w-full object-cover"
                          />
                        </div>
                      ) : (
                        <div className="flex h-28 items-center justify-center bg-[#EDF1F8] text-[#537EC5]">
                          <FileImage className="h-8 w-8" />
                        </div>
                      )}
                      <div className="px-3.5 py-2.5 text-xs">
                        <p className="truncate font-semibold text-[#010038]">
                          {att.name}
                        </p>
                        <p className="text-[#4C5775]">
                          {att.uploadedBy === "OFFICER"
                            ? "Bukti Penyelesaian Petugas"
                            : "Bukti Awal Pelapor"}{" "}
                          · {att.sizeKb} KB
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Public Timeline (strictly excludes internalNote) */}
          <section className="rounded-2xl border border-[#DCE3F1] bg-white p-6 sm:p-8 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EDF1F8] pb-4">
              <div>
                <h2 className="font-display text-lg font-bold text-[#010038]">
                  Timeline Penanganan Publik &amp; Audit Trail SHA-256
                </h2>
                <p className="mt-0.5 text-xs text-[#4C5775]">
                  Hanya menampilkan riwayat publik (catatan internal petugas
                  disembunyikan).
                </p>
              </div>
              <button
                type="button"
                onClick={handleVerify}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#010038] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#293A80] whitespace-nowrap cursor-pointer"
              >
                <ShieldCheck className="h-4 w-4 text-[#F39422]" aria-hidden="true" />
                Verifikasi SHA-256
              </button>
            </div>

            {verified && (
              <div
                className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 text-xs font-semibold ${
                  verified.valid
                    ? "border-[#157A4B]/30 bg-[#F3FAF6] text-[#157A4B]"
                    : "border-[#B42318]/30 bg-[#FEF3F2] text-[#B42318]"
                }`}
              >
                {verified.valid ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>
                      Rantai Audit Valid — Seluruh {verified.totalBlocks} blok
                      hash SHA-256 cocok.
                    </span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>
                      Ketidaksesuaian Hash Terdeteksi pada urutan #
                      {verified.brokenSequences.join(", #")} — integritas blok
                      perlu diaudit.
                    </span>
                  </>
                )}
              </div>
            )}

            <ol className="space-y-4">
              {events.map((ev) => (
                <li
                  key={ev.id}
                  className="border-b border-[#EDF1F8] pb-4 last:border-b-0 last:pb-0"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-semibold text-[#537EC5] tabular-nums">
                        #{ev.sequence}
                      </span>
                      <span className="font-semibold text-[#010038]">
                        {ev.actorLabel}
                      </span>
                    </div>
                    <span className="font-mono text-[#4C5775] tabular-nums">
                      {formatDateTimeId(ev.timestamp)}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm text-[#010038]">
                    {ev.publicSummary}
                  </p>
                  <p className="mt-1.5 font-mono text-[11px] text-[#64748B]">
                    SHA-256: {ev.currentHash.slice(0, 26)}…
                  </p>
                </li>
              ))}
            </ol>
          </section>
        </div>

        {/* Right Sidebar 4 Columns */}
        <aside className="lg:col-span-4 space-y-5">
          {/* SLA Utilization Card */}
          <div className="rounded-2xl border border-[#DCE3F1] bg-white p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#010038]">
                <Clock className="h-4 w-4 text-[#537EC5]" aria-hidden="true" />
                Utilisasi SLA
              </span>
              <SlaHealthText health={sla.health} label={sla.shortLabel} />
            </div>

            <div>
              <p className="font-display text-2xl font-bold text-[#010038] tabular-nums">
                {sla.utilizationPct}%
              </p>
              <p className="mt-0.5 text-xs text-[#4C5775]">{sla.detail}</p>
            </div>

            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#EDF1F8]">
              <div
                className={`h-full rounded-full ${slaBarColor}`}
                style={{ width: `${Math.min(100, sla.utilizationPct)}%` }}
              />
            </div>

            <dl className="space-y-2 border-t border-[#EDF1F8] pt-4 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-[#4C5775]">Standar SLA</dt>
                <dd className="font-mono font-semibold text-[#010038]">
                  {formatSlaMinutesLabel(ticket.slaMinutes)}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#4C5775]">Tanggal Masuk</dt>
                <dd className="font-mono text-[#010038] tabular-nums">
                  {formatDateTimeId(ticket.createdAt)}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#4C5775]">Batas Waktu SLA</dt>
                <dd className="font-mono font-semibold text-[#010038] tabular-nums">
                  {formatDateTimeId(ticket.slaDeadline)}
                </dd>
              </div>
            </dl>
          </div>

          {/* Similar Active Tickets */}
          {similarTickets.length > 0 && (
            <div className="rounded-2xl border border-[#DCE3F1] bg-white p-6 space-y-3.5">
              <h2 className="font-display text-sm font-bold text-[#010038]">
                Laporan Serupa Terkait
              </h2>
              <div className="space-y-3">
                {similarTickets.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => onNavigate(`/track/${st.trackingCode}`)}
                    className="block w-full rounded-xl border border-[#EDF1F8] bg-[#F6F8FC] p-3 text-left hover:border-[#537EC5] cursor-pointer"
                  >
                    <p className="font-mono text-xs font-bold text-[#293A80]">
                      {st.trackingCode}
                    </p>
                    <p className="mt-0.5 line-clamp-1 text-xs font-semibold text-[#010038]">
                      {st.title}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#4C5775]">
                      {st.supportCount} dukungan · {st.location}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
