import { randomBytes } from "node:crypto";
import type {
  Agency,
  Ticket,
  TicketPriority,
  TicketStatus,
  TriageRule,
} from "@/types/database";

export interface ServerTriageResult {
  category: string;
  agencyId: string;
  agencyName: string;
  priority: TicketPriority;
  urgencyScore: number;
  slaMinutes: number;
  matchedKeywords: string[];
  reason: string;
}

export interface SimilarTicketSummary {
  id: string;
  trackingCode: string;
  title: string;
  category: string;
  locationText: string;
  status: TicketStatus;
  priority: TicketPriority;
  supportCount: number;
  createdAt: string;
}

const CATEGORY_DEFAULT_MAP: Record<
  string,
  { agencyCode: string; priority: TicketPriority; score: number; sla: number }
> = {
  "Jalan & Infrastruktur": {
    agencyCode: "DPU",
    priority: "MEDIUM",
    score: 60,
    sla: 3 * 24 * 60,
  },
  "Lalu Lintas & Penerangan": {
    agencyCode: "DISHUB",
    priority: "MEDIUM",
    score: 58,
    sla: 3 * 24 * 60,
  },
  "Lingkungan & Kebersihan": {
    agencyCode: "DLH",
    priority: "MEDIUM",
    score: 55,
    sla: 3 * 24 * 60,
  },
  "Ketertiban Umum": {
    agencyCode: "SATPOL",
    priority: "MEDIUM",
    score: 62,
    sla: 3 * 24 * 60,
  },
  "Layanan Sosial": {
    agencyCode: "DINSOS",
    priority: "HIGH",
    score: 74,
    sla: 24 * 60,
  },
};

const PRIORITY_LABELS: Record<TicketPriority, string> = {
  LOW: "Rendah",
  MEDIUM: "Sedang",
  HIGH: "Tinggi",
  EMERGENCY: "Darurat",
};

const STOPWORDS = new Set([
  "yang",
  "dengan",
  "untuk",
  "dari",
  "pada",
  "tidak",
  "sudah",
  "akan",
  "atau",
  "kami",
  "mohon",
  "segera",
  "tolong",
  "karena",
  "agar",
  "ada",
  "dan",
  "ini",
  "itu",
  "belum",
  "masih",
  "sangat",
  "bisa",
  "jadi",
  "warga",
  "kel",
  "kec",
  "jln",
  "jalan",
  "desa",
  "kota",
  "kab",
  "blok",
  "depan",
  "dekat",
  "sekitar",
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w));
}

function matchesKeyword(haystack: string, keyword: string): boolean {
  const words = keyword.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return false;
  const pattern = words
    .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("[\\s-]+");
  return new RegExp(`(?:^|[^a-z0-9])${pattern}(?:$|[^a-z0-9])`).test(haystack);
}

export function classifyReport(input: {
  title: string;
  description: string;
  category: string;
  rules: TriageRule[];
  agencies: Agency[];
}): ServerTriageResult {
  const activeAgencies = input.agencies
    .filter((a) => a.is_active)
    .sort((a, b) => a.code.localeCompare(b.code));

  if (activeAgencies.length === 0) {
    throw new Error("Tidak ada instansi aktif untuk klasifikasi laporan.");
  }

  const agencyById = new Map(activeAgencies.map((a) => [a.id, a]));
  const haystack = `${input.title} | ${input.description}`.toLowerCase();

  const matched = input.rules
    .filter(
      (r) =>
        r.is_active &&
        agencyById.has(r.agency_id) &&
        matchesKeyword(haystack, r.keyword),
    )
    .sort((a, b) => {
      if (b.urgency_score !== a.urgency_score) {
        return b.urgency_score - a.urgency_score;
      }
      if (a.sla_minutes !== b.sla_minutes) {
        return a.sla_minutes - b.sla_minutes;
      }
      return a.keyword.localeCompare(b.keyword);
    });

  if (matched.length > 0) {
    const best = matched[0];
    const agency = agencyById.get(best.agency_id)!;
    const matchedKeywords = matched.map((m) => m.keyword);

    return {
      category: best.category,
      agencyId: agency.id,
      agencyName: agency.name,
      priority: best.priority,
      urgencyScore: best.urgency_score,
      slaMinutes: best.sla_minutes,
      matchedKeywords,
      reason: `Terdeteksi kata kunci "${matchedKeywords.join('", "')}" yang mengarah ke kategori ${best.category} (${agency.name}) dengan prioritas ${PRIORITY_LABELS[best.priority]}.`,
    };
  }

  const fallback = CATEGORY_DEFAULT_MAP[input.category] ?? {
    agencyCode: "DPU",
    priority: "LOW" as TicketPriority,
    score: 40,
    sla: 7 * 24 * 60,
  };

  const targetAgency =
    activeAgencies.find((a) => a.code === fallback.agencyCode) ??
    activeAgencies[0];

  const finalCategory = input.category.trim() || "Lainnya";

  return {
    category: finalCategory,
    agencyId: targetAgency.id,
    agencyName: targetAgency.name,
    priority: fallback.priority,
    urgencyScore: fallback.score,
    slaMinutes: fallback.sla,
    matchedKeywords: [],
    reason:
      "Tidak ada kata kunci spesifik yang cocok; menggunakan kategori dan SLA standar instansi terkait.",
  };
}

export function scoreSimilarTickets(
  input: {
    title?: string;
    description?: string;
    category?: string;
    location?: string;
  },
  activeTickets: Array<
    Pick<
      Ticket,
      | "id"
      | "tracking_code"
      | "title"
      | "description"
      | "category"
      | "location_text"
      | "status"
      | "priority"
      | "support_count"
      | "created_at"
    >
  >,
): SimilarTicketSummary[] {
  const queryTokens = new Set(
    tokenize(`${input.title ?? ""} ${input.description ?? ""}`),
  );
  const locationTokens = new Set(tokenize(input.location ?? ""));
  if (queryTokens.size === 0 && locationTokens.size === 0) {
    return [];
  }

  return activeTickets
    .filter(
      (t) =>
        t.status === "NEW" ||
        t.status === "ACCEPTED" ||
        t.status === "IN_PROGRESS",
    )
    .map((t) => {
      const targetTextTokens = new Set(
        tokenize(`${t.title} ${t.description}`),
      );
      const targetLocationTokens = new Set(tokenize(t.location_text));

      let textOverlap = 0;
      for (const token of queryTokens) {
        if (targetTextTokens.has(token)) textOverlap += 1;
      }
      let locationOverlap = 0;
      for (const loc of locationTokens) {
        if (targetLocationTokens.has(loc)) locationOverlap += 1;
      }

      const qualifies =
        textOverlap >= 2 || (textOverlap >= 1 && locationOverlap >= 1);
      const categoryBonus =
        qualifies && input.category && t.category === input.category ? 1 : 0;
      const score = qualifies ? textOverlap + locationOverlap + categoryBonus : 0;

      return { ticket: t, score };
    })
    .filter((item) => item.score >= 2)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map(({ ticket }) => ({
      id: ticket.id,
      trackingCode: ticket.tracking_code,
      title: ticket.title,
      category: ticket.category,
      locationText: ticket.location_text,
      status: ticket.status,
      priority: ticket.priority,
      supportCount: ticket.support_count,
      createdAt: ticket.created_at,
    }));
}

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateTrackingCode(now: Date = new Date()): string {
  const bytes = randomBytes(6);
  let suffix = "";
  for (let i = 0; i < 6; i += 1) {
    suffix += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  const wibYear = new Date(
    now.getTime() + 7 * 60 * 60 * 1000,
  ).getUTCFullYear();
  return `CIV-${wibYear}-${suffix}`;
}

export function computeSlaDeadline(
  createdAt: Date,
  slaMinutes: number,
  slaMode: "CALENDAR" | "BUSINESS" = "CALENDAR",
): Date {
  if (slaMode === "CALENDAR") {
    return new Date(createdAt.getTime() + slaMinutes * 60_000);
  }

  // Advance business ms in UTC+7 (Mon-Fri 08:00:00.000 - 17:00:00.000 WIB)
  const WIB_OFFSET_MS = 7 * 60 * 60_000;
  let cursorMs = createdAt.getTime() + WIB_OFFSET_MS;
  let remainingMs = Math.max(0, slaMinutes) * 60_000;

  while (remainingMs > 0) {
    const d = new Date(cursorMs);
    const day = d.getUTCDay();

    if (day === 0 || day === 6) {
      const daysToMonday = day === 6 ? 2 : 1;
      cursorMs = Date.UTC(
        d.getUTCFullYear(),
        d.getUTCMonth(),
        d.getUTCDate() + daysToMonday,
        8,
        0,
        0,
        0,
      );
      continue;
    }

    const startOfDayMs = Date.UTC(
      d.getUTCFullYear(),
      d.getUTCMonth(),
      d.getUTCDate(),
      8,
      0,
      0,
      0,
    );
    const endOfDayMs = Date.UTC(
      d.getUTCFullYear(),
      d.getUTCMonth(),
      d.getUTCDate(),
      17,
      0,
      0,
      0,
    );

    if (cursorMs < startOfDayMs) {
      cursorMs = startOfDayMs;
      continue;
    }

    if (cursorMs >= endOfDayMs) {
      cursorMs = Date.UTC(
        d.getUTCFullYear(),
        d.getUTCMonth(),
        d.getUTCDate() + 1,
        8,
        0,
        0,
        0,
      );
      continue;
    }

    const msLeftToday = endOfDayMs - cursorMs;
    const stepMs = Math.min(remainingMs, msLeftToday);
    cursorMs += stepMs;
    remainingMs -= stepMs;
  }

  return new Date(cursorMs - WIB_OFFSET_MS);
}
