import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { useCivitas } from "../../context/CivitasContext";
import {
  CATEGORIES,
  formatDateTimeId,
  getSlaMetrics,
  PRIORITY_LABELS,
  PRIORITY_WEIGHT,
  STATUS_LABELS,
} from "../../lib/sla";
import { SlaHealth, TicketPriority, TicketStatus } from "../../types/civitas";
import {
  PriorityText,
  SlaHealthText,
  TicketStatusText,
} from "../../components/StatusText";

const PAGE_SIZE = 8;

export function OfficerTicketsPage({
  query,
  onNavigate,
}: {
  query: Record<string, string>;
  onNavigate: (path: string) => void;
}) {
  const { tickets, activeOfficerAgencyId, getAgencyById, settings } =
    useCivitas();

  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState<string>(
    query.status || "ALL",
  );
  const [priorityFilter, setPriorityFilter] = useState<string>("ALL");
  const [slaFilter, setSlaFilter] = useState<string>(query.sla || "ALL");
  const [sortBy, setSortBy] = useState<"NEWEST" | "SLA" | "PRIORITY">("SLA");
  const [page, setPage] = useState(1);

  useEffect(() => {
    setStatusFilter(query.status || "ALL");
    setSlaFilter(query.sla || "ALL");
    setPage(1);
  }, [query.status, query.sla, activeOfficerAgencyId]);

  const agency = getAgencyById(activeOfficerAgencyId);

  const filtered = useMemo(() => {
    const list = tickets.filter((t) => {
      if (t.agencyId !== activeOfficerAgencyId) return false;
      if (catFilter !== "ALL" && t.category !== catFilter) return false;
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

    return [...list].sort((a, b) => {
      if (sortBy === "PRIORITY") {
        return (
          PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority] ||
          b.urgencyScore - a.urgencyScore
        );
      }
      if (sortBy === "SLA") {
        return (
          getSlaMetrics(b, settings.slaMethod).utilizationPct -
          getSlaMetrics(a, settings.slaMethod).utilizationPct
        );
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [
    tickets,
    activeOfficerAgencyId,
    catFilter,
    statusFilter,
    priorityFilter,
    slaFilter,
    search,
    sortBy,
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
          Manajemen Laporan — {agency?.name}
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold text-[#010038]">
          {query.status === "IN_PROGRESS"
            ? "Laporan Sedang Ditangani"
            : query.sla === "OVERDUE"
              ? "Laporan Terlambat (Overdue SLA)"
              : "Inbox Laporan Instansi"}
        </h1>
      </div>

      {/* Search & 4 Filters + Sort */}
      <div className="rounded-2xl border border-[#DCE3F1] bg-white p-5 space-y-3">
        <div className="flex flex-col gap-3 md:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4C5775]" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari kode tiket, judul, atau lokasi..."
              className="h-10 w-full rounded-lg border border-[#DCE3F1] bg-[#F6F8FC] pl-9 pr-3 text-xs text-[#010038] focus:border-[#537EC5] focus:bg-white focus:outline-none"
            />
          </div>
          <select
            aria-label="Urutkan tiket"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as "NEWEST" | "SLA" | "PRIORITY")}
            className="h-10 rounded-lg border border-[#DCE3F1] bg-[#F6F8FC] px-3 text-xs font-semibold text-[#010038]"
          >
            <option value="SLA">Urut: Utilisasi SLA Tertinggi</option>
            <option value="PRIORITY">Urut: Prioritas Tertinggi</option>
            <option value="NEWEST">Urut: Terbaru Masuk</option>
          </select>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <select
            aria-label="Filter kategori"
            value={catFilter}
            onChange={(e) => {
              setCatFilter(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-lg border border-[#DCE3F1] bg-[#F6F8FC] px-2.5 text-xs text-[#010038]"
          >
            <option value="ALL">Semua Kategori</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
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
            <option value="ALL">Semua Kondisi SLA</option>
            <option value="SAFE">Aman (0–74%)</option>
            <option value="WARNING">Mendekati (75–99%)</option>
            <option value="OVERDUE">Terlambat (&ge;100%)</option>
            <option value="COMPLETED_ONTIME">Selesai Tepat Waktu</option>
            <option value="COMPLETED_LATE">Selesai Terlambat</option>
          </select>
        </div>
      </div>

      {/* Table + Pagination (8/page) */}
      <div className="overflow-hidden rounded-2xl border border-[#DCE3F1] bg-white">
        {paginated.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="font-display text-sm font-bold text-[#010038]">
              Tidak ada tiket yang sesuai filter
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setCatFilter("ALL");
                setStatusFilter("ALL");
                setPriorityFilter("ALL");
                setSlaFilter("ALL");
              }}
              className="text-xs font-semibold text-[#293A80] hover:underline cursor-pointer"
            >
              Reset Filter
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#DCE3F1] bg-[#F6F8FC] text-xs font-semibold text-[#4C5775]">
                  <th className="px-5 py-3">Kode</th>
                  <th className="px-4 py-3">Judul &amp; Lokasi</th>
                  <th className="px-4 py-3">Prioritas</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">SLA</th>
                  <th className="px-5 py-3 text-right">Masuk</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF1F8]">
                {paginated.map((t) => {
                  const sla = getSlaMetrics(t, settings.slaMethod);
                  return (
                    <tr
                      key={t.id}
                      onClick={() => onNavigate(`/officer/tickets/${t.id}`)}
                      className="cursor-pointer hover:bg-[#F6F8FC]"
                    >
                      <td className="px-5 py-3.5 font-mono text-xs font-bold text-[#293A80] whitespace-nowrap">
                        {t.trackingCode}
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-[#010038] line-clamp-1">
                          {t.title}
                        </p>
                        <p className="text-xs text-[#4C5775]">
                          {t.location}, Kel. {t.kelurahan}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <PriorityText priority={t.priority} />
                      </td>
                      <td className="px-4 py-3.5">
                        <TicketStatusText status={t.status} />
                      </td>
                      <td className="px-4 py-3.5">
                        <SlaHealthText health={sla.health} label={`${sla.shortLabel} (${sla.utilizationPct}%)`} />
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono text-xs text-[#4C5775] whitespace-nowrap tabular-nums">
                        {formatDateTimeId(t.createdAt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-[#DCE3F1] px-5 py-3.5 text-xs text-[#4C5775]">
          <span className="tabular-nums">
            Menampilkan {paginated.length} dari {filtered.length} tiket (Hal.{" "}
            {safePage}/{totalPages})
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#DCE3F1] px-2.5 font-semibold text-[#010038] disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#DCE3F1] px-2.5 font-semibold text-[#010038] disabled:opacity-40 cursor-pointer"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
