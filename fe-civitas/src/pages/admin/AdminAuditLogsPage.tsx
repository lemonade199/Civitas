import React, { useEffect, useMemo, useState } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  Eye,
  Layers,
  Search,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";
import { useCivitas } from "../../context/CivitasContext";
import {
  AuditChainVerification,
  canonicalAuditPayload,
  formatDateTimeId,
  verifyTicketAuditChain,
} from "../../lib/sla";
import { AuditEvent, AuditEventType } from "../../types/civitas";

const EVENT_TYPES: AuditEventType[] = [
  "CREATED",
  "ACCEPTED",
  "STATUS_CHANGED",
  "TRANSFERRED",
  "NOTE_ADDED",
  "EVIDENCE_UPLOADED",
  "ESCALATED",
  "COMPLETED",
  "REJECTED",
];

function getEventPillClass(eventType: AuditEventType): string {
  if (eventType === "ESCALATED") {
    return "bg-[#C0392B] text-white";
  }
  if (eventType === "COMPLETED") {
    return "bg-[#2E7D5B] text-white";
  }
  if (eventType === "REJECTED") {
    return "bg-[#E5E5E5] text-[#14213D]";
  }
  return "bg-[#14213D]/10 text-[#14213D]";
}

function formatSplitDateTime(isoString: string): { date: string; time: string } {
  const d = new Date(isoString);
  const date = new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
  const time = new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
  return { date, time };
}

export function AdminAuditLogsPage({
  query,
}: {
  query: Record<string, string>;
}) {
  const { tickets, auditEvents, getTicketAuditEvents, pushToast } =
    useCivitas();

  const defaultTicketCode = query.ticket || "CIV-2026-014";
  const [selectedTicketCode, setSelectedTicketCode] =
    useState<string>(defaultTicketCode);
  const [verification, setVerification] =
    useState<AuditChainVerification | null>(null);

  const [search, setSearch] = useState("");
  const [eventFilter, setEventFilter] = useState<string>("ALL");
  const [groupByTicket, setGroupByTicket] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [inspectedEvent, setInspectedEvent] = useState<AuditEvent | null>(null);

  useEffect(() => {
    if (query.ticket) {
      setSelectedTicketCode(query.ticket);
      const tkt = tickets.find(
        (t) => t.trackingCode.toUpperCase() === query.ticket.toUpperCase(),
      );
      if (tkt) {
        setVerification(verifyTicketAuditChain(getTicketAuditEvents(tkt.id)));
      }
    }
  }, [query.ticket, tickets]);

  const selectedTicket = useMemo(
    () =>
      tickets.find((t) => t.trackingCode === selectedTicketCode) || tickets[0],
    [tickets, selectedTicketCode],
  );

  const ticketTitleByCode = useMemo(() => {
    const map = new Map<string, string>();
    for (const t of tickets) {
      map.set(t.trackingCode, t.title);
    }
    return map;
  }, [tickets]);

  const handleVerifyIntegrity = () => {
    if (!selectedTicket) return;
    const evs = getTicketAuditEvents(selectedTicket.id);
    const result = verifyTicketAuditChain(evs);
    setVerification(result);
    if (result.valid) {
      pushToast({
        title: `Audit Chain ${selectedTicket.trackingCode} Valid`,
        description: `Seluruh ${result.totalBlocks} blok SHA-256 terverifikasi utuh.`,
        variant: "success",
      });
    } else {
      pushToast({
        title: `Integritas ${selectedTicket.trackingCode} Tidak Valid`,
        description: `Terdeteksi mismatch hash pada urutan #${result.brokenSequences.join(", #")}.`,
        variant: "error",
      });
    }
  };

  const handleCopyHash = (e: React.MouseEvent, ev: AuditEvent) => {
    e.stopPropagation();
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(ev.currentHash).catch(() => {});
    }
    setCopiedId(ev.id);
    pushToast({
      title: "Hash SHA-256 disalin",
      description: `${ev.ticketCode} #${ev.sequence} · ${ev.currentHash.slice(0, 20)}…`,
      variant: "info",
    });
    window.setTimeout(() => {
      setCopiedId((curr) => (curr === ev.id ? null : curr));
    }, 1800);
  };

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...auditEvents]
      .sort(
        (a, b) =>
          new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
      )
      .filter((ev) => {
        if (eventFilter !== "ALL" && ev.eventType !== eventFilter) return false;
        if (q) {
          const hit =
            ev.ticketCode.toLowerCase().includes(q) ||
            ev.actorLabel.toLowerCase().includes(q) ||
            ev.publicSummary.toLowerCase().includes(q) ||
            ev.currentHash.toLowerCase().includes(q);
          if (!hit) return false;
        }
        return true;
      });
  }, [auditEvents, eventFilter, search]);

  const visibleEvents = useMemo(
    () => filteredEvents.slice(0, 40),
    [filteredEvents],
  );

  const groupedEvents = useMemo(() => {
    if (!groupByTicket) return [];
    const groups = new Map<string, AuditEvent[]>();
    for (const ev of visibleEvents) {
      const list = groups.get(ev.ticketCode) || [];
      list.push(ev);
      groups.set(ev.ticketCode, list);
    }
    return Array.from(groups.entries()).map(([ticketCode, events]) => ({
      ticketCode,
      title: ticketTitleByCode.get(ticketCode) || "",
      events: [...events].sort((a, b) => a.sequence - b.sequence),
    }));
  }, [groupByTicket, visibleEvents, ticketTitleByCode]);

  const renderEventRow = (ev: AuditEvent) => {
    const tampered = ev.currentHash !== ev.expectedHash;
    const { date, time } = formatSplitDateTime(ev.timestamp);
    const isCopied = copiedId === ev.id;

    return (
      <tr
        key={ev.id}
        onClick={() => setInspectedEvent(ev)}
        className={`cursor-pointer transition-colors hover:bg-[#14213D]/5 ${
          tampered ? "bg-[#C0392B]/5" : "bg-white"
        }`}
      >
        {/* Tiket & Urutan */}
        <td className="py-4 pl-6 pr-3 whitespace-nowrap align-top">
          <div className="inline-flex items-center gap-2">
            <span className="font-mono text-xs font-bold text-[#14213D]">
              {ev.ticketCode}
            </span>
            <span className="inline-flex items-center rounded bg-[#E5E5E5] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#14213D]">
              #{ev.sequence}
            </span>
          </div>
        </td>

        {/* Tipe Event */}
        <td className="px-3 py-4 whitespace-nowrap align-top">
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold leading-none ${getEventPillClass(
              ev.eventType,
            )}`}
          >
            {ev.eventType}
          </span>
        </td>

        {/* Aktor & Ringkasan */}
        <td className="px-3 py-4 align-top min-w-[240px] max-w-[360px]">
          <p className="text-xs font-bold text-[#14213D]">{ev.actorLabel}</p>
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#14213D]/70">
            {ev.publicSummary}
          </p>
        </td>

        {/* Hash SHA-256 */}
        <td className="px-3 py-4 whitespace-nowrap align-top">
          <div className="inline-flex items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full bg-[#E5E5E5] px-2.5 py-1 font-mono text-[11px] ${
                tampered ? "font-bold text-[#C0392B]" : "text-[#14213D]"
              }`}
              title={ev.currentHash}
            >
              <span>{ev.currentHash.slice(0, 14)}…</span>
              <button
                type="button"
                onClick={(e) => handleCopyHash(e, ev)}
                aria-label={`Salin hash SHA-256 untuk ${ev.ticketCode} blok ${ev.sequence}`}
                title="Salin hash SHA-256"
                className="inline-flex h-4 w-4 items-center justify-center rounded text-[#14213D]/70 hover:text-[#14213D] cursor-pointer"
              >
                {isCopied ? (
                  <Check className="h-3 w-3 text-[#2E7D5B]" aria-hidden="true" />
                ) : (
                  <Copy className="h-3 w-3" aria-hidden="true" />
                )}
              </button>
            </span>
            {tampered && (
              <span className="rounded-full bg-[#C0392B] px-2 py-0.5 text-[10px] font-semibold text-white">
                Tampered
              </span>
            )}
          </div>
        </td>

        {/* Waktu (2 lines: date on top, time below) */}
        <td className="px-3 py-4 whitespace-nowrap align-top">
          <p className="text-xs font-semibold text-[#14213D] tabular-nums">
            {date}
          </p>
          <p className="mt-0.5 font-mono text-[11px] text-[#14213D]/70 tabular-nums">
            {time}
          </p>
        </td>

        {/* Inspeksi */}
        <td className="py-4 pl-3 pr-6 text-right whitespace-nowrap align-top">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setInspectedEvent(ev);
            }}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#E5E5E5] bg-white px-3 text-xs font-semibold text-[#14213D] transition-colors hover:bg-[#14213D]/5 cursor-pointer"
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            Detail
          </button>
        </td>
      </tr>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <p className="text-xs font-semibold text-[#14213D]/70">
          Integritas Kriptografis &amp; Jejak Audit
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold text-[#14213D]">
          Audit Logs SHA-256 ({auditEvents.length} Event)
        </h1>
        <p className="mt-1 text-xs text-[#14213D]/70">
          Setiap perubahan status, catatan, pengalihan, dan penyelesaian diikat
          dalam rantai hash SHA-256 yang dapat diverifikasi ulang secara
          independen.
        </p>
      </div>

      {/* Hash Chain Verification Panel */}
      <section className="rounded-2xl border border-[#E5E5E5] bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-[#14213D]">
              Verifikasi Hash Chain per Tiket
            </h2>
            <p className="text-xs text-[#14213D]/70">
              Pilih kode tiket untuk memverifikasi kesinambungan{" "}
              <code className="font-mono font-semibold text-[#14213D]">
                prevHash
              </code>{" "}
              &amp;{" "}
              <code className="font-mono font-semibold text-[#14213D]">
                currentHash
              </code>{" "}
              secara kriptografis.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Pilih tiket untuk diverifikasi"
              value={selectedTicketCode}
              onChange={(e) => {
                setSelectedTicketCode(e.target.value);
                setVerification(null);
              }}
              className="h-10 min-w-[240px] rounded-lg border border-[#E5E5E5] bg-white px-3 font-mono text-xs font-semibold text-[#14213D]"
            >
              {tickets.map((t) => (
                <option key={t.id} value={t.trackingCode}>
                  {t.trackingCode} — {t.title.slice(0, 32)}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleVerifyIntegrity}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#14213D] px-4 text-xs font-bold text-white hover:bg-[#000000] cursor-pointer"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              Verify Integrity
            </button>
          </div>
        </div>

        {/* Verification Result Banner & Sequence Blocks */}
        {verification && selectedTicket && (
          <div className="space-y-4 pt-1">
            <div
              className={`flex flex-wrap items-start justify-between gap-3 rounded-xl border p-4 ${
                verification.valid
                  ? "border-[#2E7D5B] bg-[#2E7D5B]/10 text-[#14213D]"
                  : "border-[#C0392B] bg-[#C0392B]/10 text-[#14213D]"
              }`}
            >
              <div className="flex items-start gap-2.5">
                {verification.valid ? (
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#2E7D5B]" />
                ) : (
                  <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#C0392B]" />
                )}
                <div>
                  <p
                    className={`font-display text-sm font-bold ${
                      verification.valid ? "text-[#2E7D5B]" : "text-[#C0392B]"
                    }`}
                  >
                    {verification.valid
                      ? `Chain Valid — ${selectedTicket.trackingCode} (${verification.totalBlocks} blok utuh)`
                      : `Chain Tidak Valid — Terdeteksi Tampering pada ${selectedTicket.trackingCode}`}
                  </p>
                  <p className="mt-0.5 text-xs text-[#14213D]">
                    {verification.valid
                      ? "Seluruh nilai hash SHA-256 sesuai dengan payload kanonis dan tautan prevHash."
                      : `Ketidakcocokan hash terdeteksi pada blok urutan #${verification.brokenSequences.join(", #")}. Klik blok bermasalah untuk inspeksi payload.`}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              {verification.blocks.map((blk) => {
                const ok = blk.hashOk && blk.prevHashOk;
                return (
                  <button
                    key={blk.event.id}
                    type="button"
                    onClick={() => setInspectedEvent(blk.event)}
                    className={`rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                      ok
                        ? "border-[#E5E5E5] bg-white hover:bg-[#14213D]/5"
                        : "border-[#C0392B] bg-[#C0392B]/5 hover:bg-[#C0392B]/10"
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono font-bold text-[#14213D]">
                        Blok #{blk.event.sequence}
                      </span>
                      <span
                        className={`font-semibold ${
                          ok ? "text-[#2E7D5B]" : "text-[#C0392B]"
                        }`}
                      >
                        {ok ? "Valid" : "Mismatch"}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs font-semibold text-[#14213D]">
                      {blk.event.eventType}
                    </p>
                    <p className="mt-0.5 line-clamp-1 text-[11px] text-[#14213D]/70">
                      {blk.event.actorLabel}
                    </p>
                    <p className="mt-2 truncate font-mono text-[10px] text-[#14213D]/70">
                      Hash: {blk.event.currentHash.slice(0, 18)}…
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Global Audit Log Table */}
      <div className="overflow-hidden rounded-2xl border border-[#E5E5E5] bg-white">
        {/* Toolbar: Search, Event Filter, Group-by-Ticket Toggle */}
        <div className="flex flex-col gap-3 border-b border-[#E5E5E5] p-4 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#14213D]/70" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kode tiket, aktor, ringkasan, atau hash SHA-256..."
              className="h-10 w-full rounded-lg border border-[#E5E5E5] bg-white pl-9 pr-3 text-xs text-[#14213D] placeholder:text-[#14213D]/50 focus:border-[#14213D] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label="Filter tipe event audit"
              value={eventFilter}
              onChange={(e) => setEventFilter(e.target.value)}
              className="h-10 rounded-lg border border-[#E5E5E5] bg-white px-3 text-xs font-semibold text-[#14213D]"
            >
              <option value="ALL">Semua Tipe Event</option>
              {EVENT_TYPES.map((et) => (
                <option key={et} value={et}>
                  {et}
                </option>
              ))}
            </select>

            <button
              type="button"
              role="switch"
              aria-checked={groupByTicket}
              onClick={() => setGroupByTicket((v) => !v)}
              className={`inline-flex h-10 items-center gap-2.5 rounded-lg border px-3.5 text-xs font-semibold transition-colors cursor-pointer ${
                groupByTicket
                  ? "border-[#14213D] bg-[#14213D]/10 text-[#14213D]"
                  : "border-[#E5E5E5] bg-white text-[#14213D] hover:bg-[#14213D]/5"
              }`}
            >
              <Layers className="h-3.5 w-3.5 text-[#14213D]" aria-hidden="true" />
              <span>Kelompokkan per tiket</span>
              <span
                aria-hidden="true"
                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                  groupByTicket ? "bg-[#14213D]" : "bg-[#E5E5E5]"
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
                    groupByTicket ? "translate-x-4.5" : "translate-x-1"
                  }`}
                />
              </span>
            </button>
          </div>
        </div>

        {/* Sticky-Header Table Container */}
        <div className="max-h-[640px] overflow-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="sticky top-0 z-10 bg-white">
              <tr className="border-b border-[#E5E5E5] text-xs font-semibold text-[#14213D]">
                <th className="bg-white py-3.5 pl-6 pr-3 shadow-[inset_0_-1px_0_#E5E5E5]">
                  Tiket &amp; Urutan
                </th>
                <th className="bg-white px-3 py-3.5 shadow-[inset_0_-1px_0_#E5E5E5]">
                  Tipe Event
                </th>
                <th className="bg-white px-3 py-3.5 shadow-[inset_0_-1px_0_#E5E5E5]">
                  Aktor &amp; Ringkasan
                </th>
                <th className="bg-white px-3 py-3.5 shadow-[inset_0_-1px_0_#E5E5E5]">
                  Hash SHA-256
                </th>
                <th className="bg-white px-3 py-3.5 shadow-[inset_0_-1px_0_#E5E5E5]">
                  Waktu
                </th>
                <th className="bg-white py-3.5 pl-3 pr-6 text-right shadow-[inset_0_-1px_0_#E5E5E5]">
                  Inspeksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E5E5]">
              {visibleEvents.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-6 py-10 text-center text-xs text-[#14213D]/70"
                  >
                    Tidak ada audit event yang sesuai dengan filter pencarian.
                  </td>
                </tr>
              ) : groupByTicket ? (
                groupedEvents.map((group) => (
                  <React.Fragment key={group.ticketCode}>
                    <tr className="bg-[#E5E5E5]/60">
                      <td colSpan={6} className="px-6 py-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-bold text-[#14213D]">
                              {group.ticketCode}
                            </span>
                            {group.title && (
                              <span className="text-xs font-medium text-[#14213D]/70">
                                — {group.title}
                              </span>
                            )}
                          </div>
                          <span className="rounded-full bg-white px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#14213D]">
                            {group.events.length} event
                          </span>
                        </div>
                      </td>
                    </tr>
                    {group.events.map((ev) => renderEventRow(ev))}
                  </React.Fragment>
                ))
              ) : (
                visibleEvents.map((ev) => renderEventRow(ev))
              )}
            </tbody>
          </table>
        </div>

        {filteredEvents.length > 40 && (
          <div className="border-t border-[#E5E5E5] px-6 py-3.5 text-xs text-[#14213D]/70">
            Menampilkan 40 event terbaru dari {filteredEvents.length} total
            event. Gunakan pencarian untuk menyaring tiket tertentu.
          </div>
        )}
      </div>

      {/* Inspect Audit Event Modal */}
      {inspectedEvent && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="inspect-audit-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#14213D]/60 p-4 backdrop-blur-xs"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#E5E5E5] bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-xs font-bold text-[#14213D]/70">
                  {inspectedEvent.ticketCode} • Blok #{inspectedEvent.sequence} •{" "}
                  {inspectedEvent.eventType}
                </p>
                <h2
                  id="inspect-audit-title"
                  className="mt-1 font-display text-lg font-bold text-[#14213D]"
                >
                  Inspeksi Detail Audit Event
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setInspectedEvent(null)}
                aria-label="Tutup modal inspeksi"
                className="p-1 text-[#14213D]/70 hover:text-[#14213D] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {inspectedEvent.currentHash !== inspectedEvent.expectedHash && (
              <div className="rounded-xl border border-[#C0392B] bg-[#C0392B]/10 p-3.5 text-xs text-[#C0392B]">
                <strong>Peringatan Integritas:</strong> Hash tersimpan (
                <code className="font-mono">currentHash</code>) tidak cocok
                dengan hasil komputasi ulang SHA-256 (
                <code className="font-mono">expectedHash</code>). Record ini
                diduga telah dimodifikasi di luar jalur resmi.
              </div>
            )}

            <div className="grid gap-3 text-xs sm:grid-cols-2">
              <div className="rounded-xl border border-[#E5E5E5] bg-[#E5E5E5]/30 p-3">
                <p className="text-[11px] text-[#14213D]/70">Aktor</p>
                <p className="mt-0.5 font-semibold text-[#14213D]">
                  {inspectedEvent.actorLabel}
                </p>
              </div>
              <div className="rounded-xl border border-[#E5E5E5] bg-[#E5E5E5]/30 p-3">
                <p className="text-[11px] text-[#14213D]/70">Timestamp</p>
                <p className="mt-0.5 font-mono font-semibold text-[#14213D]">
                  {formatDateTimeId(inspectedEvent.timestamp)}
                </p>
              </div>
            </div>

            <div className="space-y-2.5 font-mono text-xs">
              <div>
                <p className="font-sans text-[11px] font-semibold text-[#14213D]/70">
                  Previous Hash (prevHash)
                </p>
                <p className="mt-1 break-all rounded-lg border border-[#E5E5E5] bg-[#E5E5E5]/30 p-2.5 text-[#14213D]">
                  {inspectedEvent.prevHash}
                </p>
              </div>

              <div>
                <p className="font-sans text-[11px] font-semibold text-[#14213D]/70">
                  Stored Hash (currentHash)
                </p>
                <p
                  className={`mt-1 break-all rounded-lg border p-2.5 ${
                    inspectedEvent.currentHash !== inspectedEvent.expectedHash
                      ? "border-[#C0392B] bg-[#C0392B]/10 font-bold text-[#C0392B]"
                      : "border-[#2E7D5B] bg-[#2E7D5B]/10 text-[#2E7D5B]"
                  }`}
                >
                  {inspectedEvent.currentHash}
                </p>
              </div>

              <div>
                <p className="font-sans text-[11px] font-semibold text-[#14213D]/70">
                  Expected Hash (Komputasi Ulang SHA-256)
                </p>
                <p className="mt-1 break-all rounded-lg border border-[#E5E5E5] bg-[#E5E5E5]/30 p-2.5 text-[#14213D]">
                  {inspectedEvent.expectedHash}
                </p>
              </div>
            </div>

            <div>
              <p className="text-[11px] font-semibold text-[#14213D]/70">
                Canonical JSON Payload
              </p>
              <pre className="mt-1 overflow-x-auto rounded-xl bg-[#14213D] p-4 font-mono text-[11px] leading-relaxed text-white">
                {JSON.stringify(
                  JSON.parse(
                    canonicalAuditPayload(
                      inspectedEvent.payload,
                      inspectedEvent.prevHash,
                    ),
                  ),
                  null,
                  2,
                )}
              </pre>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setInspectedEvent(null)}
                className="h-9 rounded-lg bg-[#14213D] px-4 text-xs font-semibold text-white hover:bg-[#000000] cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
