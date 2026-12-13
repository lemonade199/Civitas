import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  Clock,
  Download,
  FilterX,
  Inbox,
  Info,
  Timer,
  X,
} from "lucide-react";
import { useCivitas } from "../../context/CivitasContext";
import {
  CATEGORIES,
  formatDateTimeId,
  formatShortDateId,
  getSlaMetrics,
  PRIORITY_LABELS,
  STATUS_LABELS,
} from "../../lib/sla";
import { TicketPriority, TicketStatus } from "../../types/civitas";

type DateRangeOption = "ALL" | "30D" | "7D" | "3D";

const DATE_RANGE_LABELS: Record<DateRangeOption, string> = {
  ALL: "Semua Waktu",
  "30D": "30 Hari Terakhir",
  "7D": "7 Hari Terakhir",
  "3D": "3 Hari Terakhir",
};

const fmtInt = (n: number) => new Intl.NumberFormat("id-ID").format(n);

const fmtDecimal = (n: number, maxFractionDigits = 1) =>
  new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: Number.isInteger(n) ? 0 : 1,
    maximumFractionDigits: maxFractionDigits,
  }).format(n);

function formatDurationMinutesId(totalMinutes: number): string {
  if (totalMinutes >= 60) {
    const hours = Math.round((totalMinutes / 60) * 10) / 10;
    return `${fmtDecimal(hours, 1)} jam`;
  }
  return `${fmtInt(Math.round(totalMinutes))} mnt`;
}

function getSlaThresholdMeta(pct: number): {
  pillClasses: string;
  barColor: string;
  label: string;
} {
  if (pct >= 90) {
    return {
      pillClasses: "bg-[#2E7D5B] text-white",
      barColor: "#2E7D5B",
      label: "Memenuhi target (≥90%)",
    };
  }
  if (pct >= 70) {
    return {
      pillClasses: "bg-[#FCA311] text-[#14213D]",
      barColor: "#FCA311",
      label: "Perlu perhatian (70–89%)",
    };
  }
  return {
    pillClasses: "bg-[#C0392B] text-white",
    barColor: "#C0392B",
    label: "Di bawah target (<70%)",
  };
}

function topRoundedRectPath(
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): string {
  if (height <= 0 || width <= 0) return "";
  const r = Math.min(radius, width / 2, height);
  return [
    `M ${x} ${y + height}`,
    `L ${x} ${y + r}`,
    `Q ${x} ${y} ${x + r} ${y}`,
    `L ${x + width - r} ${y}`,
    `Q ${x + width} ${y} ${x + width} ${y + r}`,
    `L ${x + width} ${y + height}`,
    "Z",
  ].join(" ");
}

interface TrendPoint {
  dateIso: string;
  shortLabel: string;
  fullLabel: string;
  incoming: number;
  completed: number;
}

function TrendBarChart({
  data,
  rangeDays,
}: {
  data: TrendPoint[];
  rangeDays: 7 | 30;
}) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  const rawMax = Math.max(
    1,
    ...data.map((d) => Math.max(d.incoming, d.completed)),
  );
  const step = rawMax <= 4 ? 1 : rawMax <= 10 ? 2 : Math.ceil(rawMax / 4);
  const tickCount = Math.max(2, Math.ceil(rawMax / step));
  const yMax = tickCount * step;
  const ticks = Array.from({ length: tickCount + 1 }, (_, i) => i * step);

  const svgWidth = 760;
  const svgHeight = 250;
  const padLeft = 36;
  const padRight = 14;
  const padTop = 16;
  const padBottom = 34;
  const plotW = svgWidth - padLeft - padRight;
  const plotH = svgHeight - padTop - padBottom;
  const baselineY = padTop + plotH;

  const groupW = plotW / Math.max(1, data.length);
  const barGap = rangeDays === 7 ? 5 : 1.5;
  const barW =
    rangeDays === 7
      ? Math.min(24, Math.max(12, groupW * 0.28))
      : Math.min(9, Math.max(4, groupW * 0.36));
  const barRadius = rangeDays === 7 ? 4 : 2;

  const shouldShowXLabel = (idx: number) => {
    if (rangeDays === 7) return true;
    return idx === 0 || idx === data.length - 1 || idx % 5 === 0;
  };

  const activePoint = activeIdx !== null ? data[activeIdx] : null;
  const activeCenterPct =
    activeIdx !== null
      ? ((padLeft + (activeIdx + 0.5) * groupW) / svgWidth) * 100
      : 50;

  return (
    <div
      className="relative"
      onMouseLeave={() => setActiveIdx(null)}
    >
      {activePoint && (
        <div
          role="status"
          aria-live="polite"
          style={{
            left: `${Math.min(82, Math.max(18, activeCenterPct))}%`,
          }}
          className="pointer-events-none absolute top-0 z-20 -translate-x-1/2 rounded-lg border border-[#E5E5E5] bg-[#14213D] px-3 py-2 text-xs text-white shadow-sm"
        >
          <p className="font-semibold whitespace-nowrap">
            {activePoint.fullLabel}
          </p>
          <div className="mt-1 flex items-center gap-3 whitespace-nowrap tabular-nums">
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-2 w-2 rounded-xs bg-white"
              />
              Masuk: <strong>{fmtInt(activePoint.incoming)}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-2 w-2 rounded-xs bg-[#FCA311]"
              />
              Selesai: <strong>{fmtInt(activePoint.completed)}</strong>
            </span>
          </div>
        </div>
      )}

      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="h-auto w-full min-w-[460px] select-none"
          role="img"
          aria-label={`Grafik batang tren laporan masuk dan selesai selama ${rangeDays} hari terakhir`}
        >
          {/* Horizontal gridlines + Y-axis labels */}
          {ticks.map((tick) => {
            const y = baselineY - (tick / yMax) * plotH;
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={svgWidth - padRight}
                  y2={y}
                  stroke="#E5E5E5"
                  strokeWidth="1"
                  strokeDasharray={tick === 0 ? undefined : "3 3"}
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  fill="#14213D"
                  fillOpacity="0.65"
                  fontSize="11"
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                >
                  {fmtInt(tick)}
                </text>
              </g>
            );
          })}

          {/* Grouped Bars */}
          {data.map((pt, idx) => {
            const groupX = padLeft + idx * groupW;
            const centerX = groupX + groupW / 2;
            const incomingX = centerX - barW - barGap / 2;
            const completedX = centerX + barGap / 2;

            const incomingH =
              pt.incoming > 0 ? Math.max(4, (pt.incoming / yMax) * plotH) : 0;
            const completedH =
              pt.completed > 0 ? Math.max(4, (pt.completed / yMax) * plotH) : 0;

            const isActive = activeIdx === idx;

            return (
              <g
                key={pt.dateIso}
                tabIndex={0}
                role="button"
                aria-label={`${pt.fullLabel}: ${pt.incoming} masuk, ${pt.completed} selesai`}
                onMouseEnter={() => setActiveIdx(idx)}
                onFocus={() => setActiveIdx(idx)}
                onBlur={() => setActiveIdx(null)}
                className="cursor-pointer focus:outline-none"
              >
                {/* Hover / focus highlight column */}
                <rect
                  x={groupX + 1}
                  y={padTop}
                  width={Math.max(2, groupW - 2)}
                  height={plotH}
                  rx="4"
                  fill="#14213D"
                  fillOpacity={isActive ? 0.06 : 0}
                  stroke="#14213D"
                  strokeOpacity={isActive ? 0.35 : 0}
                  strokeWidth="1"
                />

                {/* Incoming bar (Navy) — hidden when 0, no 0 labels */}
                {incomingH > 0 && (
                  <path
                    d={topRoundedRectPath(
                      incomingX,
                      baselineY - incomingH,
                      barW,
                      incomingH,
                      barRadius,
                    )}
                    fill="#14213D"
                  />
                )}

                {/* Completed bar (Amber) — hidden when 0, no 0 labels */}
                {completedH > 0 && (
                  <path
                    d={topRoundedRectPath(
                      completedX,
                      baselineY - completedH,
                      barW,
                      completedH,
                      barRadius,
                    )}
                    fill="#FCA311"
                  />
                )}

                {/* X-axis label */}
                {shouldShowXLabel(idx) && (
                  <text
                    x={centerX}
                    y={baselineY + 19}
                    textAnchor="middle"
                    fill="#14213D"
                    fillOpacity={isActive ? 1 : 0.65}
                    fontWeight={isActive ? 600 : 400}
                    fontSize="11"
                  >
                    {pt.shortLabel}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

const PRIORITY_NAVY_META: Record<
  TicketPriority,
  { barClass: string; swatchClass: string }
> = {
  EMERGENCY: {
    barClass: "bg-[#14213D]",
    swatchClass: "bg-[#14213D]",
  },
  HIGH: {
    barClass: "bg-[#14213D]/70",
    swatchClass: "bg-[#14213D]/70",
  },
  MEDIUM: {
    barClass: "bg-[#14213D]/40",
    swatchClass: "bg-[#14213D]/40",
  },
  LOW: {
    barClass: "bg-[#14213D]/15",
    swatchClass: "bg-[#14213D]/15 ring-1 ring-inset ring-[#14213D]/30",
  },
};

export function TransparencyPage({
  initialAgency,
  onNavigate,
}: {
  initialAgency?: string;
  onNavigate: (path: string) => void;
}) {
  const { tickets, agencies, settings, role, getAgencyById } = useCivitas();

  const [dateRange, setDateRange] = useState<DateRangeOption>("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [agencyFilter, setAgencyFilter] = useState(initialAgency || "ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | TicketStatus>("ALL");
  const [trendRange, setTrendRange] = useState<7 | 30>(7);
  const [hoveredPriority, setHoveredPriority] =
    useState<TicketPriority | null>(null);
  const [methodologyOpen, setMethodologyOpen] = useState(false);

  useEffect(() => {
    setAgencyFilter(initialAgency || "ALL");
  }, [initialAgency]);

  const resetFilters = () => {
    setDateRange("ALL");
    setCategoryFilter("ALL");
    setAgencyFilter("ALL");
    setStatusFilter("ALL");
  };

  const hasActiveFilters =
    dateRange !== "ALL" ||
    categoryFilter !== "ALL" ||
    agencyFilter !== "ALL" ||
    statusFilter !== "ALL";

  const activeFilterChips = useMemo(() => {
    const chips: Array<{ id: string; label: string; onClear: () => void }> = [];
    if (dateRange !== "ALL") {
      chips.push({
        id: "date",
        label: `Rentang: ${DATE_RANGE_LABELS[dateRange]}`,
        onClear: () => setDateRange("ALL"),
      });
    }
    if (categoryFilter !== "ALL") {
      chips.push({
        id: "category",
        label: `Kategori: ${categoryFilter}`,
        onClear: () => setCategoryFilter("ALL"),
      });
    }
    if (agencyFilter !== "ALL") {
      const agName = getAgencyById(agencyFilter)?.name || agencyFilter;
      chips.push({
        id: "agency",
        label: `Instansi: ${agName}`,
        onClear: () => setAgencyFilter("ALL"),
      });
    }
    if (statusFilter !== "ALL") {
      chips.push({
        id: "status",
        label: `Status: ${STATUS_LABELS[statusFilter]}`,
        onClear: () => setStatusFilter("ALL"),
      });
    }
    return chips;
  }, [dateRange, categoryFilter, agencyFilter, statusFilter, getAgencyById]);

  const lastUpdatedIso = useMemo(() => {
    if (tickets.length === 0) return new Date().toISOString();
    let maxMs = 0;
    for (const t of tickets) {
      const ms = new Date(t.updatedAt || t.createdAt).getTime();
      if (ms > maxMs) maxMs = ms;
    }
    return maxMs > 0 ? new Date(maxMs).toISOString() : new Date().toISOString();
  }, [tickets]);

  const filteredTickets = useMemo(() => {
    const now = Date.now();
    return tickets.filter((t) => {
      const ageMs = now - new Date(t.createdAt).getTime();
      if (dateRange === "30D" && ageMs > 30 * 86_400_000) return false;
      if (dateRange === "7D" && ageMs > 7 * 86_400_000) return false;
      if (dateRange === "3D" && ageMs > 3 * 86_400_000) return false;
      if (categoryFilter !== "ALL" && t.category !== categoryFilter) return false;
      if (agencyFilter !== "ALL" && t.agencyId !== agencyFilter) return false;
      if (statusFilter !== "ALL" && t.status !== statusFilter) return false;
      return true;
    });
  }, [tickets, dateRange, categoryFilter, agencyFilter, statusFilter]);

  const metrics = useMemo(() => {
    const total = filteredTickets.length;
    const completedList = filteredTickets.filter((t) => t.status === "COMPLETED");
    const inProgress = filteredTickets.filter(
      (t) => t.status === "IN_PROGRESS" || t.status === "ACCEPTED",
    ).length;
    const open = filteredTickets.filter((t) => t.status === "NEW").length;
    const overdue = filteredTickets.filter(
      (t) => getSlaMetrics(t, settings.slaMethod).health === "OVERDUE",
    ).length;
    const onTime = completedList.filter(
      (t) => getSlaMetrics(t, settings.slaMethod).health === "COMPLETED_ONTIME",
    ).length;
    const onTimePct =
      completedList.length > 0
        ? Math.round((onTime / completedList.length) * 100)
        : null;

    const responded = filteredTickets.filter((t) => t.firstResponseAt);
    const avgResponseMin =
      responded.length > 0
        ? responded.reduce(
            (sum, t) =>
              sum +
              Math.max(
                0,
                (new Date(t.firstResponseAt!).getTime() -
                  new Date(t.createdAt).getTime()) /
                  60_000,
              ),
            0,
          ) / responded.length
        : null;

    const avgResolutionHours =
      completedList.length > 0
        ? Math.round(
            (completedList.reduce(
              (sum, t) =>
                sum +
                Math.max(
                  0,
                  (new Date(t.completedAt || t.updatedAt).getTime() -
                    new Date(t.createdAt).getTime()) /
                    3_600_000,
                ),
              0,
            ) /
              completedList.length) *
              10,
          ) / 10
        : null;

    return {
      total,
      completed: completedList.length,
      inProgress,
      open,
      overdue,
      onTimePct,
      avgResponseLabel:
        avgResponseMin !== null ? formatDurationMinutesId(avgResponseMin) : "—",
      avgResolutionLabel:
        avgResolutionHours !== null
          ? `${fmtDecimal(avgResolutionHours, 1)} jam`
          : "—",
    };
  }, [filteredTickets, settings.slaMethod]);

  const trendData = useMemo<TrendPoint[]>(() => {
    const days: TrendPoint[] = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    for (let offset = trendRange - 1; offset >= 0; offset--) {
      const start = new Date(today.getTime() - offset * 86_400_000);
      const end = new Date(start.getTime() + 86_400_000);
      const incoming = filteredTickets.filter((t) => {
        const ms = new Date(t.createdAt).getTime();
        return ms >= start.getTime() && ms < end.getTime();
      }).length;
      const completed = filteredTickets.filter((t) => {
        if (!t.completedAt || t.status !== "COMPLETED") return false;
        const ms = new Date(t.completedAt).getTime();
        return ms >= start.getTime() && ms < end.getTime();
      }).length;
      const iso = start.toISOString();
      days.push({
        dateIso: iso,
        shortLabel: formatShortDateId(iso),
        fullLabel: new Intl.DateTimeFormat("id-ID", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        }).format(start),
        incoming,
        completed,
      });
    }
    return days;
  }, [filteredTickets, trendRange]);

  // Agency ranking: only rank agencies with >= 3 completed tickets
  const { rankedAgencies, unrankedAgencies } = useMemo(() => {
    const rows = agencies.map((ag) => {
      const agTickets = filteredTickets.filter((t) => t.agencyId === ag.id);
      const done = agTickets.filter((t) => t.status === "COMPLETED");
      const onTime = done.filter(
        (t) =>
          getSlaMetrics(t, settings.slaMethod).health === "COMPLETED_ONTIME",
      );
      const overdue = agTickets.filter(
        (t) => getSlaMetrics(t, settings.slaMethod).health === "OVERDUE",
      ).length;
      const slaPct =
        done.length >= 3 ? Math.round((onTime.length / done.length) * 100) : null;
      const transfers = agTickets.reduce((s, t) => s + t.transferCount, 0);

      return {
        agency: ag,
        total: agTickets.length,
        completed: done.length,
        overdue,
        transfers,
        slaPct,
      };
    });

    const ranked = rows
      .filter((r) => r.completed >= 3 && r.slaPct !== null)
      .sort(
        (a, b) =>
          (b.slaPct ?? 0) - (a.slaPct ?? 0) ||
          b.completed - a.completed ||
          b.total - a.total,
      );

    const unranked = rows
      .filter((r) => r.completed < 3)
      .sort((a, b) => b.completed - a.completed || b.total - a.total);

    return { rankedAgencies: ranked, unrankedAgencies: unranked };
  }, [agencies, filteredTickets, settings.slaMethod]);

  // Category distribution: horizontal navy bars sorted descending, max 6 then "Lainnya"
  const categoryBreakdown = useMemo(() => {
    const counts = new Map<string, number>();
    for (const t of filteredTickets) {
      counts.set(t.category, (counts.get(t.category) || 0) + 1);
    }

    let lainnyaCount = counts.get("Lainnya") || 0;
    const named = Array.from(counts.entries())
      .filter(([cat, val]) => cat !== "Lainnya" && val > 0)
      .sort((a, b) => b[1] - a[1]);

    const topNamed = named.slice(0, 6);
    if (named.length > 6) {
      for (const [, val] of named.slice(6)) {
        lainnyaCount += val;
      }
    }

    const items = topNamed.map(([label, value]) => ({ label, value }));
    if (lainnyaCount > 0) {
      items.push({ label: "Lainnya", value: lainnyaCount });
    }
    return items;
  }, [filteredTickets]);

  const maxCategoryValue = Math.max(
    1,
    ...categoryBreakdown.map((item) => item.value),
  );

  // Priority distribution: 4 shades of navy
  const priorityBreakdown = useMemo(() => {
    const order: TicketPriority[] = ["EMERGENCY", "HIGH", "MEDIUM", "LOW"];
    const total = filteredTickets.length;
    return order.map((p) => {
      const value = filteredTickets.filter((t) => t.priority === p).length;
      const pct = total > 0 ? Math.round((value / total) * 1000) / 10 : 0;
      return {
        priority: p,
        label: PRIORITY_LABELS[p],
        value,
        pct,
      };
    });
  }, [filteredTickets]);

  const handleExportCsv = () => {
    if (filteredTickets.length === 0) return;
    const headers = [
      "Kode",
      "Judul",
      "Kategori",
      "Instansi",
      "Prioritas",
      "Status",
      "SLA",
      "Masuk",
    ];
    const rows = filteredTickets.map((t) => [
      t.trackingCode,
      `"${t.title.replace(/"/g, '""')}"`,
      `"${t.category}"`,
      `"${getAgencyById(t.agencyId)?.name || t.agencyId}"`,
      PRIORITY_LABELS[t.priority],
      STATUS_LABELS[t.status],
      `"${getSlaMetrics(t, settings.slaMethod).label}"`,
      `"${formatDateTimeId(t.createdAt)}"`,
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "civitas-transparansi-publik.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const slaHeroMeta =
    metrics.onTimePct !== null ? getSlaThresholdMeta(metrics.onTimePct) : null;

  const stickyTopClass =
    role === "OFFICER" ? "md:top-[60px]" : "md:top-[64px]";

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      {/* 1. Header */}
      <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <button
            type="button"
            onClick={() => onNavigate("/")}
            className="inline-flex items-center gap-1.5 rounded text-xs font-semibold text-[#14213D]/70 transition-colors hover:text-[#14213D] hover:underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D] focus-visible:ring-offset-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Kembali ke Beranda
          </button>
          <h1 className="mt-2.5 font-display text-2xl font-bold tracking-tight text-[#14213D] sm:text-3xl">
            Dashboard Transparansi Publik
          </h1>
          <p className="mt-1 text-sm text-[#14213D]/75">
            Statistik terbuka lintas instansi tanpa menampilkan data pribadi
            pelapor.
          </p>
          <div className="mt-2.5 flex flex-wrap items-center gap-2.5 text-xs">
            <span className="inline-flex items-center rounded-full bg-[#E5E5E5] px-2.5 py-0.5 font-semibold text-[#14213D]">
              Data langsung
            </span>
            <span className="text-[#14213D]/65 tabular-nums">
              Diperbarui: {formatDateTimeId(lastUpdatedIso)}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={filteredTickets.length === 0}
          className="inline-flex min-h-[40px] items-center justify-center gap-2 self-start rounded-lg border border-[#14213D]/25 bg-white px-4 py-2 text-xs font-semibold text-[#14213D] transition-colors hover:bg-[#14213D]/5 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap md:self-end cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D] focus-visible:ring-offset-2"
        >
          <Download className="h-4 w-4 text-[#14213D]" aria-hidden="true" />
          Unduh CSV ({fmtInt(filteredTickets.length)})
        </button>
      </header>

      {/* 2. Compact Sticky Filter Bar (one row) */}
      <section
        aria-label="Filter data transparansi"
        className={`md:sticky ${stickyTopClass} z-30 rounded-xl border border-[#E5E5E5] bg-white/95 px-3 py-2.5 backdrop-blur-sm`}
      >
        <div className="flex flex-col gap-2 md:flex-row md:flex-wrap md:items-center md:justify-between">
          <div className="grid grid-cols-1 gap-2 md:flex md:flex-wrap md:items-center">
            <div className="flex items-center gap-1.5">
              <label
                htmlFor="transp-date"
                className="text-xs font-medium text-[#14213D]/70 whitespace-nowrap"
              >
                Rentang:
              </label>
              <select
                id="transp-date"
                value={dateRange}
                onChange={(e) => setDateRange(e.target.value as DateRangeOption)}
                className="h-9 w-full rounded-lg border border-[#E5E5E5] bg-white px-2.5 text-xs font-medium text-[#14213D] transition-colors hover:border-[#14213D]/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D] md:w-auto cursor-pointer"
              >
                <option value="ALL">Semua Waktu</option>
                <option value="30D">30 Hari Terakhir</option>
                <option value="7D">7 Hari Terakhir</option>
                <option value="3D">3 Hari Terakhir</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <label
                htmlFor="transp-cat"
                className="text-xs font-medium text-[#14213D]/70 whitespace-nowrap"
              >
                Kategori:
              </label>
              <select
                id="transp-cat"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="h-9 w-full rounded-lg border border-[#E5E5E5] bg-white px-2.5 text-xs font-medium text-[#14213D] transition-colors hover:border-[#14213D]/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D] md:w-auto cursor-pointer"
              >
                <option value="ALL">Semua Kategori</option>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <label
                htmlFor="transp-agency"
                className="text-xs font-medium text-[#14213D]/70 whitespace-nowrap"
              >
                Instansi:
              </label>
              <select
                id="transp-agency"
                value={agencyFilter}
                onChange={(e) => setAgencyFilter(e.target.value)}
                className="h-9 w-full rounded-lg border border-[#E5E5E5] bg-white px-2.5 text-xs font-medium text-[#14213D] transition-colors hover:border-[#14213D]/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D] md:w-auto cursor-pointer"
              >
                <option value="ALL">Semua Instansi</option>
                {agencies.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <label
                htmlFor="transp-status"
                className="text-xs font-medium text-[#14213D]/70 whitespace-nowrap"
              >
                Status:
              </label>
              <select
                id="transp-status"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as "ALL" | TicketStatus)
                }
                className="h-9 w-full rounded-lg border border-[#E5E5E5] bg-white px-2.5 text-xs font-medium text-[#14213D] transition-colors hover:border-[#14213D]/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D] md:w-auto cursor-pointer"
              >
                <option value="ALL">Semua Status</option>
                {(Object.keys(STATUS_LABELS) as TicketStatus[]).map((st) => (
                  <option key={st} value={st}>
                    {STATUS_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={resetFilters}
            disabled={!hasActiveFilters}
            className="self-end rounded px-2 py-1 text-xs font-semibold text-[#14213D] underline-offset-4 transition-colors hover:underline disabled:cursor-not-allowed disabled:text-[#14213D]/40 disabled:no-underline md:self-auto whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D]"
          >
            Reset
          </button>
        </div>

        {/* Active filter chips */}
        {activeFilterChips.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-[#E5E5E5] pt-2">
            {activeFilterChips.map((chip) => (
              <span
                key={chip.id}
                className="inline-flex items-center gap-1 rounded-full bg-[#14213D]/10 py-0.5 pl-2.5 pr-1 text-xs font-medium text-[#14213D]"
              >
                {chip.label}
                <button
                  type="button"
                  onClick={chip.onClear}
                  aria-label={`Hapus filter ${chip.label}`}
                  className="inline-flex h-4 w-4 items-center justify-center rounded-full text-[#14213D]/70 transition-colors hover:bg-[#14213D]/15 hover:text-[#14213D] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D]"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              </span>
            ))}
          </div>
        )}
      </section>

      {/* 9. Empty State when filters return nothing */}
      {filteredTickets.length === 0 ? (
        <section
          aria-live="polite"
          className="rounded-xl border border-[#E5E5E5] bg-white px-6 py-14 text-center"
        >
          <div className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#E5E5E5] text-[#14213D]">
            <FilterX className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="mt-4 font-display text-lg font-bold text-[#14213D]">
            Tidak ada laporan ditemukan
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-[#14213D]/70">
            Tidak ada data laporan yang sesuai dengan kombinasi filter saat ini.
            Ubah atau atur ulang filter untuk melihat statistik publik.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-5 inline-flex min-h-[40px] items-center justify-center rounded-lg bg-[#14213D] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#14213D]/90 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D] focus-visible:ring-offset-2"
          >
            Reset filter
          </button>
        </section>
      ) : (
        <>
          {/* 3. Plain-language summary sentence */}
          <p className="text-sm leading-relaxed text-[#14213D]/80">
            {metrics.onTimePct !== null ? (
              <>
                Dari{" "}
                <strong className="font-semibold text-[#14213D] tabular-nums">
                  {fmtInt(metrics.total)} laporan
                </strong>
                ,{" "}
                <strong className="font-semibold text-[#14213D] tabular-nums">
                  {fmtInt(metrics.completed)} sudah selesai
                </strong>
                ,{" "}
                <strong className="font-semibold text-[#14213D] tabular-nums">
                  {fmtInt(metrics.overdue)} terlambat
                </strong>
                , dan{" "}
                <strong className="font-semibold text-[#14213D] tabular-nums">
                  {fmtInt(metrics.onTimePct)}%
                </strong>{" "}
                selesai tepat waktu.
              </>
            ) : (
              <>
                Dari{" "}
                <strong className="font-semibold text-[#14213D] tabular-nums">
                  {fmtInt(metrics.total)} laporan
                </strong>
                , belum ada laporan yang selesai dan{" "}
                <strong className="font-semibold text-[#14213D] tabular-nums">
                  {fmtInt(metrics.overdue)} terlambat
                </strong>{" "}
                melewati batas SLA.
              </>
            )}
          </p>

          {/* 4. Hero Cards (3 large) + Secondary Stat Cards (5 smaller) */}
          <section aria-label="Ringkasan indikator utama" className="space-y-4">
            {/* Three large hero cards */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="rounded-xl border border-[#E5E5E5] bg-white p-6">
                <p className="text-xs font-semibold text-[#14213D]/70">
                  Total Laporan
                </p>
                <p className="mt-2 font-display text-4xl font-bold tracking-tight text-[#14213D] tabular-nums">
                  {fmtInt(metrics.total)}
                </p>
                <p className="mt-2 text-xs text-[#14213D]/65">
                  Laporan publik yang tercatat pada periode terpilih
                </p>
              </div>

              <div className="rounded-xl border border-[#E5E5E5] bg-white p-6">
                <p className="text-xs font-semibold text-[#14213D]/70">
                  Tepat Waktu SLA
                </p>
                <p className="mt-2 font-display text-4xl font-bold tracking-tight text-[#14213D] tabular-nums">
                  {metrics.onTimePct !== null
                    ? `${fmtInt(metrics.onTimePct)}%`
                    : "—"}
                </p>
                <div className="mt-2.5">
                  {slaHeroMeta ? (
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${slaHeroMeta.pillClasses}`}
                    >
                      {slaHeroMeta.label}
                    </span>
                  ) : (
                    <span className="inline-flex items-center rounded-full bg-[#E5E5E5] px-2.5 py-0.5 text-xs font-semibold text-[#14213D]">
                      Belum ada laporan selesai
                    </span>
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-[#E5E5E5] bg-white p-6">
                <p className="text-xs font-semibold text-[#14213D]/70">
                  Rata-rata Respons
                </p>
                <p className="mt-2 font-display text-4xl font-bold tracking-tight text-[#14213D] tabular-nums">
                  {metrics.avgResponseLabel}
                </p>
                <p className="mt-2 text-xs text-[#14213D]/65">
                  Waktu rata-rata hingga tanggapan pertama petugas
                </p>
              </div>
            </div>

            {/* Five smaller stat cards */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-5">
              <div className="rounded-xl border border-[#E5E5E5] bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#14213D]/70">
                    Laporan Selesai
                  </span>
                  <CheckCircle2
                    className="h-4 w-4 shrink-0 text-[#14213D]/60"
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-2 font-display text-2xl font-bold text-[#14213D] tabular-nums">
                  {fmtInt(metrics.completed)}
                </p>
              </div>

              <div className="rounded-xl border border-[#E5E5E5] bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#14213D]/70">
                    Dalam Proses
                  </span>
                  <Clock
                    className="h-4 w-4 shrink-0 text-[#14213D]/60"
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-2 font-display text-2xl font-bold text-[#14213D] tabular-nums">
                  {fmtInt(metrics.inProgress)}
                </p>
              </div>

              <div className="rounded-xl border border-[#E5E5E5] bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#14213D]/70">
                    Terbuka
                  </span>
                  <Inbox
                    className="h-4 w-4 shrink-0 text-[#14213D]/60"
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-2 font-display text-2xl font-bold text-[#14213D] tabular-nums">
                  {fmtInt(metrics.open)}
                </p>
              </div>

              <div className="rounded-xl border border-[#E5E5E5] bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#14213D]/70">
                    Terlambat
                  </span>
                  <AlertTriangle
                    className={`h-4 w-4 shrink-0 ${
                      metrics.overdue > 0
                        ? "text-[#C0392B]"
                        : "text-[#14213D]/60"
                    }`}
                    aria-hidden="true"
                  />
                </div>
                <p
                  className={`mt-2 font-display text-2xl font-bold tabular-nums ${
                    metrics.overdue > 0 ? "text-[#C0392B]" : "text-[#14213D]"
                  }`}
                >
                  {fmtInt(metrics.overdue)}
                </p>
              </div>

              <div className="rounded-xl border border-[#E5E5E5] bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#14213D]/70">
                    Rata-rata Penyelesaian
                  </span>
                  <Timer
                    className="h-4 w-4 shrink-0 text-[#14213D]/60"
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-2 font-display text-2xl font-bold text-[#14213D] tabular-nums">
                  {metrics.avgResolutionLabel}
                </p>
              </div>
            </div>
          </section>

          {/* 5. Section "Tren Laporan" */}
          <section
            aria-labelledby="heading-tren"
            className="rounded-xl border border-[#E5E5E5] bg-white p-5 sm:p-6 space-y-5"
          >
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <h2
                  id="heading-tren"
                  className="font-display text-lg font-bold text-[#14213D]"
                >
                  Tren Laporan
                </h2>
                <p className="mt-0.5 text-xs text-[#14213D]/65">
                  Perbandingan laporan masuk dan laporan selesai per hari
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                {/* Legend at top right */}
                <div className="flex items-center gap-4 text-xs font-medium text-[#14213D]">
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      aria-hidden="true"
                      className="h-2.5 w-2.5 rounded-xs bg-[#14213D]"
                    />
                    Masuk
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      aria-hidden="true"
                      className="h-2.5 w-2.5 rounded-xs bg-[#FCA311]"
                    />
                    Selesai
                  </span>
                </div>

                {/* 7 / 30 hari toggle */}
                <div
                  role="group"
                  aria-label="Rentang hari grafik tren"
                  className="inline-flex items-center rounded-lg border border-[#E5E5E5] bg-white p-0.5"
                >
                  <button
                    type="button"
                    onClick={() => setTrendRange(7)}
                    aria-pressed={trendRange === 7}
                    className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D] ${
                      trendRange === 7
                        ? "bg-[#14213D] text-white"
                        : "text-[#14213D]/70 hover:text-[#14213D]"
                    }`}
                  >
                    7 hari
                  </button>
                  <button
                    type="button"
                    onClick={() => setTrendRange(30)}
                    aria-pressed={trendRange === 30}
                    className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D] ${
                      trendRange === 30
                        ? "bg-[#14213D] text-white"
                        : "text-[#14213D]/70 hover:text-[#14213D]"
                    }`}
                  >
                    30 hari
                  </button>
                </div>
              </div>
            </div>

            <TrendBarChart data={trendData} rangeDays={trendRange} />
          </section>

          {/* 6. Section "Kinerja Instansi" (ONE card) */}
          <section
            aria-labelledby="heading-kinerja"
            className="overflow-hidden rounded-xl border border-[#E5E5E5] bg-white"
          >
            <div className="border-b border-[#E5E5E5] px-5 py-4 sm:px-6">
              <h2
                id="heading-kinerja"
                className="font-display text-lg font-bold text-[#14213D]"
              >
                Kinerja Instansi
              </h2>
              <p className="mt-0.5 text-xs text-[#14213D]/65">
                Peringkat diberikan kepada instansi dengan minimal 3 laporan
                berstatus Selesai.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E5E5E5] bg-white text-xs font-semibold text-[#14213D]">
                    <th className="py-3 pl-6 pr-3">Peringkat</th>
                    <th className="px-3 py-3">Instansi</th>
                    <th className="px-3 py-3 text-right">Total</th>
                    <th className="px-3 py-3 text-right">Selesai</th>
                    <th className="px-3 py-3 text-right">Terlambat</th>
                    <th className="px-3 py-3 text-right">Dialihkan</th>
                    <th className="py-3 pl-3 pr-6 text-right">Kepatuhan SLA</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E5E5]">
                  {rankedAgencies.map((row, idx) => {
                    const slaPct = row.slaPct ?? 0;
                    const slaMeta = getSlaThresholdMeta(slaPct);
                    return (
                      <tr
                        key={row.agency.id}
                        className="bg-white transition-colors hover:bg-[#14213D]/5"
                      >
                        <td className="py-3.5 pl-6 pr-3 whitespace-nowrap">
                          <span
                            className={`inline-flex h-6 min-w-[30px] items-center justify-center rounded-md px-2 font-mono text-xs font-bold tabular-nums ${
                              idx === 0
                                ? "bg-[#FCA311] text-[#14213D]"
                                : "bg-[#14213D]/10 text-[#14213D]"
                            }`}
                          >
                            #{idx + 1}
                          </span>
                        </td>
                        <td className="px-3 py-3.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-[#14213D]">
                              {row.agency.name}
                            </span>
                            <span className="inline-flex items-center rounded bg-[#E5E5E5] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#14213D]">
                              {row.agency.code}
                            </span>
                          </div>
                        </td>
                        <td
                          className={`px-3 py-3.5 text-right font-mono text-xs tabular-nums ${
                            row.total === 0
                              ? "text-[#14213D]/60"
                              : "font-medium text-[#14213D]"
                          }`}
                        >
                          {fmtInt(row.total)}
                        </td>
                        <td
                          className={`px-3 py-3.5 text-right font-mono text-xs tabular-nums ${
                            row.completed === 0
                              ? "text-[#14213D]/60"
                              : "font-medium text-[#14213D]"
                          }`}
                        >
                          {fmtInt(row.completed)}
                        </td>
                        <td
                          className={`px-3 py-3.5 text-right font-mono text-xs tabular-nums ${
                            row.overdue > 0
                              ? "font-bold text-[#C0392B]"
                              : "text-[#14213D]/60"
                          }`}
                        >
                          {fmtInt(row.overdue)}
                        </td>
                        <td
                          className={`px-3 py-3.5 text-right font-mono text-xs tabular-nums ${
                            row.transfers === 0
                              ? "text-[#14213D]/60"
                              : "font-medium text-[#14213D]"
                          }`}
                        >
                          {fmtInt(row.transfers)}
                        </td>
                        <td className="py-3.5 pl-3 pr-6 whitespace-nowrap">
                          <div className="flex items-center justify-end gap-2.5">
                            <span className="font-mono text-xs font-semibold text-[#14213D] tabular-nums">
                              {fmtInt(slaPct)}%
                            </span>
                            <div
                              aria-hidden="true"
                              className="h-1.5 w-20 overflow-hidden rounded-full bg-[#E5E5E5]"
                            >
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${Math.min(100, Math.max(0, slaPct))}%`,
                                  backgroundColor: slaMeta.barColor,
                                }}
                              />
                            </div>
                          </div>
                        </td>
                      </tr>
                    );
                  })}

                  {unrankedAgencies.length > 0 && (
                    <tr className="bg-[#E5E5E5]/40">
                      <td
                        colSpan={7}
                        className="px-6 py-2 text-xs font-semibold text-[#14213D]/70"
                      >
                        Belum cukup data (kurang dari 3 laporan selesai)
                      </td>
                    </tr>
                  )}

                  {unrankedAgencies.map((row) => (
                    <tr
                      key={row.agency.id}
                      className="bg-white transition-colors hover:bg-[#14213D]/5"
                    >
                      <td className="py-3.5 pl-6 pr-3 font-mono text-xs text-[#14213D]/60">
                        -
                      </td>
                      <td className="px-3 py-3.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-[#14213D]">
                            {row.agency.name}
                          </span>
                          <span className="inline-flex items-center rounded bg-[#E5E5E5] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#14213D]">
                            {row.agency.code}
                          </span>
                        </div>
                      </td>
                      <td
                        className={`px-3 py-3.5 text-right font-mono text-xs tabular-nums ${
                          row.total === 0
                            ? "text-[#14213D]/60"
                            : "font-medium text-[#14213D]"
                        }`}
                      >
                        {fmtInt(row.total)}
                      </td>
                      <td
                        className={`px-3 py-3.5 text-right font-mono text-xs tabular-nums ${
                          row.completed === 0
                            ? "text-[#14213D]/60"
                            : "font-medium text-[#14213D]"
                        }`}
                      >
                        {fmtInt(row.completed)}
                      </td>
                      <td
                        className={`px-3 py-3.5 text-right font-mono text-xs tabular-nums ${
                          row.overdue > 0
                            ? "font-bold text-[#C0392B]"
                            : "text-[#14213D]/60"
                        }`}
                      >
                        {fmtInt(row.overdue)}
                      </td>
                      <td
                        className={`px-3 py-3.5 text-right font-mono text-xs tabular-nums ${
                          row.transfers === 0
                            ? "text-[#14213D]/60"
                            : "font-medium text-[#14213D]"
                        }`}
                      >
                        {fmtInt(row.transfers)}
                      </td>
                      <td className="py-3.5 pl-3 pr-6 text-right font-mono text-xs text-[#14213D]/60">
                        -
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* 7. Section "Sebaran Laporan" (ONE card, two columns) */}
          <section
            aria-labelledby="heading-sebaran"
            className="overflow-hidden rounded-xl border border-[#E5E5E5] bg-white"
          >
            <div className="border-b border-[#E5E5E5] px-5 py-4 sm:px-6">
              <h2
                id="heading-sebaran"
                className="font-display text-lg font-bold text-[#14213D]"
              >
                Sebaran Laporan
              </h2>
              <p className="mt-0.5 text-xs text-[#14213D]/65">
                Proporsi laporan berdasarkan kategori permasalahan dan tingkat
                prioritas
              </p>
            </div>

            <div className="grid grid-cols-1 divide-y divide-[#E5E5E5] md:grid-cols-2 md:divide-x md:divide-y-0">
              {/* Left: Categories as horizontal navy bars sorted descending */}
              <div className="p-5 sm:p-6 space-y-4">
                <h3 className="text-sm font-semibold text-[#14213D]">
                  Berdasarkan Kategori
                </h3>
                <div className="space-y-3.5">
                  {categoryBreakdown.map((item) => {
                    const widthPct = Math.round(
                      (item.value / maxCategoryValue) * 100,
                    );
                    const sharePct =
                      metrics.total > 0
                        ? Math.round((item.value / metrics.total) * 1000) / 10
                        : 0;
                    return (
                      <div key={item.label} className="space-y-1.5">
                        <div className="flex items-baseline justify-between gap-3 text-xs">
                          <span className="font-medium text-[#14213D]">
                            {item.label}
                          </span>
                          <span className="shrink-0 font-mono text-[#14213D] tabular-nums">
                            <strong className="font-semibold">
                              {fmtInt(item.value)}
                            </strong>{" "}
                            <span className="text-[#14213D]/65">
                              ({fmtDecimal(sharePct, 1)}%)
                            </span>
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-[#E5E5E5]">
                          <div
                            className="h-full rounded-full bg-[#14213D]"
                            style={{ width: `${Math.max(4, widthPct)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right: Priority as ONE stacked horizontal bar with 4 navy shades + legend */}
              <div className="p-5 sm:p-6 space-y-5">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#14213D]">
                    Berdasarkan Prioritas
                  </h3>
                  <span className="text-xs text-[#14213D]/65 tabular-nums">
                    Total {fmtInt(metrics.total)} laporan
                  </span>
                </div>

                {/* Single stacked horizontal bar */}
                <div className="space-y-2">
                  <div
                    role="img"
                    aria-label={`Sebaran prioritas: ${priorityBreakdown
                      .map(
                        (p) =>
                          `${p.label} ${fmtInt(p.value)} (${fmtDecimal(p.pct, 1)}%)`,
                      )
                      .join(", ")}`}
                    className="flex h-7 w-full overflow-hidden rounded-lg bg-[#E5E5E5]"
                  >
                    {priorityBreakdown.map((seg) => {
                      if (seg.value === 0) return null;
                      const isDimmed =
                        hoveredPriority !== null &&
                        hoveredPriority !== seg.priority;
                      return (
                        <div
                          key={seg.priority}
                          title={`${seg.label}: ${fmtInt(seg.value)} laporan (${fmtDecimal(seg.pct, 1)}%)`}
                          onMouseEnter={() => setHoveredPriority(seg.priority)}
                          onMouseLeave={() => setHoveredPriority(null)}
                          style={{ width: `${seg.pct}%` }}
                          className={`h-full transition-opacity ${
                            PRIORITY_NAVY_META[seg.priority].barClass
                          } ${isDimmed ? "opacity-45" : "opacity-100"} first:border-l-0 border-l border-white`}
                        />
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-[#14213D]/65">
                    Skala warna biru tua menunjukkan tingkat urgensi dari
                    tertinggi (Darurat) hingga terendah (Rendah).
                  </p>
                </div>

                {/* Legend */}
                <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                  {priorityBreakdown.map((seg) => {
                    const isZero = seg.value === 0;
                    const isHighlighted = hoveredPriority === seg.priority;
                    return (
                      <div
                        key={seg.priority}
                        onMouseEnter={() => setHoveredPriority(seg.priority)}
                        onMouseLeave={() => setHoveredPriority(null)}
                        className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs transition-colors ${
                          isHighlighted
                            ? "border-[#14213D]/40 bg-[#14213D]/5"
                            : "border-[#E5E5E5] bg-white"
                        }`}
                      >
                        <span className="inline-flex items-center gap-2 font-medium text-[#14213D]">
                          <span
                            aria-hidden="true"
                            className={`h-3 w-3 shrink-0 rounded-xs ${
                              PRIORITY_NAVY_META[seg.priority].swatchClass
                            }`}
                          />
                          {seg.label}
                        </span>
                        <span
                          className={`font-mono tabular-nums ${
                            isZero
                              ? "text-[#14213D]/60"
                              : "font-semibold text-[#14213D]"
                          }`}
                        >
                          {fmtInt(seg.value)}{" "}
                          <span className="font-normal text-[#14213D]/65">
                            ({fmtDecimal(seg.pct, 1)}%)
                          </span>
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>
        </>
      )}

      {/* 8. "Metodologi Penghitungan" as a collapsed accordion at the bottom */}
      <section className="overflow-hidden rounded-xl border border-[#E5E5E5] bg-white">
        <button
          type="button"
          onClick={() => setMethodologyOpen((prev) => !prev)}
          aria-expanded={methodologyOpen}
          aria-controls="methodology-content"
          className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-[#14213D]/5 sm:px-6 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#14213D]"
        >
          <span className="inline-flex items-center gap-2 text-sm font-bold text-[#14213D]">
            <Info className="h-4 w-4 shrink-0 text-[#14213D]" aria-hidden="true" />
            Metodologi Penghitungan
          </span>
          <ChevronDown
            aria-hidden="true"
            className={`h-4 w-4 shrink-0 text-[#14213D]/70 transition-transform duration-200 ${
              methodologyOpen ? "rotate-180" : ""
            }`}
          />
        </button>

        {methodologyOpen && (
          <div
            id="methodology-content"
            className="border-t border-[#E5E5E5] px-5 py-4 sm:px-6"
          >
            <ul className="list-disc space-y-2 pl-5 text-xs leading-relaxed text-[#14213D]/80">
              <li>
                <strong className="font-semibold text-[#14213D]">
                  Standar Tenggat SLA:
                </strong>{" "}
                Darurat (4 jam), Tinggi (24 jam), Sedang (3 hari), Rendah (7
                hari), menggunakan metode aktif{" "}
                <strong className="font-semibold text-[#14213D]">
                  {settings.slaMethod === "CALENDAR_24_7"
                    ? "Calendar Time 24/7"
                    : "Jam Kerja (Business Hours)"}
                </strong>
                .
              </li>
              <li>
                <strong className="font-semibold text-[#14213D]">
                  Tanpa Reset saat Transfer:
                </strong>{" "}
                Pengalihan antarinstansi tidak mengubah waktu masuk maupun batas
                SLA awal.
              </li>
              <li>
                <strong className="font-semibold text-[#14213D]">
                  Ketepatan Waktu SLA:
                </strong>{" "}
                Rasio laporan berstatus Selesai sebelum atau tepat pada tenggat
                SLA dibagi total laporan Selesai.
              </li>
              <li>
                <strong className="font-semibold text-[#14213D]">
                  Terbuka:
                </strong>{" "}
                Jumlah laporan yang baru masuk berstatus Baru dan belum diterima
                maupun diproses oleh petugas instansi terkait.
              </li>
              <li>
                <strong className="font-semibold text-[#14213D]">
                  Rata-rata Respons:
                </strong>{" "}
                Rata-rata selisih waktu sejak laporan diterima sistem hingga
                tanggapan pertama dari petugas pada laporan yang telah
                direspons.
              </li>
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}
