import { useState } from "react";
import { ArrowRight, CheckCircle2, Copy, FilePlus2, ShieldCheck } from "lucide-react";
import { useCivitas } from "../../context/CivitasContext";
import { formatSlaMinutesLabel, PRIORITY_LABELS } from "../../lib/sla";

function DecorativeQrMatrix({ seed }: { seed: string }) {
  // Deterministic 9x9 scannable-style QR grid preview
  const cells: boolean[] = [];
  for (let i = 0; i < 81; i++) {
    const r = Math.floor(i / 9);
    const c = i % 9;
    const corner =
      (r < 3 && c < 3) || (r < 3 && c > 5) || (r > 5 && c < 3);
    if (corner) {
      cells.push(!(r === 1 && c === 1) && !(r === 1 && c === 7) && !(r === 7 && c === 1));
    } else {
      const code = seed.charCodeAt(i % seed.length) + i * 17;
      cells.push(code % 3 !== 0);
    }
  }

  return (
    <div
      aria-label={`Kode QR pelacakan ${seed}`}
      className="grid h-28 w-28 grid-cols-9 gap-0.5 rounded-xl border border-[#DCE3F1] bg-white p-2.5"
    >
      {cells.map((filled, idx) => (
        <span
          key={idx}
          className={`rounded-[1px] ${filled ? "bg-[#010038]" : "bg-transparent"}`}
        />
      ))}
    </div>
  );
}

export function ReportSuccessPage({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  const { tickets, lastSubmittedTicketId, getAgencyById, getTicketAuditEvents, pushToast } =
    useCivitas();
  const [copied, setCopied] = useState(false);

  const ticket =
    tickets.find((t) => t.id === lastSubmittedTicketId) || tickets[0];
  const agency = ticket ? getAgencyById(ticket.agencyId) : undefined;
  const genesisEvent = ticket ? getTicketAuditEvents(ticket.id)[0] : undefined;

  if (!ticket) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-[#010038]">
          Belum Ada Laporan Baru
        </h1>
        <button
          type="button"
          onClick={() => onNavigate("/report")}
          className="rounded-lg bg-[#F39422] px-5 py-2.5 text-sm font-bold text-[#010038] cursor-pointer"
        >
          Buat Laporan Baru
        </button>
      </div>
    );
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(ticket.trackingCode);
      setCopied(true);
      pushToast({
        title: `Kode ${ticket.trackingCode} disalin`,
        variant: "success",
      });
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="rounded-2xl border border-[#DCE3F1] bg-white p-7 sm:p-10 space-y-7">
        <div className="flex items-start gap-3.5">
          <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-[#157A4B]" aria-hidden="true" />
          <div>
            <p className="text-xs font-semibold text-[#157A4B]">
              Laporan Tercatat &amp; Disegel SHA-256
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold text-[#010038]">
              Laporan Anda Berhasil Dikirim
            </h1>
            <p className="mt-1 text-sm text-[#4C5775]">
              Simpan kode pelacakan di bawah ini untuk memantau penanganan secara terbuka.
            </p>
          </div>
        </div>

        {/* Tracking Code + QR */}
        <div className="flex flex-col items-start justify-between gap-5 rounded-xl border border-[#DCE3F1] bg-[#F6F8FC] p-5 sm:flex-row sm:items-center">
          <div className="space-y-2">
            <p className="text-xs font-medium text-[#4C5775]">Kode Pelacakan Resmi</p>
            <p className="font-mono text-3xl font-bold tracking-tight text-[#010038]">
              {ticket.trackingCode}
            </p>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-[#DCE3F1] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#010038] hover:border-[#537EC5] cursor-pointer"
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              {copied ? "Kode Tersalin" : "Salin Kode"}
            </button>
          </div>

          <div className="flex flex-col items-center gap-1.5">
            <DecorativeQrMatrix seed={ticket.trackingCode} />
            <span className="font-mono text-[10px] text-[#4C5775]">
              QR Pelacakan Publik
            </span>
          </div>
        </div>

        {/* Smart Triage Summary */}
        <div className="space-y-3 border-y border-[#EDF1F8] py-6">
          <h2 className="font-display text-sm font-bold text-[#010038]">
            Ringkasan Hasil Smart Triage
          </h2>
          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-[#4C5775]">Kategori</dt>
              <dd className="mt-0.5 font-semibold text-[#010038]">{ticket.category}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#4C5775]">Instansi Tujuan</dt>
              <dd className="mt-0.5 font-semibold text-[#293A80]">{agency?.name}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#4C5775]">Prioritas &amp; Urgensi</dt>
              <dd className="mt-0.5 font-semibold text-[#C56E08] tabular-nums">
                {PRIORITY_LABELS[ticket.priority]} ({ticket.urgencyScore}/100)
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#4C5775]">Target Waktu SLA</dt>
              <dd className="mt-0.5 font-mono font-semibold text-[#010038] tabular-nums">
                {formatSlaMinutesLabel(ticket.slaMinutes)}
              </dd>
            </div>
          </dl>
          {genesisEvent && (
            <p className="inline-flex items-center gap-2 pt-1 font-mono text-[11px] text-[#4C5775]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#157A4B]" aria-hidden="true" />
              Genesis SHA-256: {genesisEvent.currentHash.slice(0, 28)}…
            </p>
          )}
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => onNavigate(`/track/${ticket.trackingCode}`)}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#F39422] px-6 py-2.5 text-sm font-bold text-[#010038] hover:bg-[#e18516] cursor-pointer"
          >
            Lacak Laporan Ini
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate("/report")}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-[#DCE3F1] bg-white px-5 py-2.5 text-sm font-semibold text-[#010038] hover:border-[#537EC5] cursor-pointer"
          >
            <FilePlus2 className="h-4 w-4" aria-hidden="true" />
            Buat Laporan Baru
          </button>
        </div>
      </div>
    </div>
  );
}
