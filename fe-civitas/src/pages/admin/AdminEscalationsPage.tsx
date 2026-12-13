import { useMemo, useState } from "react";
import { ArrowRight } from "lucide-react";
import { useCivitas } from "../../context/CivitasContext";
import {
  formatDateTimeId,
  formatDurationMs,
  formatSlaMinutesLabel,
  getSlaMetrics,
  PRIORITY_LABELS,
  STATUS_LABELS,
} from "../../lib/sla";
import { TicketPriority } from "../../types/civitas";

const PRIORITY_FILTERS: Array<{ value: "ALL" | TicketPriority; label: string }> = [
  { value: "ALL", label: "Semua" },
  { value: "EMERGENCY", label: "Darurat" },
  { value: "HIGH", label: "Tinggi" },
  { value: "MEDIUM", label: "Sedang" },
  { value: "LOW", label: "Rendah" },
];

function getPriorityChipClass(priority: TicketPriority): string {
  switch (priority) {
    case "EMERGENCY":
      return "bg-[#14213D] text-white";
    case "HIGH":
      return "bg-[#14213D]/10 text-[#14213D] ring-1 ring-inset ring-[#14213D]/40";
    case "MEDIUM":
      return "bg-[#E5E5E5] text-[#14213D]";
    case "LOW":
      return "bg-white text-[#14213D]/70 ring-1 ring-inset ring-[#E5E5E5]";
  }
}

function SlaOverflowBar({ utilizationPct }: { utilizationPct: number }) {
  // 100% SLA sits at x=96 of 144 (66.7%), allowing visual overflow past 100% in red
  const trackWidth = 144;
  const slaMarkX = 96;
  const clampedPct = Math.max(0, Math.min(180, utilizationPct));
  const fillWidth =
    clampedPct <= 100
      ? Math.round((clampedPct / 100) * slaMarkX)
      : Math.min(
          trackWidth,
          slaMarkX + Math.round(((clampedPct - 100) / 80) * (trackWidth - slaMarkX)),
        );

  return (
    <svg
      viewBox="0 0 144 8"
      className="h-2 w-36 overflow-visible"
      role="img"
      aria-label={`Utilisasi waktu ${utilizationPct}% dari target SLA`}
    >
      <rect x="0" y="0" width="144" height="8" rx="4" fill="#E5E5E5" />
      <rect
        x="0"
        y="0"
        width={Math.min(fillWidth, slaMarkX)}
        height="8"
        rx="4"
        fill="#14213D"
        fillOpacity="0.35"
      />
      {fillWidth > slaMarkX && (
        <rect
          x={slaMarkX - 2}
          y="0"
          width={Math.max(4, fillWidth - slaMarkX + 2)}
          height="8"
          rx="4"
          fill="#C0392B"
        />
      )}
      <line
        x1={slaMarkX}
        y1="-1"
        x2={slaMarkX}
        y2="9"
        stroke="#FFFFFF"
        strokeWidth="2"
      />
    </svg>
  );
}

export function AdminEscalationsPage({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  const { tickets, agencies, settings, getAgencyById } = useCivitas();

  const [priorityFilter, setPriorityFilter] = useState<"ALL" | TicketPriority>(
    "ALL",
  );
  const [agencyFilter, setAgencyFilter] = useState<string>("ALL");

  // Base escalated list, default sorted longest overdue first
  const allEscalated = useMemo(() => {
    return tickets
      .map((ticket) => ({
        ticket,
        sla: getSlaMetrics(ticket, settings.slaMethod),
      }))
      .filter(
        ({ ticket, sla }) => ticket.isEscalated || sla.health === "OVERDUE",
      )
      .sort((a, b) => b.sla.overdueMs - a.sla.overdueMs);
  }, [tickets, settings.slaMethod]);

  // Summary card stats
  const summary = useMemo(() => {
    const total = allEscalated.length;
    const totalOverdueMs = allEscalated.reduce(
      (sum, item) => sum + item.sla.overdueMs,
      0,
    );
    const avgOverdueMs = total > 0 ? Math.round(totalOverdueMs / total) : 0;
    const longest = allEscalated[0] || null;

    const countsByAgency = new Map<string, number>();
    for (const { ticket } of allEscalated) {
      countsByAgency.set(
        ticket.agencyId,
        (countsByAgency.get(ticket.agencyId) || 0) + 1,
      );
    }

    let topAgencyId: string | null = null;
    let topAgencyCount = 0;
    for (const [agId, count] of countsByAgency.entries()) {
      if (count > topAgencyCount) {
        topAgencyId = agId;
        topAgencyCount = count;
      }
    }

    return {
      total,
      avgOverdueLabel: total > 0 ? formatDurationMs(avgOverdueMs) : "-",
      longest,
      topAgency: topAgencyId ? getAgencyById(topAgencyId) : null,
      topAgencyCount,
    };
  }, [allEscalated, getAgencyById]);

  // Filtered list preserving longest-overdue-first order
  const filteredEscalated = useMemo(() => {
    return allEscalated.filter(({ ticket }) => {
      if (priorityFilter !== "ALL" && ticket.priority !== priorityFilter) {
        return false;
      }
      if (agencyFilter !== "ALL" && ticket.agencyId !== agencyFilter) {
        return false;
      }
      return true;
    });
  }, [allEscalated, priorityFilter, agencyFilter]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <p className="text-xs font-semibold text-[#C0392B]">
          Eskalasi Otomatis SLA
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold text-[#14213D]">
          Daftar Tiket Eskalasi ({allEscalated.length})
        </h1>
        <p className="mt-1 text-sm text-[#14213D]/70">
          Tiket yang melewati batas waktu SLA dan memerlukan tindak lanjut
          segera dari pimpinan instansi.
        </p>
      </div>

      {/* 1. Summary Row: 4 Stat Cards */}
      <section
        aria-label="Ringkasan eskalasi"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <div className="rounded-xl border border-[#E5E5E5] bg-white p-4">
          <p className="text-xs font-medium text-[#14213D]/70">
            Total Eskalasi
          </p>
          <p className="mt-2 font-display text-2xl font-bold text-[#C0392B] tabular-nums">
            {summary.total}
          </p>
          <p className="mt-1 text-[11px] text-[#14213D]/70">
            Tiket aktif melewati SLA
          </p>
        </div>

        <div className="rounded-xl border border-[#E5E5E5] bg-white p-4">
          <p className="text-xs font-medium text-[#14213D]/70">
            Rata-rata Keterlambatan
          </p>
          <p className="mt-2 font-display text-2xl font-bold text-[#14213D] tabular-nums">
            {summary.avgOverdueLabel}
          </p>
          <p className="mt-1 text-[11px] text-[#14213D]/70">
            Dihitung dari batas SLA awal
          </p>
        </div>

        <div className="rounded-xl border border-[#E5E5E5] bg-white p-4">
          <p className="text-xs font-medium text-[#14213D]/70">
            Terlambat Terlama
          </p>
          <p className="mt-2 font-display text-2xl font-bold text-[#C0392B] tabular-nums">
            {summary.longest
              ? formatDurationMs(summary.longest.sla.overdueMs)
              : "-"}
          </p>
          <p className="mt-1 font-mono text-[11px] font-semibold text-[#14213D]">
            {summary.longest ? summary.longest.ticket.trackingCode : "Tidak ada"}
          </p>
        </div>

        <div className="rounded-xl border border-[#E5E5E5] bg-white p-4">
          <p className="text-xs font-medium text-[#14213D]/70">
            Instansi Terbanyak
          </p>
          <p className="mt-2 truncate font-display text-xl font-bold text-[#14213D]">
            {summary.topAgency ? summary.topAgency.shortName : "-"}
          </p>
          <p className="mt-1 text-[11px] text-[#14213D]/70 tabular-nums">
            {summary.topAgency
              ? `${summary.topAgencyCount} tiket eskalasi (${summary.topAgency.code})`
              : "Belum ada eskalasi"}
          </p>
        </div>
      </section>

      {/* 2. Filter Chips + Instansi Dropdown */}
      <div className="flex flex-col gap-3 rounded-xl border border-[#E5E5E5] bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="group"
          aria-label="Filter prioritas eskalasi"
          className="flex flex-wrap items-center gap-2"
        >
          {PRIORITY_FILTERS.map((pf) => {
            const active = priorityFilter === pf.value;
            const count =
              pf.value === "ALL"
                ? allEscalated.length
                : allEscalated.filter((x) => x.ticket.priority === pf.value)
                    .length;
            return (
              <button
                key={pf.value}
                type="button"
                onClick={() => setPriorityFilter(pf.value)}
                className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D] focus-visible:ring-offset-2 cursor-pointer ${
                  active
                    ? "bg-[#14213D] text-white"
                    : "border border-[#E5E5E5] bg-white text-[#14213D] hover:bg-[#14213D]/5"
                }`}
              >
                <span>{pf.label}</span>
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    active ? "text-white/80" : "text-[#14213D]/60"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2.5">
          <label
            htmlFor="escalation-agency-filter"
            className="text-xs font-semibold text-[#14213D]/70 whitespace-nowrap"
          >
            Instansi:
          </label>
          <select
            id="escalation-agency-filter"
            value={agencyFilter}
            onChange={(e) => setAgencyFilter(e.target.value)}
            className="h-9 min-w-[200px] rounded-lg border border-[#E5E5E5] bg-white px-3 text-xs font-semibold text-[#14213D] focus:border-[#14213D] focus:outline-none"
          >
            <option value="ALL">Semua Instansi</option>
            {agencies.map((ag) => (
              <option key={ag.id} value={ag.id}>
                {ag.name} ({ag.code})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 3-7. Escalations Table */}
      <div className="overflow-hidden rounded-xl border border-[#E5E5E5] bg-white">
        {filteredEscalated.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="font-display text-sm font-bold text-[#14213D]">
              Tidak ada tiket eskalasi yang sesuai filter.
            </p>
            {(priorityFilter !== "ALL" || agencyFilter !== "ALL") && (
              <button
                type="button"
                onClick={() => {
                  setPriorityFilter("ALL");
                  setAgencyFilter("ALL");
                }}
                className="text-xs font-semibold text-[#14213D] underline cursor-pointer"
              >
                Reset Filter
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#E5E5E5] bg-white text-xs font-semibold text-[#14213D]">
                  <th className="py-3.5 pl-6 pr-3">Kode</th>
                  <th className="px-3 py-3.5">Laporan &amp; Instansi</th>
                  <th className="px-3 py-3.5">Prioritas</th>
                  <th className="px-3 py-3.5">Status</th>
                  <th className="px-3 py-3.5">Keterlambatan</th>
                  <th className="px-3 py-3.5">Alasan Eskalasi</th>
                  <th className="py-3.5 pl-3 pr-6 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5E5]">
                {filteredEscalated.map(({ ticket: t, sla }) => {
                  const agency = getAgencyById(t.agencyId);
                  return (
                    <tr
                      key={t.id}
                      className="transition-colors hover:bg-[#14213D]/5"
                    >
                      {/* Kode with 4px red left border, no warning icon */}
                      <td className="border-l-4 border-l-[#C0392B] py-4 pl-5 pr-3 font-mono text-xs font-bold text-[#14213D] whitespace-nowrap align-top">
                        {t.trackingCode}
                      </td>

                      {/* Title bold, then agency and deadline each on its own line */}
                      <td className="px-3 py-4 align-top min-w-[230px]">
                        <p className="text-sm font-bold leading-snug text-[#14213D]">
                          {t.title}
                        </p>
                        <p className="mt-1 text-xs font-medium text-[#14213D]/70">
                          {agency?.name || t.agencyId}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-[#14213D]/70 tabular-nums">
                          Batas SLA: {formatDateTimeId(t.slaDeadline)}
                        </p>
                      </td>

                      {/* Prioritas (navy intensity chips only) */}
                      <td className="px-3 py-4 whitespace-nowrap align-top">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold leading-none ${getPriorityChipClass(
                            t.priority,
                          )}`}
                        >
                          {PRIORITY_LABELS[t.priority]}
                        </span>
                      </td>

                      {/* Status (neutral navy/10 chip) */}
                      <td className="px-3 py-4 whitespace-nowrap align-top">
                        <span className="inline-flex items-center rounded-full bg-[#14213D]/10 px-2.5 py-1 text-xs font-semibold leading-none text-[#14213D]">
                          {STATUS_LABELS[t.status]}
                        </span>
                      </td>

                      {/* Keterlambatan: red pill + SLA overflow bar */}
                      <td className="px-3 py-4 whitespace-nowrap align-top">
                        <div className="space-y-2">
                          <span className="inline-flex items-center rounded-full bg-[#C0392B] px-2.5 py-1 text-xs font-semibold leading-none text-white tabular-nums">
                            {sla.detail}
                          </span>
                          <div className="space-y-1">
                            <SlaOverflowBar
                              utilizationPct={sla.utilizationPct}
                            />
                            <p className="font-mono text-[11px] text-[#14213D]/70 tabular-nums">
                              SLA {formatSlaMinutesLabel(t.slaMinutes)} ·{" "}
                              {sla.utilizationPct}%
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Alasan Eskalasi: muted text, max 2 lines */}
                      <td className="px-3 py-4 align-top max-w-[260px]">
                        <p className="line-clamp-2 text-xs leading-relaxed text-[#14213D]/70">
                          {t.escalationReason ||
                            "Otomatis dieskalasi karena utilisasi SLA mencapai 100% atau lebih."}
                        </p>
                      </td>

                      {/* Detail button: navy */}
                      <td className="py-4 pl-3 pr-6 text-right whitespace-nowrap align-top">
                        <button
                          type="button"
                          onClick={() => onNavigate(`/officer/tickets/${t.id}`)}
                          className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-[#14213D] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#000000] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D] focus-visible:ring-offset-2 cursor-pointer"
                        >
                          Detail
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
