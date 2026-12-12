import type { SlaHealth } from "@/types/civitas";
import type { TicketPriority, TicketStatus } from "@/types/database";

export type SlaMode = "CALENDAR" | "BUSINESS";
export type { SlaHealth };

export interface SlaTicketInput {
  createdAt: string;
  slaDeadline: string;
  slaDurationMinutes?: number;
  status: TicketStatus;
  completedAt: string | null;
  updatedAt: string;
}

export const PRIORITY_SLA_MINUTES: Record<TicketPriority, number> = {
  EMERGENCY: 4 * 60, // 4 jam
  HIGH: 24 * 60, // 24 jam
  MEDIUM: 3 * 24 * 60, // 3 hari
  LOW: 7 * 24 * 60, // 7 hari
};

export const PRIORITY_LABELS: Record<TicketPriority, string> = {
  EMERGENCY: "Darurat",
  HIGH: "Tinggi",
  MEDIUM: "Sedang",
  LOW: "Rendah",
};

export const STATUS_LABELS: Record<TicketStatus, string> = {
  NEW: "Baru",
  ACCEPTED: "Diterima",
  IN_PROGRESS: "Diproses",
  COMPLETED: "Selesai",
  REJECTED: "Ditolak",
};

const WIB_OFFSET_MS = 7 * 60 * 60_000;
const WEEK_MS = 7 * 24 * 60 * 60_000;
const BUSINESS_MS_PER_WEEK = 5 * 9 * 60 * 60_000;

/**
 * Computes elapsed business milliseconds between startMs and endMs in WIB (UTC+7),
 * Monday–Friday 08:00:00.000–17:00:00.000, matching computeSlaDeadline in server/triage.ts.
 */
export function computeBusinessElapsedMs(
  startMs: number,
  endMs: number,
): number {
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
    return 0;
  }

  let cursor = startMs + WIB_OFFSET_MS;
  const target = endMs + WIB_OFFSET_MS;
  let elapsed = 0;

  if (target - cursor >= WEEK_MS) {
    const fullWeeks = Math.floor((target - cursor) / WEEK_MS);
    elapsed += fullWeeks * BUSINESS_MS_PER_WEEK;
    cursor += fullWeeks * WEEK_MS;
  }

  while (cursor < target) {
    const d = new Date(cursor);
    const day = d.getUTCDay();
    const nextDayStart = Date.UTC(
      d.getUTCFullYear(),
      d.getUTCMonth(),
      d.getUTCDate() + 1,
      0,
      0,
      0,
      0,
    );

    if (day >= 1 && day <= 5) {
      const workStart = Date.UTC(
        d.getUTCFullYear(),
        d.getUTCMonth(),
        d.getUTCDate(),
        8,
        0,
        0,
        0,
      );
      const workEnd = Date.UTC(
        d.getUTCFullYear(),
        d.getUTCMonth(),
        d.getUTCDate(),
        17,
        0,
        0,
        0,
      );
      const overlapStart = Math.max(cursor, workStart);
      const overlapEnd = Math.min(target, workEnd);
      if (overlapEnd > overlapStart) {
        elapsed += overlapEnd - overlapStart;
      }
    }

    cursor = nextDayStart;
  }

  return elapsed;
}

export function getSlaMetrics(
  ticket: SlaTicketInput,
  nowMs: number = Date.now(),
  slaMode: SlaMode = "CALENDAR",
) {
  const createdMs = new Date(ticket.createdAt).getTime();
  const deadlineMs = new Date(ticket.slaDeadline).getTime();
  const totalMs =
    slaMode === "BUSINESS"
      ? Math.max(
          ticket.slaDurationMinutes && ticket.slaDurationMinutes > 0
            ? ticket.slaDurationMinutes * 60_000
            : computeBusinessElapsedMs(createdMs, deadlineMs),
          60_000,
        )
      : Math.max(deadlineMs - createdMs, 60_000);

  if (ticket.status === "COMPLETED" || ticket.status === "REJECTED") {
    const endMs = ticket.completedAt
      ? new Date(ticket.completedAt).getTime()
      : new Date(ticket.updatedAt).getTime();
    const elapsedMs =
      slaMode === "BUSINESS"
        ? computeBusinessElapsedMs(createdMs, endMs)
        : Math.max(endMs - createdMs, 0);
    const utilizationPct = Math.round((elapsedMs / totalMs) * 100);
    const isLate = ticket.status === "COMPLETED" && endMs > deadlineMs;
    const health: SlaHealth =
      ticket.status === "REJECTED"
        ? "REJECTED"
        : isLate
          ? "COMPLETED_LATE"
          : "COMPLETED_ONTIME";
    return {
      health,
      utilizationPct,
      remainingMs: deadlineMs - endMs,
      isOverdue: isLate,
      countdownText:
        ticket.status === "REJECTED"
          ? "Laporan ditolak"
          : isLate
            ? `Selesai terlambat ${formatDuration(endMs - deadlineMs)}`
            : "Selesai tepat waktu",
    };
  }

  const remainingMs = deadlineMs - nowMs;
  const elapsedMs =
    slaMode === "BUSINESS"
      ? computeBusinessElapsedMs(createdMs, nowMs)
      : Math.max(nowMs - createdMs, 0);

  if (remainingMs <= 0) {
    const utilizationPct = Math.max(100, Math.round((elapsedMs / totalMs) * 100));
    return {
      health: "OVERDUE" as SlaHealth,
      utilizationPct,
      remainingMs,
      isOverdue: true,
      countdownText: `Terlambat ${formatDuration(Math.abs(remainingMs))}`,
    };
  }

  const utilizationPct = Math.min(99, Math.round((elapsedMs / totalMs) * 100));
  const health: SlaHealth = utilizationPct >= 75 ? "WARNING" : "SAFE";

  return {
    health,
    utilizationPct,
    remainingMs,
    isOverdue: false,
    countdownText: `Sisa ${formatDuration(remainingMs)}`,
  };
}

export function formatDuration(ms: number): string {
  const totalMinutes = Math.max(Math.floor(ms / 60_000), 1);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  if (days > 0) return `${days}h ${hours}j`;
  if (hours > 0) return `${hours}j ${minutes}m`;
  return `${minutes}m`;
}

export function formatSlaMinutesLabel(minutes: number): string {
  if (minutes < 60) return `${minutes} menit`;
  if (minutes < 24 * 60) {
    const hours = Math.floor(minutes / 60);
    const rem = minutes % 60;
    return rem > 0 ? `${hours} jam ${rem} mnt` : `${hours} jam`;
  }
  const days = Math.floor(minutes / (24 * 60));
  const remHours = Math.floor((minutes % (24 * 60)) / 60);
  return remHours > 0 ? `${days} hari ${remHours} jam` : `${days} hari`;
}

export function getSlaBadgeVariant(
  health: SlaHealth,
): "safe" | "warning" | "overdue" | "secondary" {
  switch (health) {
    case "SAFE":
    case "COMPLETED_ONTIME":
      return "safe";
    case "WARNING":
      return "warning";
    case "OVERDUE":
    case "COMPLETED_LATE":
      return "overdue";
    default:
      return "secondary";
  }
}

export function getSlaHealthLabel(health: SlaHealth): string {
  switch (health) {
    case "SAFE":
      return "Aman (0-74%)";
    case "WARNING":
      return "Mendekati Deadline (75-99%)";
    case "OVERDUE":
      return "Terlambat (>=100%)";
    case "COMPLETED_ONTIME":
      return "Selesai Tepat Waktu";
    case "COMPLETED_LATE":
      return "Selesai Terlambat";
    case "REJECTED":
      return "Laporan Ditolak";
  }
}
