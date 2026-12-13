import {
  AuditEvent,
  SlaMetrics,
  SystemSettings,
  Ticket,
  TicketPriority,
  TicketStatus,
  TriageResult,
  TriageRule,
} from "../types/civitas";
import { sha256Sync } from "./sha256";

export const CATEGORIES = [
  "Jalan & Infrastruktur",
  "Lalu Lintas & Penerangan",
  "Lingkungan & Kebersihan",
  "Ketertiban Umum",
  "Layanan Sosial",
  "Lainnya",
];

export const STATUS_LABELS: Record<TicketStatus, string> = {
  NEW: "Baru",
  ACCEPTED: "Diterima",
  IN_PROGRESS: "Diproses",
  COMPLETED: "Selesai",
  REJECTED: "Ditolak",
};

export const PRIORITY_LABELS: Record<TicketPriority, string> = {
  EMERGENCY: "Darurat",
  HIGH: "Tinggi",
  MEDIUM: "Sedang",
  LOW: "Rendah",
};

export const PRIORITY_WEIGHT: Record<TicketPriority, number> = {
  EMERGENCY: 4,
  HIGH: 3,
  MEDIUM: 2,
  LOW: 1,
};

export const PRIORITY_DEFAULT_SLA_MINUTES: Record<TicketPriority, number> = {
  EMERGENCY: 240, // 4 jam
  HIGH: 1440, // 24 jam
  MEDIUM: 4320, // 3 hari
  LOW: 10080, // 7 hari
};

export function formatSlaMinutesLabel(minutes: number): string {
  if (minutes < 60) return `${minutes} menit`;
  if (minutes < 1440) {
    const hrs = Math.round(minutes / 60);
    return `${hrs} jam`;
  }
  const days = Math.round(minutes / 1440);
  return `${days} hari`;
}

export function formatDurationMs(ms: number): string {
  const absMs = Math.abs(ms);
  const totalMinutes = Math.floor(absMs / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const mins = totalMinutes % 60;

  if (days > 0) return `${days} hari ${hours} jam`;
  if (hours > 0) return `${hours} jam ${mins} mnt`;
  return `${Math.max(1, mins)} menit`;
}

export function formatDateTimeId(isoString: string): string {
  const d = new Date(isoString);
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
}

export function formatShortDateId(isoString: string): string {
  const d = new Date(isoString);
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
  }).format(d);
}

export const ALLOWED_STATUS_TRANSITIONS: Record<TicketStatus, TicketStatus[]> = {
  NEW: ["ACCEPTED", "IN_PROGRESS", "REJECTED"],
  ACCEPTED: ["IN_PROGRESS", "COMPLETED", "REJECTED"],
  IN_PROGRESS: ["COMPLETED", "REJECTED"],
  COMPLETED: [],
  REJECTED: [],
};

export function canTransitionStatus(
  from: TicketStatus,
  to: TicketStatus,
): boolean {
  if (from === to) return false;
  return ALLOWED_STATUS_TRANSITIONS[from].includes(to);
}

const WORK_START_HOUR = 8; // 08:00
const WORK_END_HOUR = 17; // 17:00

/**
 * Computes elapsed working milliseconds between startMs and endMs
 * counting only Monday–Friday, 08:00–17:00 local time.
 */
export function computeBusinessElapsedMs(startMs: number, endMs: number): number {
  if (endMs <= startMs) return 0;

  let totalMs = 0;
  const cursor = new Date(startMs);
  cursor.setHours(0, 0, 0, 0);

  const endDay = new Date(endMs);
  endDay.setHours(0, 0, 0, 0);

  // Guard against extreme multi-year loops (cap at 365 days)
  let iterations = 0;
  while (cursor.getTime() <= endDay.getTime() && iterations < 366) {
    iterations += 1;
    const day = cursor.getDay(); // 0 Sun .. 6 Sat
    if (day >= 1 && day <= 5) {
      const workStart = new Date(cursor);
      workStart.setHours(WORK_START_HOUR, 0, 0, 0);
      const workEnd = new Date(cursor);
      workEnd.setHours(WORK_END_HOUR, 0, 0, 0);

      const segStart = Math.max(startMs, workStart.getTime());
      const segEnd = Math.min(endMs, workEnd.getTime());
      if (segEnd > segStart) {
        totalMs += segEnd - segStart;
      }
    }
    cursor.setDate(cursor.getDate() + 1);
  }

  return totalMs;
}

export function getSlaMetrics(
  ticket: Ticket,
  slaMethod: SystemSettings["slaMethod"] = "CALENDAR_24_7",
  nowMs = Date.now(),
): SlaMetrics {
  const createdMs = new Date(ticket.createdAt).getTime();
  const baseDeadlineMs = new Date(ticket.slaDeadline).getTime();
  const baseWindowMs = Math.max(60_000, baseDeadlineMs - createdMs);

  const calcElapsed = (endMs: number) =>
    slaMethod === "BUSINESS_HOURS"
      ? computeBusinessElapsedMs(createdMs, endMs)
      : Math.max(0, endMs - createdMs);

  if (ticket.status === "COMPLETED" || ticket.status === "REJECTED") {
    const doneMs = ticket.completedAt
      ? new Date(ticket.completedAt).getTime()
      : new Date(ticket.updatedAt).getTime();
    const elapsedMs = calcElapsed(doneMs);
    const diff = baseWindowMs - elapsedMs;
    const util = Math.max(1, Math.round((elapsedMs / baseWindowMs) * 100));
    if (diff >= 0) {
      return {
        health: "COMPLETED_ONTIME",
        label: "Selesai Tepat Waktu",
        shortLabel: "Tepat Waktu",
        detail: `Selesai ${formatDurationMs(diff)} sebelum tenggat`,
        utilizationPct: Math.min(100, util),
        remainingMs: diff,
        overdueMs: 0,
      };
    }
    return {
      health: "COMPLETED_LATE",
      label: "Selesai Terlambat",
      shortLabel: "Selesai Lambat",
      detail: `Terlambat ${formatDurationMs(diff)} dari tenggat`,
      utilizationPct: Math.max(101, util),
      remainingMs: diff,
      overdueMs: Math.abs(diff),
    };
  }

  const elapsedMs = calcElapsed(nowMs);
  const remainingMs = baseWindowMs - elapsedMs;
  const utilizationPct = Math.round((elapsedMs / baseWindowMs) * 100);

  if (remainingMs <= 0 || utilizationPct >= 100) {
    const overdueMs = Math.abs(Math.min(0, remainingMs));
    return {
      health: "OVERDUE",
      label: "Terlambat (Overdue)",
      shortLabel: "Terlambat",
      detail: `Lewat ${formatDurationMs(overdueMs || 60_000)}`,
      utilizationPct: Math.max(100, utilizationPct),
      remainingMs,
      overdueMs,
    };
  }

  if (utilizationPct >= 75) {
    return {
      health: "WARNING",
      label: "Mendekati SLA",
      shortLabel: "Mendekati",
      detail: `Sisa ${formatDurationMs(remainingMs)}`,
      utilizationPct,
      remainingMs,
      overdueMs: 0,
    };
  }

  return {
    health: "SAFE",
    label: "SLA Aman",
    shortLabel: "Aman",
    detail: `Sisa ${formatDurationMs(remainingMs)}`,
    utilizationPct,
    remainingMs,
    overdueMs: 0,
  };
}

const CATEGORY_FALLBACK: Record<
  string,
  { agencyId: string; priority: TicketPriority; urgencyScore: number; slaMinutes: number }
> = {
  "Jalan & Infrastruktur": {
    agencyId: "dpu",
    priority: "MEDIUM",
    urgencyScore: 60,
    slaMinutes: 4320,
  },
  "Lalu Lintas & Penerangan": {
    agencyId: "dishub",
    priority: "MEDIUM",
    urgencyScore: 62,
    slaMinutes: 4320,
  },
  "Lingkungan & Kebersihan": {
    agencyId: "dlh",
    priority: "MEDIUM",
    urgencyScore: 58,
    slaMinutes: 4320,
  },
  "Ketertiban Umum": {
    agencyId: "satpol",
    priority: "MEDIUM",
    urgencyScore: 55,
    slaMinutes: 4320,
  },
  "Layanan Sosial": {
    agencyId: "dinsos",
    priority: "HIGH",
    urgencyScore: 76,
    slaMinutes: 1440,
  },
  Lainnya: {
    agencyId: "dpu",
    priority: "LOW",
    urgencyScore: 40,
    slaMinutes: 10080,
  },
};

export function runSmartTriage(
  title: string,
  description: string,
  selectedCategory: string,
  rules: TriageRule[],
): TriageResult {
  const text = `${title} ${description}`.toLowerCase();
  const activeRules = rules.filter((r) => r.isActive);
  const matched = activeRules.filter((r) =>
    text.includes(r.keyword.toLowerCase()),
  );

  if (matched.length > 0) {
    const sorted = [...matched].sort((a, b) => b.urgencyScore - a.urgencyScore);
    const best = sorted[0];
    const keywords = sorted.map((m) => m.keyword);
    return {
      category: best.category,
      agencyId: best.agencyId,
      priority: best.priority,
      urgencyScore: best.urgencyScore,
      slaMinutes: best.slaMinutes,
      matchedKeywords: keywords,
      reason: `Cocok aturan "${best.keyword}" (Skor ${best.urgencyScore}, Prioritas ${PRIORITY_LABELS[best.priority]}).`,
    };
  }

  const fb = CATEGORY_FALLBACK[selectedCategory] || CATEGORY_FALLBACK["Lainnya"];
  return {
    category: selectedCategory,
    agencyId: fb.agencyId,
    priority: fb.priority,
    urgencyScore: fb.urgencyScore,
    slaMinutes: fb.slaMinutes,
    matchedKeywords: [],
    reason: `Penetapan standar berdasarkan kategori "${selectedCategory}" (SLA ${formatSlaMinutesLabel(fb.slaMinutes)}).`,
  };
}

const STOPWORDS = new Set([
  "yang",
  "untuk",
  "dengan",
  "tidak",
  "terdapat",
  "dekat",
  "depan",
  "warga",
  "mohon",
  "segera",
  "sekitar",
  "bagian",
  "sudah",
  "karena",
  "sehingga",
]);

function extractTokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !STOPWORDS.has(w));
}

export function findSimilarTickets(
  title: string,
  description: string,
  category: string,
  tickets: Ticket[],
  excludeId?: string,
): Ticket[] {
  const inputTokens = new Set(extractTokens(`${title} ${description}`));
  if (inputTokens.size === 0) return [];

  return tickets
    .filter(
      (t) =>
        t.id !== excludeId &&
        (t.status === "NEW" ||
          t.status === "ACCEPTED" ||
          t.status === "IN_PROGRESS"),
    )
    .map((ticket) => {
      const targetTokens = new Set(
        extractTokens(`${ticket.title} ${ticket.description} ${ticket.location}`),
      );
      let overlap = 0;
      for (const tok of inputTokens) {
        if (targetTokens.has(tok)) overlap += 1;
      }
      const sameCategory = ticket.category === category ? 1 : 0;
      return { ticket, overlap, score: overlap * 2 + sameCategory };
    })
    .filter((item) => item.overlap >= 1 && item.score >= 3)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((item) => item.ticket);
}

export function canonicalAuditPayload(
  payload: Record<string, string | number | boolean | null>,
  prevHash: string,
): string {
  const orderedKeys = Object.keys(payload).sort();
  const canonical: Record<string, string | number | boolean | null> = {};
  for (const key of orderedKeys) {
    canonical[key] = payload[key];
  }
  return JSON.stringify({ prevHash, payload: canonical });
}

export function computeAuditHash(
  payload: Record<string, string | number | boolean | null>,
  prevHash: string,
): string {
  return sha256Sync(canonicalAuditPayload(payload, prevHash));
}

export interface AuditChainVerification {
  valid: boolean;
  totalBlocks: number;
  brokenSequences: number[];
  blocks: Array<{
    event: AuditEvent;
    prevHashOk: boolean;
    hashOk: boolean;
    computedExpectedHash: string;
  }>;
}

export function verifyTicketAuditChain(
  ticketEvents: AuditEvent[],
): AuditChainVerification {
  const sorted = [...ticketEvents].sort((a, b) => a.sequence - b.sequence);
  let expectedPrev = "GENESIS-CIVITAS-2026";
  const brokenSequences: number[] = [];

  const blocks = sorted.map((ev) => {
    const computedExpectedHash = computeAuditHash(ev.payload, ev.prevHash);
    const prevHashOk = ev.prevHash === expectedPrev;
    const hashOk = ev.currentHash === computedExpectedHash;
    if (!prevHashOk || !hashOk) {
      brokenSequences.push(ev.sequence);
    }
    expectedPrev = ev.currentHash;
    return {
      event: ev,
      prevHashOk,
      hashOk,
      computedExpectedHash,
    };
  });

  return {
    valid: brokenSequences.length === 0 && sorted.length > 0,
    totalBlocks: sorted.length,
    brokenSequences,
    blocks,
  };
}
