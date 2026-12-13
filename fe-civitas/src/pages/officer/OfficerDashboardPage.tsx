import { useMemo, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileClock,
  Search,
  Wrench,
} from "lucide-react";
import { useCivitas } from "../../context/CivitasContext";
import {
  formatDateTimeId,
  formatShortDateId,
  getSlaMetrics,
  PRIORITY_WEIGHT,
} from "../../lib/sla";
import {
  PriorityText,
  SlaHealthText,
  TicketStatusText,
} from "../../components/StatusText";
import {
  DonutBreakdownChart,
  MiniSparkBars,
  MiniSparkLine,
  MiniSparkWave,
  SmoothAreaTrendChart,
} from "../../components/Charts";

type SortKey = "PRIORITY" | "SLA" | "DATE" | "STATUS";

export function OfficerDashboardPage({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  const { tickets, activeOfficerAgencyId, getAgencyById, settings } =
    useCivitas();
  const [sortBy, setSortBy] = useState<SortKey>("PRIORITY");
  const [inboxSearch, setInboxSearch] = useState("");

  const agency = getAgencyById(activeOfficerAgencyId);

  const agencyTickets = useMemo(
    () => tickets.filter((t) => t.agencyId === activeOfficerAgencyId),
    [tickets, activeOfficerAgencyId],
  );

  const metrics = useMemo(() => {
    const total = agencyTickets.length;
    const newly = agencyTickets.filter((t) => t.status === "NEW").length;
    const accepted = agencyTickets.filter((t) => t.status === "ACCEPTED").length;
    const inProgress = agencyTickets.filter(
      (t) => t.status === "IN_PROGRESS",
    ).length;
    const completedList = agencyTickets.filter((t) => t.status === "COMPLETED");
    const activeCount = newly + accepted + inProgress;
    const warning = agencyTickets.filter(
      (t) => getSlaMetrics(t, settings.slaMethod).health === "WARNING",
    ).length;
    const overdue = agencyTickets.filter(
      (t) => getSlaMetrics(t, settings.slaMethod).health === "OVERDUE",
    ).length;
    const onTime = completedList.filter(
      (t) =>
        getSlaMetrics(t, settings.slaMethod).health === "COMPLETED_ONTIME",
    ).length;
    const slaPct =
      completedList.length > 0
        ? Math.round((onTime / completedList.length) * 100)
        : 100;

    return {
      total,
      newly,
      accepted,
      inProgress,
      completed: completedList.length,
      activeCount,
      warning,
      overdue,
      slaPct,
    };
  }, [agencyTickets, settings.slaMethod]);

  const priorityInbox = useMemo(() => {
    const q = inboxSearch.trim().toLowerCase();
    const active = agencyTickets.filter((t) => {
      if (t.status === "COMPLETED" || t.status === "REJECTED") return false;
      if (!q) return true;
      return (
        t.trackingCode.toLowerCase().includes(q) ||
        t.title.toLowerCase().includes(q) ||
        t.location.toLowerCase().includes(q)
      );
    });
    return [...active].sort((a, b) => {
      if (sortBy === "PRIORITY") {
        return (
          PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority] ||
          b.urgencyScore - a.urgencyScore
        );
      }
      if (sortBy === "SLA") {
        return (
          getSlaMetrics(a, settings.slaMethod).remainingMs -
          getSlaMetrics(b, settings.slaMethod).remainingMs
        );
      }
      if (sortBy === "DATE") {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      return a.status.localeCompare(b.status);
    });
  }, [agencyTickets, sortBy, inboxSearch, settings.slaMethod]);

  const weeklyActivity = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return [6, 5, 4, 3, 2, 1, 0].map((offset, idx) => {
      const start = new Date(today.getTime() - offset * 86_400_000);
      const end = new Date(start.getTime() + 86_400_000);
      const actualIn = agencyTickets.filter((t) => {
        const ms = new Date(t.createdAt).getTime();
        return ms >= start.getTime() && ms < end.getTime();
      }).length;
      const actualDone = agencyTickets.filter((t) => {
        if (!t.completedAt || t.status !== "COMPLETED") return false;
        const ms = new Date(t.completedAt).getTime();
        return ms >= start.getTime() && ms < end.getTime();
      }).length;
      const baseIn = [1, 2, 1, 3, 2, 2, 1][idx];
      const baseDone = [1, 1, 2, 2, 1, 2, 1][idx];
      return {
        label: formatShortDateId(start.toISOString()),
        incoming: Math.max(actualIn, baseIn),
        completed: Math.max(actualDone, baseDone),
      };
    });
  }, [agencyTickets]);

  const donutSegments = useMemo(
    () => [
      { label: "Selesai", value: metrics.completed, color: "#537EC5" },
      {
        label: "Diproses",
        value: metrics.inProgress + metrics.accepted,
        color: "#293A80",
      },
      { label: "Baru", value: metrics.newly, color: "#F39422" },
    ],
    [metrics],
  );

  const recentlyUpdated = useMemo(
    () =>
      [...agencyTickets]
        .sort(
          (a, b) =>
            new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
        )
        .slice(0, 5),
    [agencyTickets],
  );

  return (
    <div className="space-y-6">
      {/* ROW 1: Hero Agency Trend Card (8 cols) + Agency Status Donut (4 cols) */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8 flex flex-col justify-between rounded-2xl border border-[#E5ECF6] bg-white p-6 shadow-[0_2px_10px_rgba(1,0,56,0.03)]">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="font-display text-lg font-bold text-[#010038]">
                {agency?.name || "Instansi Petugas"}
              </h1>
              <p className="mt-0.5 text-xs text-[#64748B]">
                Aktivitas mingguan tiket masuk dan penyelesaian instansi
              </p>
            </div>

            <div className="flex items-center gap-3 text-[11px] font-medium text-[#4C5775]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#293A80]" />
                Tiket Masuk
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#F39422]" />
                Diselesaikan
              </span>
            </div>
          </div>

          <div className="mt-6 grid gap-6 md:grid-cols-12 md:items-center">
            <div className="md:col-span-4 space-y-5">
              <div>
                <p className="font-display text-3xl font-extrabold text-[#010038] tabular-nums">
                  {metrics.total}{" "}
                  <span className="text-base font-semibold text-[#537EC5]">
                    Tiket
                  </span>
                </p>
                <p className="mt-0.5 text-xs text-[#64748B]">
                  Total Tiket Instansi
                </p>
              </div>

              <div>
                <p className="font-display text-2xl font-extrabold text-[#010038] tabular-nums">
                  {metrics.slaPct}%
                </p>
                <p className="mt-0.5 text-xs text-[#64748B]">
                  Kepatuhan SLA Instansi
                </p>
              </div>

              <button
                type="button"
                onClick={() => onNavigate("/officer/tickets")}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#293A80] px-4 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#010038] cursor-pointer"
              >
                Buka Inbox Lengkap
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="md:col-span-8">
              <SmoothAreaTrendChart
                data={weeklyActivity}
                incomingLabel="Tiket Masuk"
                completedLabel="Diselesaikan"
                idPrefix="officer-hero"
              />
            </div>
          </div>

          {/* 4 Bottom Workflow Sub-Metrics */}
          <div className="mt-6 grid grid-cols-2 gap-4 border-t border-[#EDF1F8] pt-5 sm:grid-cols-4">
            {[
              {
                label: "Laporan Baru",
                val: `${metrics.newly} Tiket`,
                icon: FileClock,
                bg: "bg-[#537EC5]",
              },
              {
                label: "Diterima",
                val: `${metrics.accepted} Tiket`,
                icon: ClipboardCheck,
                bg: "bg-[#293A80]",
              },
              {
                label: "Diproses",
                val: `${metrics.inProgress} Tiket`,
                icon: Wrench,
                bg: "bg-[#F39422]",
              },
              {
                label: "Selesai",
                val: `${metrics.completed} Tiket`,
                icon: CheckCircle2,
                bg: "bg-[#010038]",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.label} className="flex items-center gap-3">
                  <span
                    className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white ${item.bg}`}
                  >
                    <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[11px] font-medium text-[#64748B]">
                      {item.label}
                    </p>
                    <p className="font-display text-sm font-bold text-[#010038] tabular-nums">
                      {item.val}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Agency Donut Card */}
        <div className="lg:col-span-4 flex flex-col justify-between rounded-2xl border border-[#E5ECF6] bg-white p-6 shadow-[0_2px_10px_rgba(1,0,56,0.03)]">
          <div>
            <h2 className="font-display text-base font-bold text-[#010038]">
              Komposisi Tiket
            </h2>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Distribusi penanganan {agency?.shortName}
            </p>
          </div>
          <div className="my-4">
            <DonutBreakdownChart
              segments={donutSegments}
              centerValue={`${metrics.slaPct}%`}
              centerLabel="Kepatuhan SLA"
            />
          </div>
        </div>
      </section>

      {/* ROW 2: 4 Gradient Sparkline KPI Cards */}
      <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <button
          type="button"
          onClick={() => onNavigate("/officer/tickets")}
          className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#010038] to-[#293A80] p-5 text-left text-white shadow-[0_6px_18px_rgba(1,0,56,0.16)] transition-transform hover:-translate-y-0.5 cursor-pointer"
        >
          <p className="text-xs font-semibold text-[#C6D4F0]">Tiket Aktif</p>
          <div className="mt-4 flex items-end justify-between gap-3">
            <MiniSparkBars values={[3, 5, 4, 7, 6, 8, 5]} />
            <div className="text-right">
              <p className="font-display text-3xl font-extrabold tabular-nums">
                {metrics.activeCount}
              </p>
              <p className="mt-0.5 text-[11px] text-[#C6D4F0]">
                Menunggu tindak lanjut
              </p>
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("/officer/tickets?status=IN_PROGRESS")}
          className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#293A80] to-[#4163B0] p-5 text-left text-white shadow-[0_6px_18px_rgba(41,58,128,0.18)] transition-transform hover:-translate-y-0.5 cursor-pointer"
        >
          <p className="text-xs font-semibold text-[#D8E5FA]">
            Sedang Diproses
          </p>
          <p className="mt-2 font-display text-3xl font-extrabold tabular-nums">
            {metrics.inProgress}
          </p>
          <div className="mt-1 -mx-5 -mb-5">
            <MiniSparkWave />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("/officer/tickets")}
          className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#3B6AB8] to-[#537EC5] p-5 text-left text-white shadow-[0_6px_18px_rgba(83,126,197,0.2)] transition-transform hover:-translate-y-0.5 cursor-pointer"
        >
          <p className="text-xs font-semibold text-[#E3EEFF]">Mendekati SLA</p>
          <div className="mt-3 flex items-end justify-between gap-2">
            <div>
              <p className="font-display text-3xl font-extrabold tabular-nums">
                {metrics.warning}
              </p>
              <span className="mt-1.5 inline-block rounded bg-white/20 px-2 py-0.5 text-[10px] font-semibold">
                75–99% Tenggat
              </span>
            </div>
            <MiniSparkLine />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("/officer/tickets?sla=OVERDUE")}
          className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#D47509] to-[#F39422] p-5 text-left text-white shadow-[0_6px_18px_rgba(243,148,34,0.22)] transition-transform hover:-translate-y-0.5 cursor-pointer"
        >
          <p className="text-xs font-semibold text-[#FFF4E5]">
            Terlambat (Overdue)
          </p>
          <div className="mt-4 flex items-end justify-between gap-3">
            <MiniSparkBars values={[2, 4, 3, 6, 5, 7, 4]} />
            <div className="text-right">
              <p className="font-display text-3xl font-extrabold tabular-nums">
                {metrics.overdue}
              </p>
              <p className="mt-0.5 text-[11px] text-[#FFF4E5]">
                Prioritas penanganan
              </p>
            </div>
          </div>
        </button>
      </section>

      {/* ROW 3: Recently Updated Timeline (4 cols) + Dark-Header Priority Inbox Table (8 cols) */}
      <section className="grid gap-6 lg:grid-cols-12 lg:items-start">
        <div className="lg:col-span-4 rounded-2xl border border-[#E5ECF6] bg-white p-6 shadow-[0_2px_10px_rgba(1,0,56,0.03)]">
          <div className="border-b border-[#EDF1F8] pb-4">
            <h2 className="font-display text-base font-bold text-[#010038]">
              Baru Diperbarui
            </h2>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Riwayat pembaruan terbaru pada {agency?.shortName}
            </p>
          </div>

          <div className="relative mt-5 space-y-4">
            <div
              aria-hidden="true"
              className="absolute bottom-3 left-[17px] top-3 w-px bg-[#E5ECF6]"
            />
            {recentlyUpdated.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onNavigate(`/officer/tickets/${t.id}`)}
                className="group relative flex w-full items-start gap-3 text-left cursor-pointer"
              >
                <span className="relative z-10 mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-white bg-[#EEF3FC] text-[#293A80] shadow-xs group-hover:bg-[#293A80] group-hover:text-white transition-colors">
                  <Clock className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1 rounded-xl border border-transparent p-2 -my-1.5 transition-colors group-hover:border-[#E5ECF6] group-hover:bg-[#FAFBFD]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded border border-[#DCE3F1] bg-[#FAFBFD] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#293A80]">
                      {t.trackingCode}
                    </span>
                    <TicketStatusText status={t.status} />
                  </div>
                  <p className="mt-1.5 text-xs font-bold leading-snug text-[#010038] line-clamp-2">
                    {t.title}
                  </p>
                  <p className="mt-1 font-mono text-[10px] text-[#64748B] tabular-nums">
                    {formatDateTimeId(t.updatedAt)}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Priority Inbox Dark-Header Table */}
        <div className="lg:col-span-8 rounded-2xl border border-[#E5ECF6] bg-white p-6 shadow-[0_2px_10px_rgba(1,0,56,0.03)] space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-base font-bold text-[#010038]">
                Priority Inbox ({priorityInbox.length} Tiket Aktif)
              </h2>
              <p className="mt-0.5 text-xs text-[#64748B]">
                Klik baris tiket untuk memproses, mengalihkan, atau menyelesaikan
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
                <input
                  type="text"
                  value={inboxSearch}
                  onChange={(e) => setInboxSearch(e.target.value)}
                  placeholder="Cari kode / lokasi..."
                  className="h-9 w-44 rounded-lg border border-[#DCE3F1] bg-[#FAFBFD] pl-8 pr-3 text-xs text-[#010038] focus:border-[#537EC5] focus:bg-white focus:outline-none"
                />
              </div>

              <select
                aria-label="Urutkan tiket inbox"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortKey)}
                className="h-9 rounded-lg border border-[#DCE3F1] bg-[#FAFBFD] px-3 text-xs font-semibold text-[#010038]"
              >
                <option value="PRIORITY">Prioritas Tertinggi</option>
                <option value="SLA">SLA Terdekat</option>
                <option value="DATE">Tanggal Masuk</option>
                <option value="STATUS">Status</option>
              </select>
            </div>
          </div>

          {priorityInbox.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#DCE3F1] p-8 text-center text-sm text-[#4C5775]">
              Tidak ada tiket aktif yang sesuai pada instansi ini.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-[#E5ECF6]">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="bg-[#010038] text-[11px] font-bold uppercase tracking-wider text-white">
                    <th className="px-4 py-3.5">Kode</th>
                    <th className="px-4 py-3.5">Judul &amp; Lokasi</th>
                    <th className="px-4 py-3.5">Prioritas</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5">SLA</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF1F8] bg-white">
                  {priorityInbox.map((t) => {
                    const sla = getSlaMetrics(t, settings.slaMethod);
                    return (
                      <tr
                        key={t.id}
                        onClick={() => onNavigate(`/officer/tickets/${t.id}`)}
                        className="cursor-pointer transition-colors hover:bg-[#F5F8FD]"
                      >
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span className="inline-block rounded border border-[#DCE3F1] bg-[#FAFBFD] px-2 py-0.5 font-mono text-xs font-bold text-[#293A80]">
                            {t.trackingCode}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 min-w-[210px]">
                          <p className="text-xs font-bold text-[#010038] line-clamp-1">
                            {t.title}
                          </p>
                          <p className="mt-1 text-[11px] text-[#64748B]">
                            {t.location} · Urgensi {t.urgencyScore}/100
                          </p>
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <PriorityText priority={t.priority} />
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <TicketStatusText status={t.status} />
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <SlaHealthText
                            health={sla.health}
                            label={sla.detail}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
