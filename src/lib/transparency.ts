import type { SlaHealth } from "../types/civitas";
import type { TicketPriority, TicketStatus } from "../types/database";

export type TransparencyDateRange = "ALL" | "30D" | "7D" | "3D";

export interface TransparencyTicketMetricRow {
  agencyId: string;
  category: string;
  priority: TicketPriority;
  status: TicketStatus;
  slaHealth: SlaHealth;
  isEscalated: boolean;
  transferCount: number;
  createdAt: string;
  completedAt: string | null;
  firstResponseAt: string | null;
}

export interface TransparencyAgencyInfo {
  id: string;
  name: string;
  code: string;
  isActive: boolean;
}

export interface TransparencyFilters {
  range: TransparencyDateRange;
  category: string;
  agencyId: string;
  status: string;
}

export interface TransparencyDistributionItem {
  label: string;
  value: number;
  colorClass: string;
}

export interface TransparencyTrendPoint {
  key: string;
  label: string;
  incoming: number;
  resolved: number;
}

export interface TransparencyAgencyMetric {
  agencyId: string;
  agencyName: string;
  agencyCode: string;
  total: number;
  completed: number;
  inProgress: number;
  open: number;
  overdue: number;
  transfers: number;
  onTimeCount: number;
  onTimePct: number;
  avgResponseMs: number | null;
  avgResponseLabel: string;
  avgResolutionMs: number | null;
  avgResolutionLabel: string;
}

export interface TransparencyKpis {
  total: number;
  completed: number;
  inProgress: number;
  open: number;
  rejected: number;
  overdue: number;
  lateCompleted: number;
  escalated: number;
  totalTransfers: number;
  onTimeCount: number;
  onTimePct: number;
  avgResponseMs: number | null;
  avgResponseLabel: string;
  responseSampleCount: number;
  avgResolutionMs: number | null;
  avgResolutionLabel: string;
  resolutionSampleCount: number;
}

export interface TransparencyAnalytics {
  kpis: TransparencyKpis;
  trend7Days: TransparencyTrendPoint[];
  categoryDistribution: TransparencyDistributionItem[];
  priorityDistribution: TransparencyDistributionItem[];
  statusDistribution: TransparencyDistributionItem[];
  agencyComparison: TransparencyAgencyMetric[];
}

const DAY_MS = 24 * 60 * 60 * 1000;
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

const RANGE_DAYS: Record<TransparencyDateRange, number | null> = {
  ALL: null,
  "30D": 30,
  "7D": 7,
  "3D": 3,
};

const PRIORITY_ORDER: TicketPriority[] = [
  "EMERGENCY",
  "HIGH",
  "MEDIUM",
  "LOW",
];

const PRIORITY_LABEL_MAP: Record<TicketPriority, string> = {
  EMERGENCY: "Darurat",
  HIGH: "Tinggi",
  MEDIUM: "Sedang",
  LOW: "Rendah",
};

const PRIORITY_COLOR_MAP: Record<TicketPriority, string> = {
  EMERGENCY: "bg-destructive",
  HIGH: "bg-sla-warning",
  MEDIUM: "bg-primary",
  LOW: "bg-muted-foreground/60",
};

const STATUS_ORDER: TicketStatus[] = [
  "NEW",
  "ACCEPTED",
  "IN_PROGRESS",
  "COMPLETED",
  "REJECTED",
];

const STATUS_LABEL_MAP: Record<TicketStatus, string> = {
  NEW: "Baru",
  ACCEPTED: "Diterima",
  IN_PROGRESS: "Diproses",
  COMPLETED: "Selesai",
  REJECTED: "Ditolak",
};

const STATUS_COLOR_MAP: Record<TicketStatus, string> = {
  NEW: "bg-primary/70",
  ACCEPTED: "bg-primary",
  IN_PROGRESS: "bg-sla-warning",
  COMPLETED: "bg-sla-safe",
  REJECTED: "bg-destructive",
};

const CATEGORY_COLORS = [
  "bg-primary",
  "bg-accent-strong",
  "bg-sla-warning",
  "bg-sla-safe",
  "bg-muted-foreground/70",
];

export function formatDurationSummary(avgMs: number | null): string {
  if (avgMs === null || !Number.isFinite(avgMs) || avgMs < 0) {
    return "-";
  }
  if (avgMs < 60_000) {
    return "< 1 mnt";
  }

  const totalMinutes = Math.round(avgMs / 60_000);
  if (totalMinutes < 60) {
    return `${totalMinutes} mnt`;
  }

  const hours = Math.floor(totalMinutes / 60);
  const remMinutes = totalMinutes % 60;
  if (hours < 24) {
    return remMinutes > 0 ? `${hours} jam ${remMinutes} mnt` : `${hours} jam`;
  }

  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return remHours > 0 ? `${days} hari ${remHours} jam` : `${days} hari`;
}

export function filterTransparencyTickets(
  tickets: TransparencyTicketMetricRow[],
  filters: TransparencyFilters,
  nowMs: number,
): TransparencyTicketMetricRow[] {
  const days = RANGE_DAYS[filters.range] ?? null;
  const cutoffMs = days !== null ? nowMs - days * DAY_MS : null;

  return tickets.filter((ticket) => {
    if (cutoffMs !== null) {
      const createdMs = Date.parse(ticket.createdAt);
      if (Number.isNaN(createdMs) || createdMs < cutoffMs) {
        return false;
      }
    }
    if (filters.category !== "ALL" && ticket.category !== filters.category) {
      return false;
    }
    if (filters.agencyId !== "ALL" && ticket.agencyId !== filters.agencyId) {
      return false;
    }
    if (filters.status !== "ALL" && ticket.status !== filters.status) {
      return false;
    }
    return true;
  });
}

function getWibDayKey(isoOrMs: string | number): string {
  const ms = typeof isoOrMs === "number" ? isoOrMs : Date.parse(isoOrMs);
  if (Number.isNaN(ms)) return "";
  return new Date(ms + WIB_OFFSET_MS).toISOString().slice(0, 10);
}

function getWibWeekdayLabel(ms: number): string {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    weekday: "short",
  }).format(new Date(ms));
}

function computeAverageDurationMs(durations: number[]): number | null {
  if (durations.length === 0) return null;
  const sum = durations.reduce((acc, value) => acc + value, 0);
  return Math.round(sum / durations.length);
}

function collectTimingStats(tickets: TransparencyTicketMetricRow[]): {
  responseDurations: number[];
  resolutionDurations: number[];
} {
  const responseDurations: number[] = [];
  const resolutionDurations: number[] = [];

  for (const ticket of tickets) {
    const createdMs = Date.parse(ticket.createdAt);
    if (Number.isNaN(createdMs)) continue;

    if (ticket.firstResponseAt) {
      const responseMs = Date.parse(ticket.firstResponseAt);
      if (!Number.isNaN(responseMs) && responseMs >= createdMs) {
        responseDurations.push(responseMs - createdMs);
      }
    }

    if (ticket.status === "COMPLETED" && ticket.completedAt) {
      const completedMs = Date.parse(ticket.completedAt);
      if (!Number.isNaN(completedMs) && completedMs >= createdMs) {
        resolutionDurations.push(completedMs - createdMs);
      }
    }
  }

  return { responseDurations, resolutionDurations };
}

function buildSevenDayTrend(
  tickets: TransparencyTicketMetricRow[],
  nowMs: number,
): TransparencyTrendPoint[] {
  const buckets: Array<{ key: string; label: string }> = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const dayMs = nowMs - offset * DAY_MS;
    buckets.push({
      key: getWibDayKey(dayMs),
      label: getWibWeekdayLabel(dayMs),
    });
  }

  const incomingMap = new Map<string, number>();
  const resolvedMap = new Map<string, number>();

  for (const ticket of tickets) {
    const createdKey = getWibDayKey(ticket.createdAt);
    if (createdKey) {
      incomingMap.set(createdKey, (incomingMap.get(createdKey) ?? 0) + 1);
    }
    if (ticket.status === "COMPLETED" && ticket.completedAt) {
      const resolvedKey = getWibDayKey(ticket.completedAt);
      if (resolvedKey) {
        resolvedMap.set(resolvedKey, (resolvedMap.get(resolvedKey) ?? 0) + 1);
      }
    }
  }

  return buckets.map((bucket) => ({
    key: bucket.key,
    label: bucket.label,
    incoming: incomingMap.get(bucket.key) ?? 0,
    resolved: resolvedMap.get(bucket.key) ?? 0,
  }));
}

export function computeTransparencyAnalytics(
  tickets: TransparencyTicketMetricRow[],
  agencies: TransparencyAgencyInfo[],
  nowMs: number,
): TransparencyAnalytics {
  let completed = 0;
  let inProgress = 0;
  let open = 0;
  let rejected = 0;
  let overdue = 0;
  let lateCompleted = 0;
  let escalated = 0;
  let totalTransfers = 0;
  let onTimeCount = 0;

  const categoryCounts = new Map<string, number>();
  const priorityCounts: Record<TicketPriority, number> = {
    EMERGENCY: 0,
    HIGH: 0,
    MEDIUM: 0,
    LOW: 0,
  };
  const statusCounts: Record<TicketStatus, number> = {
    NEW: 0,
    ACCEPTED: 0,
    IN_PROGRESS: 0,
    COMPLETED: 0,
    REJECTED: 0,
  };

  for (const ticket of tickets) {
    statusCounts[ticket.status] += 1;
    priorityCounts[ticket.priority] += 1;
    categoryCounts.set(
      ticket.category,
      (categoryCounts.get(ticket.category) ?? 0) + 1,
    );

    totalTransfers += ticket.transferCount;
    if (ticket.isEscalated) escalated += 1;

    if (ticket.status === "COMPLETED") {
      completed += 1;
      if (ticket.slaHealth === "COMPLETED_ONTIME") {
        onTimeCount += 1;
      } else if (ticket.slaHealth === "COMPLETED_LATE") {
        lateCompleted += 1;
      }
    } else if (ticket.status === "REJECTED") {
      rejected += 1;
    } else {
      if (ticket.status === "NEW") {
        open += 1;
      } else {
        inProgress += 1;
      }
      if (ticket.slaHealth === "OVERDUE") {
        overdue += 1;
      }
    }
  }

  const { responseDurations, resolutionDurations } = collectTimingStats(tickets);
  const avgResponseMs = computeAverageDurationMs(responseDurations);
  const avgResolutionMs = computeAverageDurationMs(resolutionDurations);

  const kpis: TransparencyKpis = {
    total: tickets.length,
    completed,
    inProgress,
    open,
    rejected,
    overdue,
    lateCompleted,
    escalated,
    totalTransfers,
    onTimeCount,
    onTimePct: completed > 0 ? Math.round((onTimeCount / completed) * 100) : 0,
    avgResponseMs,
    avgResponseLabel: formatDurationSummary(avgResponseMs),
    responseSampleCount: responseDurations.length,
    avgResolutionMs,
    avgResolutionLabel: formatDurationSummary(avgResolutionMs),
    resolutionSampleCount: resolutionDurations.length,
  };

  const categoryDistribution: TransparencyDistributionItem[] = Array.from(
    categoryCounts.entries(),
  )
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([label, value], index) => ({
      label,
      value,
      colorClass: CATEGORY_COLORS[index % CATEGORY_COLORS.length],
    }));

  const priorityDistribution: TransparencyDistributionItem[] = PRIORITY_ORDER.map(
    (priority) => ({
      label: PRIORITY_LABEL_MAP[priority],
      value: priorityCounts[priority],
      colorClass: PRIORITY_COLOR_MAP[priority],
    }),
  );

  const statusDistribution: TransparencyDistributionItem[] = STATUS_ORDER.map(
    (status) => ({
      label: STATUS_LABEL_MAP[status],
      value: statusCounts[status],
      colorClass: STATUS_COLOR_MAP[status],
    }),
  );

  const agencyMap = new Map<string, TransparencyAgencyInfo>();
  for (const agency of agencies) {
    if (agency.isActive) {
      agencyMap.set(agency.id, agency);
    }
  }
  for (const ticket of tickets) {
    if (!agencyMap.has(ticket.agencyId)) {
      const matched = agencies.find((a) => a.id === ticket.agencyId);
      if (matched) {
        agencyMap.set(matched.id, matched);
      }
    }
  }

  const ticketsByAgency = new Map<string, TransparencyTicketMetricRow[]>();
  for (const ticket of tickets) {
    const existing = ticketsByAgency.get(ticket.agencyId) ?? [];
    existing.push(ticket);
    ticketsByAgency.set(ticket.agencyId, existing);
  }

  const agencyComparison: TransparencyAgencyMetric[] = Array.from(
    agencyMap.values(),
  )
    .map((agency) => {
      const agTickets = ticketsByAgency.get(agency.id) ?? [];
      let agCompleted = 0;
      let agInProgress = 0;
      let agOpen = 0;
      let agOverdue = 0;
      let agTransfers = 0;
      let agOnTime = 0;

      for (const t of agTickets) {
        agTransfers += t.transferCount;
        if (t.status === "COMPLETED") {
          agCompleted += 1;
          if (t.slaHealth === "COMPLETED_ONTIME") agOnTime += 1;
        } else if (t.status !== "REJECTED") {
          if (t.status === "NEW") agOpen += 1;
          else agInProgress += 1;
          if (t.slaHealth === "OVERDUE") agOverdue += 1;
        }
      }

      const agTiming = collectTimingStats(agTickets);
      const agAvgResp = computeAverageDurationMs(agTiming.responseDurations);
      const agAvgRes = computeAverageDurationMs(agTiming.resolutionDurations);

      return {
        agencyId: agency.id,
        agencyName: agency.name,
        agencyCode: agency.code,
        total: agTickets.length,
        completed: agCompleted,
        inProgress: agInProgress,
        open: agOpen,
        overdue: agOverdue,
        transfers: agTransfers,
        onTimeCount: agOnTime,
        onTimePct:
          agCompleted > 0 ? Math.round((agOnTime / agCompleted) * 100) : 0,
        avgResponseMs: agAvgResp,
        avgResponseLabel: formatDurationSummary(agAvgResp),
        avgResolutionMs: agAvgRes,
        avgResolutionLabel: formatDurationSummary(agAvgRes),
      };
    })
    .sort((a, b) => {
      if (b.onTimePct !== a.onTimePct) return b.onTimePct - a.onTimePct;
      if (b.completed !== a.completed) return b.completed - a.completed;
      if (b.total !== a.total) return b.total - a.total;
      return a.agencyName.localeCompare(b.agencyName);
    });

  return {
    kpis,
    trend7Days: buildSevenDayTrend(tickets, nowMs),
    categoryDistribution,
    priorityDistribution,
    statusDistribution,
    agencyComparison,
  };
}
