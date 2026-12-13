import { useMemo, useState } from "react";
import { useCivitas } from "../../context/CivitasContext";
import { formatDateTimeId, formatSlaMinutesLabel, getSlaMetrics } from "../../lib/sla";
import { SlaHealth } from "../../types/civitas";
import { SlaHealthText, TicketStatusText } from "../../components/StatusText";

const SLA_CARDS: Array<{
  id: SlaHealth;
  title: string;
  desc: string;
  tone: string;
}> = [
  { id: "SAFE", title: "Aman (0–74%)", desc: "Berjalan normal", tone: "text-[#157A4B]" },
  { id: "WARNING", title: "Mendekati (75–99%)", desc: "Perlu percepatan", tone: "text-[#C56E08]" },
  { id: "OVERDUE", title: "Terlambat (≥100%)", desc: "Melewati batas SLA", tone: "text-[#B42318]" },
  { id: "COMPLETED_ONTIME", title: "Selesai Tepat Waktu", desc: "Memenuhi target", tone: "text-[#157A4B]" },
  { id: "COMPLETED_LATE", title: "Selesai Terlambat", desc: "Tuntas lewat tenggat", tone: "text-[#B42318]" },
];

export function AdminSlaPage({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  const { tickets, agencies, settings, getAgencyById } = useCivitas();
  const [selectedHealth, setSelectedHealth] = useState<SlaHealth | "ALL">("ALL");
  const [agencyFilter, setAgencyFilter] = useState("ALL");

  const enriched = useMemo(
    () =>
      tickets.map((t) => ({
        ticket: t,
        sla: getSlaMetrics(t, settings.slaMethod),
      })),
    [tickets, settings.slaMethod],
  );

  const counts = useMemo(() => {
    const map: Record<SlaHealth, number> = {
      SAFE: 0,
      WARNING: 0,
      OVERDUE: 0,
      COMPLETED_ONTIME: 0,
      COMPLETED_LATE: 0,
    };
    for (const item of enriched) {
      if (agencyFilter !== "ALL" && item.ticket.agencyId !== agencyFilter) continue;
      map[item.sla.health] += 1;
    }
    return map;
  }, [enriched, agencyFilter]);

  const rows = useMemo(() => {
    return enriched
      .filter((item) => {
        if (agencyFilter !== "ALL" && item.ticket.agencyId !== agencyFilter)
          return false;
        if (selectedHealth !== "ALL" && item.sla.health !== selectedHealth)
          return false;
        return true;
      })
      .sort((a, b) => b.sla.utilizationPct - a.sla.utilizationPct);
  }, [enriched, agencyFilter, selectedHealth]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#537EC5]">
            Pengawasan Tenggat Waktu
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-[#010038]">
            Monitoring SLA Lintas Instansi
          </h1>
        </div>

        <div className="flex items-center gap-2.5">
          <select
            aria-label="Filter instansi SLA"
            value={agencyFilter}
            onChange={(e) => setAgencyFilter(e.target.value)}
            className="h-10 rounded-lg border border-[#DCE3F1] bg-white px-3 text-xs font-semibold text-[#010038]"
          >
            <option value="ALL">Semua Instansi</option>
            {agencies.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
          {selectedHealth !== "ALL" && (
            <button
              type="button"
              onClick={() => setSelectedHealth("ALL")}
              className="h-10 rounded-lg border border-[#DCE3F1] bg-white px-3 text-xs font-semibold text-[#293A80] cursor-pointer"
            >
              Reset Filter SLA
            </button>
          )}
        </div>
      </div>

      {/* 5 Clickable SLA Summary Cards */}
      <section className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5">
        {SLA_CARDS.map((card) => {
          const active = selectedHealth === card.id;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() =>
                setSelectedHealth(active ? "ALL" : card.id)
              }
              className={`rounded-2xl border p-4 text-left transition-colors cursor-pointer ${
                active
                  ? "border-[#293A80] bg-[#293A80]/6"
                  : "border-[#DCE3F1] bg-white hover:border-[#537EC5]"
              }`}
            >
              <p className="text-xs font-semibold text-[#010038]">
                {card.title}
              </p>
              <p
                className={`mt-2 font-display text-3xl font-bold tabular-nums ${card.tone}`}
              >
                {counts[card.id]}
              </p>
              <p className="mt-1 text-[11px] text-[#4C5775]">{card.desc}</p>
            </button>
          );
        })}
      </section>

      {/* Utilization Table Sorted Highest % First */}
      <section className="overflow-hidden rounded-2xl border border-[#DCE3F1] bg-white">
        <div className="border-b border-[#DCE3F1] px-6 py-4 flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-[#010038]">
            Utilisasi SLA Tertinggi ({rows.length} Tiket)
          </h2>
          <span className="text-xs text-[#4C5775]">
            Metode:{" "}
            {settings.slaMethod === "CALENDAR_24_7"
              ? "Calendar 24/7"
              : "Business Hours"}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#DCE3F1] bg-[#F6F8FC] text-xs font-semibold text-[#4C5775]">
                <th className="px-5 py-3">Kode</th>
                <th className="px-4 py-3">Judul &amp; Instansi</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Target</th>
                <th className="px-4 py-3">Batas SLA</th>
                <th className="px-5 py-3">Utilisasi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF1F8]">
              {rows.map(({ ticket, sla }) => {
                const barTone =
                  sla.health === "OVERDUE" || sla.health === "COMPLETED_LATE"
                    ? "bg-[#B42318]"
                    : sla.health === "WARNING"
                      ? "bg-[#F39422]"
                      : "bg-[#157A4B]";
                return (
                  <tr
                    key={ticket.id}
                    onClick={() => onNavigate(`/officer/tickets/${ticket.id}`)}
                    className="cursor-pointer hover:bg-[#F6F8FC]"
                  >
                    <td className="px-5 py-3.5 font-mono text-xs font-bold text-[#293A80] whitespace-nowrap">
                      {ticket.trackingCode}
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-[#010038] line-clamp-1">
                        {ticket.title}
                      </p>
                      <p className="text-xs text-[#4C5775]">
                        {getAgencyById(ticket.agencyId)?.shortName}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <TicketStatusText status={ticket.status} />
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-[#010038] whitespace-nowrap">
                      {formatSlaMinutesLabel(ticket.slaMinutes)}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-[#4C5775] whitespace-nowrap tabular-nums">
                      {formatDateTimeId(ticket.slaDeadline)}
                    </td>
                    <td className="px-5 py-3.5 min-w-[190px]">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <SlaHealthText
                            health={sla.health}
                            label={sla.shortLabel}
                          />
                          <span className="font-mono text-xs font-bold text-[#010038] tabular-nums">
                            {sla.utilizationPct}%
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EDF1F8]">
                          <div
                            className={`h-full rounded-full ${barTone}`}
                            style={{
                              width: `${Math.min(100, sla.utilizationPct)}%`,
                            }}
                          />
                        </div>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
