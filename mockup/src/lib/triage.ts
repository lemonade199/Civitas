import type { Ticket, TicketPriority, TriageRule } from "@/types/civitas";

export interface TriagePreviewResult {
  category: string;
  agencyId: string;
  priority: TicketPriority;
  urgencyScore: number;
  slaMinutes: number;
  matchedKeywords: string[];
  reason: string;
}

export function runSmartTriage(
  title: string,
  description: string,
  selectedCategory: string,
  rules: TriageRule[],
): TriagePreviewResult {
  const haystack = `${title} ${description}`.toLowerCase();
  const activeRules = rules.filter((r) => r.isActive);

  const matched = activeRules.filter((rule) =>
    haystack.includes(rule.keyword.toLowerCase()),
  );

  if (matched.length > 0) {
    // Pick highest urgency rule
    const best = [...matched].sort((a, b) => b.urgencyScore - a.urgencyScore)[0];
    const keywords = matched.map((m) => m.keyword);
    return {
      category: best.category,
      agencyId: best.agencyId,
      priority: best.priority,
      urgencyScore: best.urgencyScore,
      slaMinutes: best.slaMinutes,
      matchedKeywords: keywords,
      reason: `Terdeteksi kata kunci "${keywords.join('", "')}" yang mengarah ke kategori ${best.category} dengan prioritas ${best.priority}.`,
    };
  }

  // Fallback by selected category or Lainnya
  const categoryDefaults: Record<
    string,
    { agencyId: string; priority: TicketPriority; score: number; sla: number }
  > = {
    "Jalan & Infrastruktur": {
      agencyId: "ag-pu",
      priority: "MEDIUM",
      score: 60,
      sla: 3 * 24 * 60,
    },
    "Lalu Lintas & Penerangan": {
      agencyId: "ag-dishub",
      priority: "MEDIUM",
      score: 58,
      sla: 3 * 24 * 60,
    },
    "Lingkungan & Kebersihan": {
      agencyId: "ag-dlh",
      priority: "MEDIUM",
      score: 55,
      sla: 3 * 24 * 60,
    },
    "Ketertiban Umum": {
      agencyId: "ag-satpol",
      priority: "MEDIUM",
      score: 62,
      sla: 3 * 24 * 60,
    },
    "Layanan Sosial": {
      agencyId: "ag-dinsos",
      priority: "HIGH",
      score: 74,
      sla: 24 * 60,
    },
  };

  const fallback = categoryDefaults[selectedCategory] ?? {
    agencyId: "ag-pu",
    priority: "LOW" as TicketPriority,
    score: 40,
    sla: 7 * 24 * 60,
  };

  return {
    category: selectedCategory || "Lainnya",
    agencyId: fallback.agencyId,
    priority: fallback.priority,
    urgencyScore: fallback.score,
    slaMinutes: fallback.sla,
    matchedKeywords: [],
    reason:
      "Tidak ada kata kunci darurat spesifik yang cocok; menggunakan kategori dan SLA standar instansi terkait.",
  };
}

export function findSimilarTickets(
  title: string,
  description: string,
  category: string,
  tickets: Ticket[],
): Ticket[] {
  const inputTokens = new Set(
    `${title} ${description}`
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 4),
  );

  if (inputTokens.size === 0) return [];

  return tickets
    .filter((t) => t.status !== "COMPLETED" && t.status !== "REJECTED")
    .map((t) => {
      const targetTokens = `${t.title} ${t.description} ${t.location}`
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .filter((w) => w.length >= 4);
      let overlap = 0;
      for (const token of targetTokens) {
        if (inputTokens.has(token)) overlap += 1;
      }
      if (t.category === category) overlap += 1;
      return { ticket: t, score: overlap };
    })
    .filter((item) => item.score >= 2)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((item) => item.ticket);
}
