import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  Search,
  ShieldAlert,
  Users,
} from "lucide-react";
import { useCivitas } from "../../context/CivitasContext";
import {
  formatDateTimeId,
  formatShortDateId,
  getSlaMetrics,
} from "../../lib/sla";
import {
  DonutBreakdownChart,
  MiniSparkBars,
  MiniSparkLine,
  MiniSparkWave,
  SmoothAreaTrendChart,
} from "../../components/Charts";
import {
  PriorityText,
  SlaHealthText,
  TicketStatusText,
} from "../../components/StatusText";

type TrendRange = "HARIAN" | "MINGGUAN" | "BULANAN";

const TABLE_PAGE_SIZE = 5;

export function AdminDashboardPage({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  const { tickets, agencies, users, settings, getAgencyById } = useCivitas();
  const [range, setRange] = useState<TrendRange>("MINGGUAN");
  const [tableSearch, setTableSearch] = useState("");
  const [tablePage, setTablePage] = useState(1);

  const stats = useMemo(() => {
    const activeCount = tickets.filter(
      (t) =>
        t.status === "NEW" ||
        t.status === "ACCEPTED" ||
        t.status === "IN_PROGRESS",
    ).length;
    const completedList = tickets.filter((t) => t.status === "COMPLETED");
    const onTimeCount = completedList.filter(
      (t) =>
        getSlaMetrics(t, settings.slaMethod).health === "COMPLETED_ONTIME",
    ).length;
    const slaCompliancePct =
      completedList.length > 0
        ? Math.round((onTimeCount / completedList.length) * 100)
        : 100;
    const overdueCount = tickets.filter(
      (t) => getSlaMetrics(t, settings.slaMethod).health === "OVERDUE",
    ).length;
    const escalatedCount = tickets.filter((t) => t.isEscalated).length;
    const officersCount = users.filter((u) => u.role === "OFFICER").length;
    const newCount = tickets.filter((t) => t.status === "NEW").length;
    const workingCount = tickets.filter(
      (t) => t.status === "ACCEPTED" || t.status === "IN_PROGRESS",
    ).length;

    return {
      totalTickets: tickets.length,
      totalAgencies: agencies.filter((a) => a.isActive).length,
      totalOfficers: officersCount,
      activeCount,
      completedCount: completedList.length,
      slaCompliancePct,
      overdueCount,
      escalatedCount,
      newCount,
      workingCount,
    };
  }, [tickets, agencies, users, settings.slaMethod]);

  const trendSeries = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (range === "HARIAN") {
      return [6, 5, 4, 3, 2, 1, 0].map((offset) => {
        const start = new Date(today.getTime() - offset * 86_400_000);
        const end = new Date(start.getTime() + 86_400_000);
        return {
          label: formatShortDateId(start.toISOString()),
          incoming: tickets.filter((t) => {
            const ms = new Date(t.createdAt).getTime();
            return ms >= start.getTime() && ms < end.getTime();
          }).length,
          completed: tickets.filter((t) => {
            if (!t.completedAt || t.status !== "COMPLETED") return false;
            const ms = new Date(t.completedAt).getTime();
            return ms >= start.getTime() && ms < end.getTime();
          }).length,
        };
      });
    }

    if (range === "BULANAN") {
      const labels = ["Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
      const baseIncoming = [18, 24, 21, 29, 26, stats.totalTickets];
      const baseCompleted = [14, 19, 17, 23, 22, stats.completedCount];
      return labels.map((label, idx) => ({
        label,
        incoming: baseIncoming[idx],
        completed: baseCompleted[idx],
      }));
    }

    // MINGGUAN (default: smooth 7-point window using actual + realistic baseline)
    return [6, 5, 4, 3, 2, 1, 0].map((offset, idx) => {
      const start = new Date(today.getTime() - offset * 86_400_000);
      const end = new Date(start.getTime() + 86_400_000);
      const actualIn = tickets.filter((t) => {
        const ms = new Date(t.createdAt).getTime();
        return ms >= start.getTime() && ms < end.getTime();
      }).length;
      const actualDone = tickets.filter((t) => {
        if (!t.completedAt || t.status !== "COMPLETED") return false;
        const ms = new Date(t.completedAt).getTime();
        return ms >= start.getTime() && ms < end.getTime();
      }).length;
      const floorIn = [3, 5, 4, 7, 5, 6, 4][idx];
      const floorDone = [2, 3, 4, 5, 4, 5, 3][idx];
      return {
        label: formatShortDateId(start.toISOString()),
        incoming: Math.max(actualIn, floorIn),
        completed: Math.max(actualDone, floorDone),
      };
    });
  }, [tickets, range, stats.totalTickets, stats.completedCount]);

  const donutSegments = useMemo(() => {
    const completed = stats.completedCount;
    const inProgress = stats.workingCount;
    const waiting = Math.max(0, stats.totalTickets - completed - inProgress);
    return [
      { label: "Diproses", value: inProgress, color: "#293A80" },
      { label: "Selesai", value: completed, color: "#537EC5" },
      { label: "Baru / Lain", value: waiting, color: "#F39422" },
    ];
  }, [stats]);

  const escalatedTickets = useMemo(
    () => tickets.filter((t) => t.isEscalated),
    [tickets],
  );

  const filteredLatest = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    return [...tickets]
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      )
      .filter((t) => {
        if (!q) return true;
        const ag = getAgencyById(t.agencyId);
        return (
          t.trackingCode.toLowerCase().includes(q) ||
          t.title.toLowerCase().includes(q) ||
          (ag?.shortName.toLowerCase().includes(q) ?? false)
        );
      });
  }, [tickets, tableSearch, getAgencyById]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredLatest.length / TABLE_PAGE_SIZE),
  );
  const safePage = Math.min(tablePage, totalPages);
  const pageTickets = filteredLatest.slice(
    (safePage - 1) * TABLE_PAGE_SIZE,
    safePage * TABLE_PAGE_SIZE,
  );

  return (
    <div className="space-y-6">
      {/* ROW 1: Hero Analytics Card (8 cols) + Donut Breakdown Card (4 cols) */}
      <section className="grid gap-6 lg:grid-cols-12">
        {/* Main Hero Card */}
        <div className="lg:col-span-8 flex flex-col justify-between rounded-2xl border border-[#E5ECF6] bg-white p-6 shadow-[0_2px_10px_rgba(1,0,56,0.03)]">
          {/* Card Header + Range Tabs */}
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="font-display text-lg font-bold text-[#010038]">
                Ringkasan Operasional CIVITAS
              </h1>
              <p className="mt-0.5 text-xs text-[#64748B]">
                Tren volume laporan masuk vs penyelesaian lintas instansi
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-5">
              <div className="flex items-center gap-4 border-b border-[#EDF1F8]">
                {(["HARIAN", "MINGGUAN", "BULANAN"] as TrendRange[]).map(
                  (tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setRange(tab)}
                      className={`pb-2 text-[11px] font-bold tracking-wide transition-colors cursor-pointer ${
                        range === tab
                          ? "border-b-2 border-[#293A80] text-[#010038]"
                          : "text-[#7A86A3] hover:text-[#293A80]"
                      }`}
                    >
                      {tab}
                    </button>
                  ),
                )}
              </div>

              <div className="hidden sm:flex items-center gap-3 text-[11px] font-medium text-[#4C5775]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#293A80]" />
                  Masuk
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#F39422]" />
                  Selesai
                </span>
              </div>
            </div>
          </div>

          {/* Card Body: Left Hero Numbers + Right Smooth Spline Area Chart */}
          <div className="mt-6 grid gap-6 md:grid-cols-12 md:items-center">
            <div className="md:col-span-4 space-y-5">
              <div>
                <p className="font-display text-3xl font-extrabold tracking-tight text-[#010038] tabular-nums">
                  {stats.totalTickets}{" "}
                  <span className="text-base font-semibold text-[#537EC5]">
                    Tiket
                  </span>
                </p>
                <p className="mt-0.5 text-xs text-[#64748B]">
                  Total Laporan Terdaftar
                </p>
              </div>

              <div>
                <p className="font-display text-2xl font-extrabold text-[#010038] tabular-nums">
                  {stats.slaCompliancePct}%
                </p>
                <p className="mt-0.5 text-xs text-[#64748B]">
                  Kepatuhan SLA Tepat Waktu
                </p>
              </div>

              <button
                type="button"
                onClick={() => onNavigate("/admin/sla")}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#293A80] px-4 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#010038] cursor-pointer"
              >
                Monitoring SLA
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="md:col-span-8">
              <SmoothAreaTrendChart
                data={trendSeries}
                incomingLabel="Laporan Masuk"
                completedLabel="Selesai"
                idPrefix="admin-hero"
              />
            </div>
          </div>

          {/* Bottom 4 Sub-Metrics Strip (Reference Style) */}
          <div className="mt-6 grid grid-cols-2 gap-4 border-t border-[#EDF1F8] pt-5 sm:grid-cols-4">
            {[
              {
                label: "Instansi Aktif",
                val: `${stats.totalAgencies} Dinas`,
                icon: Building2,
                bg: "bg-[#010038]",
              },
              {
                label: "Petugas Aktif",
                val: `${stats.totalOfficers} Staf`,
                icon: Users,
                bg: "bg-[#293A80]",
              },
              {
                label: "Laporan Aktif",
                val: `${stats.activeCount} Tiket`,
                icon: FileText,
                bg: "bg-[#537EC5]",
              },
              {
                label: "Perlu Eskalasi",
                val: `${stats.escalatedCount} Kasus`,
                icon: AlertTriangle,
                bg: "bg-[#F39422]",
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

        {/* Right Donut Card */}
        <div className="lg:col-span-4 flex flex-col justify-between rounded-2xl border border-[#E5ECF6] bg-white p-6 shadow-[0_2px_10px_rgba(1,0,56,0.03)]">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-bold text-[#010038]">
                Distribusi Status
              </h2>
              <p className="mt-0.5 text-xs text-[#64748B]">
                Proporsi progres seluruh pengaduan
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-md border border-[#DCE3F1] bg-[#FAFBFD] px-2 py-1 text-[11px] font-semibold text-[#293A80]">
              {stats.overdueCount > 0 ? (
                <>
                  <AlertTriangle className="h-3 w-3 text-[#F39422]" />
                  {stats.overdueCount} Overdue
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-3 w-3 text-[#157A4B]" />
                  Optimal
                </>
              )}
            </span>
          </div>

          <div className="my-4">
            <DonutBreakdownChart
              segments={donutSegments}
              centerValue={String(stats.totalTickets)}
              centerLabel="Total Tiket"
            />
          </div>
        </div>
      </section>

      {/* ROW 2: 4 Signature CIVITAS Gradient KPI Cards with Sparklines */}
      <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {/* Card 1: Deep Civic Indigo */}
        <button
          type="button"
          onClick={() => onNavigate("/admin/tickets")}
          className="group relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#010038] to-[#293A80] p-5 text-left text-white shadow-[0_6px_18px_rgba(1,0,56,0.16)] transition-transform hover:-translate-y-0.5 cursor-pointer"
        >
          <p className="text-xs font-semibold text-[#C6D4F0]">
            Antrean Laporan Aktif
          </p>
          <div className="mt-4 flex items-end justify-between gap-3">
            <MiniSparkBars values={[4, 7, 5, 9, 6, 8, 10]} />
            <div className="text-right">
              <p className="font-display text-3xl font-extrabold tabular-nums">
                {stats.activeCount}
              </p>
              <p className="mt-0.5 text-[11px] text-[#C6D4F0]">
                {stats.newCount} Baru · {stats.workingCount} Diproses
              </p>
            </div>
          </div>
        </button>

        {/* Card 2: Royal Civic Navy -> Blue */}
        <button
          type="button"
          onClick={() => onNavigate("/admin/tickets")}
          className="group relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#293A80] to-[#4163B0] p-5 text-left text-white shadow-[0_6px_18px_rgba(41,58,128,0.18)] transition-transform hover:-translate-y-0.5 cursor-pointer"
        >
          <p className="text-xs font-semibold text-[#D8E5FA]">
            Laporan Diselesaikan
          </p>
          <p className="mt-2 font-display text-3xl font-extrabold tabular-nums">
            {stats.completedCount}
          </p>
          <div className="mt-1 -mx-5 -mb-5">
            <MiniSparkWave />
          </div>
        </button>

        {/* Card 3: Civic Blue */}
        <button
          type="button"
          onClick={() => onNavigate("/admin/sla")}
          className="group relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#3B6AB8] to-[#537EC5] p-5 text-left text-white shadow-[0_6px_18px_rgba(83,126,197,0.2)] transition-transform hover:-translate-y-0.5 cursor-pointer"
        >
          <p className="text-xs font-semibold text-[#E3EEFF]">
            Kepatuhan SLA Global
          </p>
          <div className="mt-3 flex items-end justify-between gap-2">
            <div>
              <p className="font-display text-3xl font-extrabold tabular-nums">
                {stats.slaCompliancePct}%
              </p>
              <span className="mt-1.5 inline-block rounded bg-white/20 px-2 py-0.5 text-[10px] font-semibold text-white">
                {settings.slaMethod === "CALENDAR_24_7"
                  ? "Mode 24/7"
                  : "Jam Kerja"}
              </span>
            </div>
            <MiniSparkLine />
          </div>
        </button>

        {/* Card 4: Civic Amber Accent */}
        <button
          type="button"
          onClick={() => onNavigate("/admin/escalations")}
          className="group relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#D47509] to-[#F39422] p-5 text-left text-white shadow-[0_6px_18px_rgba(243,148,34,0.22)] transition-transform hover:-translate-y-0.5 cursor-pointer"
        >
          <p className="text-xs font-semibold text-[#FFF4E5]">
            Overdue &amp; Eskalasi
          </p>
          <div className="mt-4 flex items-end justify-between gap-3">
            <MiniSparkBars values={[3, 5, 4, 6, 8, 5, 9]} />
            <div className="text-right">
              <p className="font-display text-3xl font-extrabold tabular-nums">
                {stats.escalatedCount}
              </p>
              <p className="mt-0.5 text-[11px] text-[#FFF4E5]">
                {stats.overdueCount} Lewat Tenggat SLA
              </p>
            </div>
          </div>
        </button>
      </section>

      {/* ROW 3: Escalation Timeline (4 cols) + Dark-Header Latest Reports Table (8 cols) */}
      <section className="grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left Vertical Timeline — Escalation Alerts */}
        <div className="lg:col-span-4 rounded-2xl border border-[#E5ECF6] bg-white p-6 shadow-[0_2px_10px_rgba(1,0,56,0.03)]">
          <div className="flex items-center justify-between border-b border-[#EDF1F8] pb-4">
            <div>
              <h2 className="font-display text-base font-bold text-[#010038]">
                Escalation Alerts ({escalatedTickets.length})
              </h2>
              <p className="mt-0.5 text-xs text-[#64748B]">
                Tiket eskalasi melewati batas SLA
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("/admin/escalations")}
              className="text-xs font-semibold text-[#293A80] hover:underline cursor-pointer"
            >
              Semua →
            </button>
          </div>

          <div className="relative mt-5 space-y-5">
            {/* Vertical subtle timeline rail */}
            <div
              aria-hidden="true"
              className="absolute bottom-3 left-[19px] top-3 w-px bg-[#E5ECF6]"
            />

            {escalatedTickets.map((t) => {
              const sla = getSlaMetrics(t, settings.slaMethod);
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onNavigate(`/officer/tickets/${t.id}`)}
                  className="group relative flex w-full items-start gap-3.5 text-left cursor-pointer"
                >
                  <span className="relative z-10 mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-white bg-[#FEF3F2] text-[#D92D20] shadow-xs group-hover:bg-[#D92D20] group-hover:text-white transition-colors">
                    <ShieldAlert className="h-4.5 w-4.5" aria-hidden="true" />
                  </span>

                  <div className="min-w-0 flex-1 rounded-xl border border-transparent p-2 -my-1.5 transition-colors group-hover:border-[#E5ECF6] group-hover:bg-[#FAFBFD]">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded border border-[#F3B4AF] bg-[#FEF3F2] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#B42318]">
                        {t.trackingCode}
                      </span>
                      <span className="text-[11px] font-semibold text-[#293A80]">
                        {getAgencyById(t.agencyId)?.shortName}
                      </span>
                    </div>

                    <p className="mt-1.5 text-xs font-bold leading-snug text-[#010038] line-clamp-2">
                      {t.title}
                    </p>

                    <p className="mt-1 text-[11px] leading-relaxed text-[#64748B] line-clamp-2">
                      {t.escalationReason}
                    </p>

                    <div className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#B42318]">
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      {sla.detail}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Dark-Header Table — Laporan Terbaru */}
        <div className="lg:col-span-8 rounded-2xl border border-[#E5ECF6] bg-white p-6 shadow-[0_2px_10px_rgba(1,0,56,0.03)] space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-base font-bold text-[#010038]">
                Status Laporan Terbaru
              </h2>
              <p className="mt-0.5 text-xs text-[#64748B]">
                Klik baris untuk membuka detail tiket dan tindakan penanganan
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
                <input
                  type="text"
                  value={tableSearch}
                  onChange={(e) => {
                    setTableSearch(e.target.value);
                    setTablePage(1);
                  }}
                  placeholder="Cari kode / judul..."
                  className="h-9 w-48 rounded-lg border border-[#DCE3F1] bg-[#FAFBFD] pl-8 pr-3 text-xs text-[#010038] focus:border-[#537EC5] focus:bg-white focus:outline-none"
                />
              </div>

              <button
                type="button"
                onClick={() => onNavigate("/admin/tickets")}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#F39422] px-3.5 text-xs font-bold text-[#010038] hover:bg-[#e18516] cursor-pointer"
              >
                Semua Laporan
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Dark Navy Table Header matching Reference */}
          <div className="overflow-x-auto rounded-xl border border-[#E5ECF6]">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="bg-[#010038] text-[11px] font-bold uppercase tracking-wider text-white">
                  <th className="px-4 py-3.5">Kode</th>
                  <th className="px-4 py-3.5">Judul &amp; Instansi</th>
                  <th className="px-4 py-3.5">Prioritas</th>
                  <th className="px-4 py-3.5">SLA</th>
                  <th className="px-4 py-3.5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF1F8] bg-white">
                {pageTickets.map((t) => {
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
                      <td className="px-4 py-3.5 min-w-[220px]">
                        <p className="text-xs font-bold text-[#010038] line-clamp-1">
                          {t.title}
                        </p>
                        <p className="mt-1 text-[11px] text-[#64748B]">
                          <span className="font-semibold text-[#293A80]">
                            {getAgencyById(t.agencyId)?.shortName}
                          </span>
                          {" · "}
                          <span className="font-mono tabular-nums">
                            {formatDateTimeId(t.createdAt)}
                          </span>
                        </p>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <PriorityText priority={t.priority} />
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <SlaHealthText
                          health={sla.health}
                          label={sla.shortLabel}
                        />
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <TicketStatusText status={t.status} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-[#64748B]">
            <span className="tabular-nums">
              Menampilkan {(safePage - 1) * TABLE_PAGE_SIZE + 1}–
              {Math.min(safePage * TABLE_PAGE_SIZE, filteredLatest.length)} dari{" "}
              {filteredLatest.length} laporan
            </span>

            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setTablePage((p) => Math.max(1, p - 1))}
                aria-label="Halaman sebelumnya"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#DCE3F1] text-[#010038] disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                const num = i + 1;
                const active = num === safePage;
                return (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setTablePage(num)}
                    className={`inline-flex h-8 w-8 items-center justify-center rounded-lg font-mono text-xs font-bold transition-colors cursor-pointer ${
                      active
                        ? "bg-[#293A80] text-white"
                        : "border border-[#DCE3F1] text-[#4C5775] hover:bg-[#F5F7FB]"
                    }`}
                  >
                    {num}
                  </button>
                );
              })}
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setTablePage((p) => Math.min(totalPages, p + 1))}
                aria-label="Halaman berikutnya"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#DCE3F1] text-[#010038] disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
