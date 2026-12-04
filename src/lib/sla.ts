import type { SlaHealth, TicketPriority, TicketStatus } from "@/types/civitas";

export interface SlaTicketInput {
  createdAt: string;
  slaDeadline: string;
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

export function getSlaMetrics(
  ticket: SlaTicketInput,
  nowMs: number = Date.now(),
) {
  const createdMs = new Date(ticket.createdAt).getTime();
  const deadlineMs = new Date(ticket.slaDeadline).getTime();
  const totalMs = Math.max(deadlineMs - createdMs, 60_000);

  if (ticket.status === "COMPLETED" || ticket.status === "REJECTED") {
    const endMs = ticket.completedAt
      ? new Date(ticket.completedAt).getTime()
      : new Date(ticket.updatedAt).getTime();
    const elapsedMs = Math.max(endMs - createdMs, 0);
    const utilizationPct = Math.round((elapsedMs / totalMs) * 100);
    const isLate = ticket.status === "COMPLETED" && endMs > deadlineMs;
    const health: SlaHealth = isLate ? "COMPLETED_LATE" : "COMPLETED_ONTIME";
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

  const elapsedMs = Math.max(nowMs - createdMs, 0);
  const remainingMs = deadlineMs - nowMs;
  const utilizationPct = Math.round((elapsedMs / totalMs) * 100);

  let health: SlaHealth = "SAFE";
  if (remainingMs <= 0 || utilizationPct >= 100) {
    health = "OVERDUE";
  } else if (utilizationPct >= 75) {
    health = "WARNING";
  }

  const countdownText =
    remainingMs <= 0
      ? `Terlambat ${formatDuration(Math.abs(remainingMs))}`
      : `Sisa ${formatDuration(remainingMs)}`;

  return {
    health,
    utilizationPct,
    remainingMs,
    isOverdue: health === "OVERDUE",
    countdownText,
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
  if (minutes < 24 * 60) return `${Math.round(minutes / 60)} jam`;
  return `${Math.round(minutes / (24 * 60))} hari`;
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
  }
}
