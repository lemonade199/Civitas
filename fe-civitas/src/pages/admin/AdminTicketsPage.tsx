import { useMemo, useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  FileClock,
  Search,
  Wrench,
  XCircle,
} from "lucide-react";
import { useCivitas } from "../../context/CivitasContext";
import {
  formatDateTimeId,
  getSlaMetrics,
  PRIORITY_LABELS,
  STATUS_LABELS,
} from "../../lib/sla";
import { SlaHealth, TicketPriority, TicketStatus } from "../../types/civitas";

const PAGE_SIZE = 10;

type DensityMode = "NYAMAN" | "PADAT";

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

function getSlaPillMeta(health: SlaHealth): { label: string; classes: string } {
  switch (health) {
    case "SAFE":
      return { label: "Aman", classes: "bg-[#2E7D5B] text-white" };
    case "WARNING":
      return { label: "Mendekati", classes: "bg-[#FCA311] text-[#14213D]" };
    case "OVERDUE":
      return { label: "Terlambat", classes: "bg-[#C0392B] text-white" };
    case "COMPLETED_ONTIME":
      return { label: "Tepat Waktu", classes: "bg-[#2E7D5B] text-white" };
    case "COMPLETED_LATE":
      return { label: "Selesai Terlambat", classes: "bg-[#C0392B] text-white" };
  }
}

function StatusIcon({ status }: { status: TicketStatus }) {
  const cls = "h-3.5 w-3.5 shrink-0 text-[#14213D]";
  switch (status) {
    case "NEW":
      return <FileClock className={cls} aria-hidden="true" />;
    case "ACCEPTED":
      return <ClipboardCheck className={cls} aria-hidden="true" />;
    case "IN_PROGRESS":
      return <Wrench className={cls} aria-hidden="true" />;
    case "COMPLETED":
      return <Check className={cls} aria-hidden="true" />;
    case "REJECTED":
      return <XCircle className={cls} aria-hidden="true" />;
  }
}

function formatShortMasuk(isoString: string): string {
  const d = new Date(isoString);
  const now = new Date();
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  const timePart = `${hh}.${mm}`;

  const isSameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();

  if (isSameDay) {
    return `Hari ini, ${timePart}`;
  }

  const day = d.getDate();
  const month = new Intl.DateTimeFormat("id-ID", { month: "short" }).format(d);
  return `${day} ${month}, ${timePart}`;
}

function formatSlaSubline(detail: string): string {
  if (!detail) return "";
  return detail.charAt(0).toLowerCase() + detail.slice(1);
}

export function AdminTicketsPage({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  const { tickets, agencies, settings, getAgencyById } = useCivitas();
  const [search, setSearch] = useState("");
  const [agencyFilter, setAgencyFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [priorityFilter, setPriorityFilter] = useState("ALL");
  const [slaFilter, setSlaFilter] = useState("ALL");
  const [density, setDensity] = useState<DensityMode>("NYAMAN");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    return tickets.filter((t) => {
      if (agencyFilter !== "ALL" && t.agencyId !== agencyFilter) return false;
      if (statusFilter !== "ALL" && t.status !== statusFilter) return false;
      if (priorityFilter !== "ALL" && t.priority !== priorityFilter)
        return false;
      if (slaFilter !== "ALL") {
        const health = getSlaMetrics(t, settings.slaMethod).health;
        if (health !== (slaFilter as SlaHealth)) return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        const match =
          t.trackingCode.toLowerCase().includes(q) ||
          t.title.toLowerCase().includes(q) ||
          t.location.toLowerCase().includes(q) ||
          t.kelurahan.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [
    tickets,
    agencyFilter,
    statusFilter,
    priorityFilter,
    slaFilter,
    search,
    settings.slaMethod,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  );

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold text-[#537EC5]">
          Manajemen Lintas Instansi
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold text-[#010038]">
          Semua Laporan ({filtered.length})
        </h1>
      </div>

      {/* Search + 4 Filters */}
      <div className="rounded-2xl border border-[#DCE3F1] bg-white p-5 space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4C5775]" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari kode tiket, judul, jalan, atau kelurahan..."
            className="h-10 w-full rounded-lg border border-[#DCE3F1] bg-[#F6F8FC] pl-9 pr-3 text-xs text-[#010038] focus:border-[#537EC5] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <select
            aria-label="Filter instansi"
            value={agencyFilter}
            onChange={(e) => {
              setAgencyFilter(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-lg border border-[#DCE3F1] bg-[#F6F8FC] px-2.5 text-xs text-[#010038]"
          >
            <option value="ALL">Semua Instansi</option>
            {agencies.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-lg border border-[#DCE3F1] bg-[#F6F8FC] px-2.5 text-xs text-[#010038]"
          >
            <option value="ALL">Semua Status</option>
            {(Object.keys(STATUS_LABELS) as TicketStatus[]).map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter prioritas"
            value={priorityFilter}
            onChange={(e) => {
              setPriorityFilter(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-lg border border-[#DCE3F1] bg-[#F6F8FC] px-2.5 text-xs text-[#010038]"
          >
            <option value="ALL">Semua Prioritas</option>
            {(Object.keys(PRIORITY_LABELS) as TicketPriority[]).map((p) => (
              <option key={p} value={p}>
                {PRIORITY_LABELS[p]}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter SLA"
            value={slaFilter}
            onChange={(e) => {
              setSlaFilter(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-lg border border-[#DCE3F1] bg-[#F6F8FC] px-2.5 text-xs text-[#010038]"
          >
            <option value="ALL">Semua Status SLA</option>
            <option value="SAFE">Aman (0–74%)</option>
            <option value="WARNING">Mendekati (75–99%)</option>
            <option value="OVERDUE">Terlambat (&ge;100%)</option>
            <option value="COMPLETED_ONTIME">Selesai Tepat Waktu</option>
            <option value="COMPLETED_LATE">Selesai Terlambat</option>
          </select>
        </div>
      </div>

      {/* Density Toggle Bar above Table */}
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-[#14213D]/70 tabular-nums">
          Menampilkan {paginated.length} dari {filtered.length} laporan
        </p>

        <div
          role="group"
          aria-label="Kepadatan tampilan tabel"
          className="inline-flex items-center rounded-lg border border-[#E5E5E5] bg-white p-0.5"
        >
          <button
            type="button"
            onClick={() => setDensity("NYAMAN")}
            aria-pressed={density === "NYAMAN"}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              density === "NYAMAN"
                ? "bg-[#14213D] text-white"
                : "text-[#14213D]/70 hover:text-[#14213D]"
            }`}
          >
            Nyaman
          </button>
          <button
            type="button"
            onClick={() => setDensity("PADAT")}
            aria-pressed={density === "PADAT"}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              density === "PADAT"
                ? "bg-[#14213D] text-white"
                : "text-[#14213D]/70 hover:text-[#14213D]"
            }`}
          >
            Padat
          </button>
        </div>
      </div>

      {/* Table (md+) & Stacked Cards (<md) + 10/page Pagination */}
      <div className="overflow-hidden rounded-xl border border-[#E5E5E5] bg-white">
        {paginated.length === 0 ? (
          <div className="p-10 text-center text-xs text-[#14213D]/70">
            Tidak ada laporan yang sesuai dengan filter saat ini.
          </div>
        ) : (
          <>
            {/* Desktop / Tablet Table (md and up) */}
            <div className="hidden md:block max-h-[640px] overflow-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="sticky top-0 z-10 bg-white">
                  <tr className="border-b border-[#E5E5E5] text-xs font-semibold text-[#14213D]">
                    <th className="bg-white py-3.5 pl-6 pr-3 shadow-[inset_0_-1px_0_#E5E5E5]">
                      Laporan
                    </th>
                    <th className="bg-white px-3 py-3.5 shadow-[inset_0_-1px_0_#E5E5E5]">
                      Instansi
                    </th>
                    <th className="bg-white px-3 py-3.5 shadow-[inset_0_-1px_0_#E5E5E5]">
                      Prioritas
                    </th>
                    <th className="bg-white px-3 py-3.5 shadow-[inset_0_-1px_0_#E5E5E5]">
                      Status
                    </th>
                    <th className="bg-white px-3 py-3.5 shadow-[inset_0_-1px_0_#E5E5E5]">
                      SLA
                    </th>
                    <th className="bg-white py-3.5 pl-3 pr-6 text-right shadow-[inset_0_-1px_0_#E5E5E5]">
                      Masuk
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E5E5] bg-white">
                  {paginated.map((t) => {
                    const sla = getSlaMetrics(t, settings.slaMethod);
                    const slaPill = getSlaPillMeta(sla.health);
                    const cellPy = density === "PADAT" ? "py-2" : "py-4";
                    const agencyName =
                      getAgencyById(t.agencyId)?.shortName || t.agencyId;

                    return (
                      <tr
                        key={t.id}
                        onClick={() => onNavigate(`/officer/tickets/${t.id}`)}
                        className="cursor-pointer bg-white transition-colors hover:bg-[#14213D]/5"
                      >
                        {/* 1. Laporan */}
                        <td
                          className={`${cellPy} pl-6 pr-3 align-top min-w-[260px]`}
                        >
                          <p
                            title={`${t.trackingCode} — ${t.title}`}
                            className={`font-bold text-[#14213D] leading-snug ${
                              density === "PADAT"
                                ? "line-clamp-1 text-xs"
                                : "line-clamp-2 text-sm"
                            }`}
                          >
                            {t.title}
                          </p>
                          {density === "NYAMAN" && (
                            <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#14213D]/70">
                              <span className="font-mono font-semibold text-[#14213D]/80">
                                {t.trackingCode}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="truncate max-w-[240px]">
                                {t.location}
                              </span>
                              {t.transferCount > 0 && (
                                <span className="inline-flex items-center rounded bg-[#E5E5E5] px-1.5 py-0.5 text-[11px] font-semibold text-[#14213D]">
                                  Dialihkan {t.transferCount}x
                                </span>
                              )}
                            </div>
                          )}
                        </td>

                        {/* 2. Instansi (plain regular weight) */}
                        <td
                          className={`${cellPy} px-3 align-top text-xs font-normal text-[#14213D] whitespace-nowrap`}
                        >
                          {agencyName}
                        </td>

                        {/* 3. Prioritas (navy scale, small amber dot on Darurat) */}
                        <td
                          className={`${cellPy} px-3 align-top whitespace-nowrap`}
                        >
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold leading-none ${getPriorityChipClass(
                              t.priority,
                            )}`}
                          >
                            {t.priority === "EMERGENCY" && (
                              <span
                                aria-hidden="true"
                                className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#FCA311]"
                              />
                            )}
                            {PRIORITY_LABELS[t.priority]}
                          </span>
                        </td>

                        {/* 4. Status (neutral navy/10 chip + small icon) */}
                        <td
                          className={`${cellPy} px-3 align-top whitespace-nowrap`}
                        >
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#14213D]/10 px-2.5 py-1 text-xs font-semibold leading-none text-[#14213D]">
                            <StatusIcon status={t.status} />
                            {STATUS_LABELS[t.status]}
                          </span>
                        </td>

                        {/* 5. SLA (ONLY colored element in row; % in tooltip) */}
                        <td
                          className={`${cellPy} px-3 align-top whitespace-nowrap`}
                        >
                          <span
                            title={`Utilisasi SLA: ${sla.utilizationPct}% (${sla.detail})`}
                            className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold leading-none ${slaPill.classes}`}
                          >
                            {slaPill.label}
                          </span>
                          {density === "NYAMAN" && (
                            <p className="mt-1 text-[11px] text-[#14213D]/70 tabular-nums">
                              {formatSlaSubline(sla.detail)}
                            </p>
                          )}
                        </td>

                        {/* 6. Masuk (short muted format, full date in tooltip) */}
                        <td
                          className={`${cellPy} pl-3 pr-6 text-right align-top whitespace-nowrap`}
                        >
                          <span
                            title={formatDateTimeId(t.createdAt)}
                            className="text-xs text-[#14213D]/70 tabular-nums"
                          >
                            {formatShortMasuk(t.createdAt)}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Stacked Cards (below md width) */}
            <div className="divide-y divide-[#E5E5E5] md:hidden">
              {paginated.map((t) => {
                const sla = getSlaMetrics(t, settings.slaMethod);
                const slaPill = getSlaPillMeta(sla.health);
                const agencyName =
                  getAgencyById(t.agencyId)?.shortName || t.agencyId;

                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onNavigate(`/officer/tickets/${t.id}`)}
                    className={`block w-full bg-white px-4 text-left transition-colors hover:bg-[#14213D]/5 cursor-pointer ${
                      density === "PADAT" ? "py-3 space-y-2" : "py-4 space-y-3"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p className="line-clamp-2 text-sm font-bold leading-snug text-[#14213D]">
                        {t.title}
                      </p>
                      <span
                        title={`Utilisasi SLA: ${sla.utilizationPct}% (${sla.detail})`}
                        className={`shrink-0 inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold leading-none ${slaPill.classes}`}
                      >
                        {slaPill.label}
                      </span>
                    </div>

                    {density === "NYAMAN" && (
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#14213D]/70">
                        <span className="font-mono font-semibold text-[#14213D]/80">
                          {t.trackingCode}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{t.location}</span>
                        {t.transferCount > 0 && (
                          <span className="inline-flex items-center rounded bg-[#E5E5E5] px-1.5 py-0.5 text-[11px] font-semibold text-[#14213D]">
                            Dialihkan {t.transferCount}x
                          </span>
                        )}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold leading-none ${getPriorityChipClass(
                          t.priority,
                        )}`}
                      >
                        {t.priority === "EMERGENCY" && (
                          <span
                            aria-hidden="true"
                            className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#FCA311]"
                          />
                        )}
                        {PRIORITY_LABELS[t.priority]}
                      </span>

                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#14213D]/10 px-2.5 py-1 text-xs font-semibold leading-none text-[#14213D]">
                        <StatusIcon status={t.status} />
                        {STATUS_LABELS[t.status]}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs text-[#14213D]/70">
                      <span className="font-normal text-[#14213D]">
                        {agencyName}
                      </span>
                      <div className="text-right tabular-nums">
                        {density === "NYAMAN" && (
                          <span className="mr-2 text-[11px]">
                            {formatSlaSubline(sla.detail)}
                          </span>
                        )}
                        <span title={formatDateTimeId(t.createdAt)}>
                          {formatShortMasuk(t.createdAt)}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        )}

        <div className="flex items-center justify-between border-t border-[#E5E5E5] px-6 py-3.5 text-xs text-[#14213D]/70">
          <span className="tabular-nums">
            Halaman {safePage} dari {totalPages} · {filtered.length} tiket
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E5E5E5] bg-white px-2.5 font-semibold text-[#14213D] hover:bg-[#14213D]/5 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" /> Prev
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E5E5E5] bg-white px-2.5 font-semibold text-[#14213D] hover:bg-[#14213D]/5 disabled:opacity-40 cursor-pointer"
            >
              Next <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
