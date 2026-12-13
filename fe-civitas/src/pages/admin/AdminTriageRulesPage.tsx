import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Clock,
  MoreHorizontal,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useCivitas } from "../../context/CivitasContext";
import {
  CATEGORIES,
  formatSlaMinutesLabel,
  PRIORITY_DEFAULT_SLA_MINUTES,
  PRIORITY_LABELS,
  runSmartTriage,
} from "../../lib/sla";
import { TicketPriority, TriageRule } from "../../types/civitas";

const SAMPLE_TESTS = [
  "Kabel putus menjuntai rendah di dekat persimpangan Jl. Diponegoro",
  "Jalan amblas sedalam 40 cm di akses utama jembatan",
  "Sampah menumpuk di TPS Pasar Baru menimbulkan bau menyengat",
  "Mohon informasi jadwal pelayanan administrasi di kantor kelurahan",
];

const PRIORITY_FILTERS: Array<{ value: "ALL" | TicketPriority; label: string }> = [
  { value: "ALL", label: "Semua" },
  { value: "EMERGENCY", label: "Darurat" },
  { value: "HIGH", label: "Tinggi" },
  { value: "MEDIUM", label: "Sedang" },
  { value: "LOW", label: "Rendah" },
];

const SCORE_LEGEND: Array<{
  range: string;
  priority: TicketPriority;
  label: string;
  sla: string;
}> = [
  { range: ">=90", priority: "EMERGENCY", label: "Darurat", sla: "4 jam" },
  { range: "70-89", priority: "HIGH", label: "Tinggi", sla: "1 hari" },
  { range: "50-69", priority: "MEDIUM", label: "Sedang", sla: "3 hari" },
  { range: "<50", priority: "LOW", label: "Rendah", sla: "7 hari" },
];

function getPriorityChipClass(priority: TicketPriority): string {
  switch (priority) {
    case "EMERGENCY":
      return "bg-[#14213D] text-white";
    case "HIGH":
      return "bg-[#14213D]/10 text-[#14213D] ring-1 ring-inset ring-[#14213D]/40";
    case "MEDIUM":
      return "bg-[#E5E5E5] text-[#14213D]";
    case "LOW":
      return "bg-white text-[#14213D]/70 ring-1 ring-inset ring-[#E5E5E5]";
  }
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function renderHighlightedText(text: string, keywords: string[]): React.ReactNode {
  if (!text) return null;
  if (keywords.length === 0) return text;

  const uniqueSorted = [...new Set(keywords.filter(Boolean))].sort(
    (a, b) => b.length - a.length,
  );
  if (uniqueSorted.length === 0) return text;

  const regex = new RegExp(`(${uniqueSorted.map(escapeRegExp).join("|")})`, "gi");
  const parts = text.split(regex);

  return parts.map((part, idx) => {
    const isMatch = uniqueSorted.some(
      (kw) => kw.toLowerCase() === part.toLowerCase(),
    );
    if (isMatch) {
      return (
        <mark
          key={idx}
          className="rounded-xs bg-[#14213D]/10 text-[#14213D] font-semibold"
        >
          {part}
        </mark>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function UrgencyMeterSvg({
  score,
  widthClass = "w-20",
  heightClass = "h-1.5",
}: {
  score: number;
  widthClass?: string;
  heightClass?: string;
}) {
  const clamped = Math.max(0, Math.min(100, score));
  return (
    <svg
      viewBox="0 0 100 6"
      preserveAspectRatio="none"
      className={`${widthClass} ${heightClass} overflow-hidden rounded-full`}
      role="img"
      aria-label={`Skor urgensi ${clamped} dari 100`}
    >
      <rect x="0" y="0" width="100" height="6" rx="3" fill="#E5E5E5" />
      <rect x="0" y="0" width={clamped} height="6" rx="3" fill="#14213D" />
    </svg>
  );
}

export function AdminTriageRulesPage() {
  const {
    triageRules,
    agencies,
    getAgencyById,
    addTriageRule,
    toggleTriageRule,
    deleteTriageRule,
  } = useCivitas();

  // Two-column Uji Aturan state
  const [simText, setSimText] = useState(SAMPLE_TESTS[0]);
  const backdropRef = useRef<HTMLDivElement | null>(null);

  // Table Filters
  const [search, setSearch] = useState("");
  const [priorityFilter, setPriorityFilter] = useState<"ALL" | TicketPriority>(
    "ALL",
  );
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");

  // Overflow menu & confirmation dialog
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<TriageRule | null>(null);

  // Add Rule Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [keyword, setKeyword] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [agencyId, setAgencyId] = useState(agencies[0]?.id || "dishub");
  const [priority, setPriority] = useState<TicketPriority>("HIGH");
  const [urgencyScore, setUrgencyScore] = useState(80);
  const [slaMinutes, setSlaMinutes] = useState(
    PRIORITY_DEFAULT_SLA_MINUTES.HIGH,
  );

  // Close overflow menu on outside click
  useEffect(() => {
    if (!openMenuId) return;
    const onDocClick = () => setOpenMenuId(null);
    document.addEventListener("click", onDocClick);
    return () => document.removeEventListener("click", onDocClick);
  }, [openMenuId]);

  const simResult = useMemo(() => {
    if (!simText.trim()) return null;
    return runSmartTriage(simText, "", "Lainnya", triageRules);
  }, [simText, triageRules]);

  const hasRuleMatch = Boolean(simResult && simResult.matchedKeywords.length > 0);
  const winningKeyword = simResult?.matchedKeywords[0] || null;
  const simAgency = simResult ? getAgencyById(simResult.agencyId) : undefined;

  const filteredRules = useMemo(() => {
    const q = search.trim().toLowerCase();
    return triageRules.filter((r) => {
      if (priorityFilter !== "ALL" && r.priority !== priorityFilter) {
        return false;
      }
      if (categoryFilter !== "ALL" && r.category !== categoryFilter) {
        return false;
      }
      if (q) {
        const ag = getAgencyById(r.agencyId);
        const hit =
          r.keyword.toLowerCase().includes(q) ||
          r.category.toLowerCase().includes(q) ||
          (ag?.name.toLowerCase().includes(q) ?? false) ||
          (ag?.code.toLowerCase().includes(q) ?? false);
        if (!hit) return false;
      }
      return true;
    });
  }, [triageRules, search, priorityFilter, categoryFilter, getAgencyById]);

  const handlePriorityChange = (next: TicketPriority) => {
    setPriority(next);
    setSlaMinutes(PRIORITY_DEFAULT_SLA_MINUTES[next]);
    if (next === "EMERGENCY") setUrgencyScore(94);
    else if (next === "HIGH") setUrgencyScore(80);
    else if (next === "MEDIUM") setUrgencyScore(65);
    else setUrgencyScore(40);
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!keyword.trim()) return;
    addTriageRule({
      keyword,
      category,
      agencyId,
      priority,
      urgencyScore: Math.max(1, Math.min(100, Number(urgencyScore) || 50)),
      slaMinutes: Math.max(30, Number(slaMinutes) || 1440),
    });
    setKeyword("");
    setModalOpen(false);
  };

  const handleConfirmDelete = () => {
    if (!pendingDelete) return;
    deleteTriageRule(pendingDelete.id);
    setPendingDelete(null);
  };

  const handleTextareaScroll = (e: React.UIEvent<HTMLTextAreaElement>) => {
    if (backdropRef.current) {
      backdropRef.current.scrollTop = e.currentTarget.scrollTop;
    }
  };

  return (
    <div className="space-y-6">
      {/* 2. Page Header with Amber Primary Button */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#14213D]/70">
            Otomatisasi Routing &amp; SLA
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-[#14213D]">
            Aturan Klasifikasi ({triageRules.length})
          </h1>
          <p className="mt-1 text-xs text-[#14213D]/70">
            Sistem memilih aturan aktif yang cocok dengan skor urgensi
            tertinggi, atau kategori Lainnya bila tidak ada kata kunci cocok.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#FCA311] px-4 py-2 text-xs font-bold text-[#14213D] transition-colors hover:bg-[#FCA311]/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D] focus-visible:ring-offset-2 cursor-pointer"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Tambah Aturan
        </button>
      </div>

      {/* 1. Prominent Two-Column Panel "Uji Aturan" */}
      <section
        aria-labelledby="uji-aturan-heading"
        className="rounded-xl border border-[#E5E5E5] bg-white p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E5E5] pb-3.5">
          <div>
            <h2
              id="uji-aturan-heading"
              className="font-display text-base font-bold text-[#14213D]"
            >
              Uji Aturan
            </h2>
            <p className="mt-0.5 text-xs text-[#14213D]/70">
              Uji teks aduan warga secara langsung untuk memeriksa pencocokan
              kata kunci terhadap {triageRules.filter((r) => r.isActive).length}{" "}
              aturan aktif.
            </p>
          </div>
          {hasRuleMatch && simResult && (
            <span className="inline-flex items-center rounded-full bg-[#2E7D5B] px-2.5 py-1 text-xs font-semibold text-white">
              {simResult.matchedKeywords.length} kata kunci cocok
            </span>
          )}
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Column: Textarea with live keyword highlight */}
          <div className="lg:col-span-6 space-y-3">
            <label
              htmlFor="uji-aturan-textarea"
              className="block text-xs font-semibold text-[#14213D]"
            >
              Tulis contoh laporan
            </label>

            <div className="relative h-36 w-full overflow-hidden rounded-xl border border-[#E5E5E5] bg-white focus-within:border-[#14213D] focus-within:ring-1 focus-within:ring-[#14213D]">
              {/* Highlighted Text Backdrop */}
              <div
                ref={backdropRef}
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 overflow-y-auto whitespace-pre-wrap break-words p-3.5 text-sm leading-relaxed text-[#14213D]"
              >
                {simText ? (
                  <>
                    {renderHighlightedText(
                      simText,
                      simResult?.matchedKeywords || [],
                    )}
                    {"\n"}
                  </>
                ) : (
                  <span className="text-[#14213D]/40">
                    Ketik contoh judul atau isi laporan warga di sini...
                  </span>
                )}
              </div>

              {/* Interactive Transparent Textarea */}
              <textarea
                id="uji-aturan-textarea"
                value={simText}
                onChange={(e) => setSimText(e.target.value)}
                onScroll={handleTextareaScroll}
                spellCheck={false}
                placeholder="Ketik contoh judul atau isi laporan warga di sini..."
                className="relative z-10 h-full w-full resize-none bg-transparent p-3.5 text-sm leading-relaxed text-transparent caret-[#14213D] placeholder:text-transparent selection:bg-[#14213D]/15 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-medium text-[#14213D]/70">
                Contoh cepat:
              </span>
              {SAMPLE_TESTS.map((sample, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setSimText(sample)}
                  className="rounded-md border border-[#E5E5E5] bg-white px-2 py-1 text-[11px] font-medium text-[#14213D] hover:bg-[#14213D]/5 cursor-pointer"
                >
                  {sample.split(" ").slice(0, 3).join(" ")}…
                </button>
              ))}
            </div>
          </div>

          {/* Right Column: Structured Result Card */}
          <div className="lg:col-span-6 rounded-xl border border-[#E5E5E5] bg-[#E5E5E5]/20 p-5 flex flex-col justify-between">
            {!simText.trim() ? (
              <div className="my-auto space-y-2 text-center py-6">
                <p className="font-display text-sm font-bold text-[#14213D]">
                  Tidak ada aturan yang cocok
                </p>
                <p className="text-xs text-[#14213D]/70">
                  Kategori bawaan:{" "}
                  <strong className="text-[#14213D]">Lainnya</strong>. Mulai
                  mengetik di sebelah kiri untuk menguji aturan.
                </p>
              </div>
            ) : !hasRuleMatch ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E5E5] pb-3">
                  <div>
                    <p className="text-[11px] font-medium text-[#14213D]/70">
                      Status Pencocokan
                    </p>
                    <p className="mt-0.5 font-display text-sm font-bold text-[#14213D]">
                      Tidak ada aturan yang cocok
                    </p>
                  </div>
                  <span className="inline-flex items-center rounded-full bg-[#E5E5E5] px-2.5 py-1 text-xs font-semibold text-[#14213D]">
                    Fallback
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-4 text-xs">
                  <div>
                    <p className="text-[11px] text-[#14213D]/70">Kategori</p>
                    <p className="mt-1 font-bold text-[#14213D]">Lainnya</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#14213D]/70">
                      Instansi Tujuan
                    </p>
                    <p className="mt-1 font-semibold text-[#14213D]">
                      {simAgency?.name || "Dinas Pekerjaan Umum"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#14213D]/70">Prioritas</p>
                    <div className="mt-1">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold leading-none ${getPriorityChipClass(
                          "LOW",
                        )}`}
                      >
                        {PRIORITY_LABELS.LOW}
                      </span>
                    </div>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#14213D]/70">Target SLA</p>
                    <p className="mt-1 inline-flex items-center gap-1.5 font-mono text-xs font-bold text-[#14213D] tabular-nums">
                      <Clock className="h-3.5 w-3.5 text-[#14213D]/70" aria-hidden="true" />
                      {formatSlaMinutesLabel(PRIORITY_DEFAULT_SLA_MINUTES.LOW)}
                    </p>
                  </div>
                </div>

                {/* 0-100 Urgency Meter */}
                <div className="space-y-1.5 border-t border-[#E5E5E5] pt-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#14213D]/70">Skor Urgensi</span>
                    <span className="font-mono font-bold text-[#14213D] tabular-nums">
                      {simResult?.urgencyScore ?? 40} / 100
                    </span>
                  </div>
                  <UrgencyMeterSvg
                    score={simResult?.urgencyScore ?? 40}
                    widthClass="w-full"
                    heightClass="h-2"
                  />
                </div>
              </div>
            ) : (
              simResult && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E5E5] pb-3">
                    <div>
                      <p className="text-[11px] font-medium text-[#14213D]/70">
                        Aturan Terpilih (Urgensi Tertinggi)
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        {winningKeyword && (
                          <span className="rounded-md bg-[#14213D] px-2 py-0.5 font-mono text-xs font-bold text-white">
                            {winningKeyword}
                          </span>
                        )}
                        {simResult.matchedKeywords.slice(1).map((kw) => (
                          <span
                            key={kw}
                            className="rounded-md bg-[#E5E5E5] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#14213D]"
                          >
                            {kw}
                          </span>
                        ))}
                      </div>
                    </div>

                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold leading-none ${getPriorityChipClass(
                        simResult.priority,
                      )}`}
                    >
                      {PRIORITY_LABELS[simResult.priority]}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-4 text-xs">
                    <div>
                      <p className="text-[11px] text-[#14213D]/70">Kategori</p>
                      <p className="mt-1 font-bold text-[#14213D]">
                        {simResult.category}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-[#14213D]/70">
                        Instansi Tujuan
                      </p>
                      <p className="mt-1 font-bold text-[#14213D]">
                        {simAgency?.name || simResult.agencyId}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-[#14213D]/70">Prioritas</p>
                      <div className="mt-1">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold leading-none ${getPriorityChipClass(
                            simResult.priority,
                          )}`}
                        >
                          {PRIORITY_LABELS[simResult.priority]}
                        </span>
                      </div>
                    </div>
                    <div>
                      <p className="text-[11px] text-[#14213D]/70">Target SLA</p>
                      <p className="mt-1 inline-flex items-center gap-1.5 font-mono text-xs font-bold text-[#14213D] tabular-nums">
                        <Clock
                          className="h-3.5 w-3.5 text-[#14213D]/70"
                          aria-hidden="true"
                        />
                        {formatSlaMinutesLabel(simResult.slaMinutes)}
                      </p>
                    </div>
                  </div>

                  {/* 0-100 Urgency Meter */}
                  <div className="space-y-1.5 border-t border-[#E5E5E5] pt-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#14213D]/70">Skor Urgensi</span>
                      <span className="font-mono font-bold text-[#14213D] tabular-nums">
                        {simResult.urgencyScore} / 100
                      </span>
                    </div>
                    <UrgencyMeterSvg
                      score={simResult.urgencyScore}
                      widthClass="w-full"
                      heightClass="h-2"
                    />
                    <div className="flex justify-between font-mono text-[10px] text-[#14213D]/60 tabular-nums">
                      <span>0</span>
                      <span>50</span>
                      <span>70</span>
                      <span>90</span>
                      <span>100</span>
                    </div>
                  </div>
                </div>
              )
            )}
          </div>
        </div>
      </section>

      {/* 3, 4, 5. Rules Table Section */}
      <section className="overflow-hidden rounded-xl border border-[#E5E5E5] bg-white">
        {/* Table Title + Real Threshold Legend */}
        <div className="border-b border-[#E5E5E5] px-6 py-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-[#14213D]">
              Daftar Aturan Klasifikasi
            </h2>
            <span className="text-xs text-[#14213D]/70 tabular-nums">
              {filteredRules.length} dari {triageRules.length} aturan
            </span>
          </div>

          {/* 4. Score Range Legend mapped to Priority & SLA */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] text-[#14213D]/70">
            <span className="font-semibold text-[#14213D]">
              Acuan Skor &amp; SLA:
            </span>
            {SCORE_LEGEND.map((item) => (
              <span
                key={item.priority}
                className="inline-flex items-center gap-1.5"
              >
                <span className="font-mono font-semibold text-[#14213D] tabular-nums">
                  {item.range}
                </span>
                <span
                  className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold leading-none ${getPriorityChipClass(
                    item.priority,
                  )}`}
                >
                  {item.label}
                </span>
                <span className="font-mono text-[#14213D]/70">{item.sla}</span>
              </span>
            ))}
          </div>
        </div>

        {/* 5. Search + Category Dropdown + Priority Filter Chips */}
        <div className="space-y-3 border-b border-[#E5E5E5] px-6 py-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#14213D]/70"
                aria-hidden="true"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari kata kunci, kategori, atau instansi..."
                className="h-10 w-full rounded-lg border border-[#E5E5E5] bg-white pl-9 pr-3 text-xs text-[#14213D] placeholder:text-[#14213D]/50 focus:border-[#14213D] focus:outline-none"
              />
            </div>

            <select
              aria-label="Filter kategori aturan"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-10 min-w-[210px] rounded-lg border border-[#E5E5E5] bg-white px-3 text-xs font-semibold text-[#14213D] focus:border-[#14213D] focus:outline-none"
            >
              <option value="ALL">Semua Kategori</option>
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div
            role="group"
            aria-label="Filter prioritas aturan"
            className="flex flex-wrap items-center gap-2"
          >
            {PRIORITY_FILTERS.map((pf) => {
              const active = priorityFilter === pf.value;
              const count =
                pf.value === "ALL"
                  ? triageRules.length
                  : triageRules.filter((r) => r.priority === pf.value).length;
              return (
                <button
                  key={pf.value}
                  type="button"
                  onClick={() => setPriorityFilter(pf.value)}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D] focus-visible:ring-offset-2 cursor-pointer ${
                    active
                      ? "bg-[#14213D] text-white"
                      : "border border-[#E5E5E5] bg-white text-[#14213D] hover:bg-[#14213D]/5"
                  }`}
                >
                  <span>{pf.label}</span>
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      active ? "text-white/80" : "text-[#14213D]/60"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#E5E5E5] bg-white text-xs font-semibold text-[#14213D]">
                <th className="py-3.5 pl-6 pr-3">Kata Kunci</th>
                <th className="px-3 py-3.5">Kategori</th>
                <th className="px-3 py-3.5">Instansi Tujuan</th>
                <th className="px-3 py-3.5">Prioritas</th>
                <th className="px-3 py-3.5">Urgensi</th>
                <th className="px-3 py-3.5">Target SLA</th>
                <th className="px-3 py-3.5">Aktif</th>
                <th className="py-3.5 pl-3 pr-6 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E5E5]">
              {filteredRules.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-6 py-10 text-center text-xs text-[#14213D]/70"
                  >
                    Tidak ada aturan yang sesuai filter.
                  </td>
                </tr>
              ) : (
                filteredRules.map((rule) => {
                  const ag = getAgencyById(rule.agencyId);
                  const menuOpen = openMenuId === rule.id;
                  return (
                    <tr
                      key={rule.id}
                      className={`transition-colors hover:bg-[#14213D]/5 ${
                        rule.isActive ? "bg-white" : "bg-[#E5E5E5]/20 opacity-60"
                      }`}
                    >
                      {/* Keyword monospace mist chip */}
                      <td className="py-4 pl-6 pr-3 whitespace-nowrap">
                        <span className="inline-flex items-center rounded-md bg-[#E5E5E5] px-2.5 py-1 font-mono text-xs font-bold text-[#14213D]">
                          {rule.keyword}
                        </span>
                      </td>

                      {/* Kategori */}
                      <td className="px-3 py-4 text-xs text-[#14213D]/70">
                        {rule.category}
                      </td>

                      {/* Instansi Tujuan */}
                      <td className="px-3 py-4 text-xs font-semibold text-[#14213D] whitespace-nowrap">
                        {ag?.shortName || rule.agencyId}
                      </td>

                      {/* Priority chip (navy intensity levels) */}
                      <td className="px-3 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold leading-none ${getPriorityChipClass(
                            rule.priority,
                          )}`}
                        >
                          {PRIORITY_LABELS[rule.priority]}
                        </span>
                      </td>

                      {/* Urgensi: number + thin navy progress bar */}
                      <td className="px-3 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          <span className="w-7 font-mono text-xs font-bold text-[#14213D] tabular-nums">
                            {rule.urgencyScore}
                          </span>
                          <UrgencyMeterSvg score={rule.urgencyScore} />
                        </div>
                      </td>

                      {/* Target SLA with small clock icon */}
                      <td className="px-3 py-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#14213D] tabular-nums">
                          <Clock
                            className="h-3.5 w-3.5 text-[#14213D]/70"
                            aria-hidden="true"
                          />
                          {formatSlaMinutesLabel(rule.slaMinutes)}
                        </span>
                      </td>

                      {/* Single Toggle Switch */}
                      <td className="px-3 py-4 whitespace-nowrap">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={rule.isActive}
                          aria-label={`${rule.isActive ? "Nonaktifkan" : "Aktifkan"} aturan ${rule.keyword}`}
                          onClick={() => toggleTriageRule(rule.id)}
                          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D] focus-visible:ring-offset-2 cursor-pointer ${
                            rule.isActive ? "bg-[#14213D]" : "bg-[#E5E5E5]"
                          }`}
                        >
                          <span
                            className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                              rule.isActive ? "translate-x-6" : "translate-x-1"
                            }`}
                          />
                        </button>
                      </td>

                      {/* Overflow "..." Menu */}
                      <td className="relative py-4 pl-3 pr-6 text-right whitespace-nowrap">
                        <button
                          type="button"
                          aria-label={`Opsi aturan ${rule.keyword}`}
                          aria-expanded={menuOpen}
                          aria-haspopup="menu"
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenMenuId((curr) =>
                              curr === rule.id ? null : rule.id,
                            );
                          }}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E5E5] bg-white text-[#14213D] hover:bg-[#14213D]/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D] cursor-pointer"
                        >
                          <MoreHorizontal
                            className="h-4 w-4"
                            aria-hidden="true"
                          />
                        </button>

                        {menuOpen && (
                          <div
                            role="menu"
                            onClick={(e) => e.stopPropagation()}
                            className="absolute right-6 top-12 z-20 w-40 rounded-lg border border-[#E5E5E5] bg-white p-1 shadow-lg"
                          >
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOpenMenuId(null);
                                setPendingDelete(rule);
                              }}
                              className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-xs font-semibold text-[#C0392B] hover:bg-[#C0392B]/10 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              Hapus Aturan
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Delete Confirmation Dialog */}
      {pendingDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-rule-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#14213D]/60 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm rounded-xl border border-[#E5E5E5] bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <h2
                id="delete-rule-title"
                className="font-display text-base font-bold text-[#14213D]"
              >
                Hapus Aturan Klasifikasi?
              </h2>
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                aria-label="Tutup dialog konfirmasi"
                className="p-1 text-[#14213D]/70 hover:text-[#14213D] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <p className="text-xs leading-relaxed text-[#14213D]/70">
              Aturan dengan kata kunci{" "}
              <span className="rounded bg-[#E5E5E5] px-1.5 py-0.5 font-mono font-bold text-[#14213D]">
                {pendingDelete.keyword}
              </span>{" "}
              akan dihapus dari daftar Smart Triage. Laporan baru dengan kata
              kunci tersebut tidak lagi otomatis diarahkan oleh aturan ini.
            </p>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="h-9 rounded-lg border border-[#E5E5E5] bg-white px-4 text-xs font-semibold text-[#14213D] hover:bg-[#14213D]/5 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="h-9 rounded-lg bg-[#C0392B] px-4 text-xs font-semibold text-white hover:bg-[#C0392B]/90 cursor-pointer"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Triage Rule Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-rule-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#14213D]/60 p-4 backdrop-blur-xs"
        >
          <form
            onSubmit={handleAdd}
            className="w-full max-w-md rounded-xl border border-[#E5E5E5] bg-white p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2
                id="add-rule-title"
                className="font-display text-lg font-bold text-[#14213D]"
              >
                Tambah Aturan Smart Triage
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Tutup modal tambah aturan"
                className="p-1 text-[#14213D]/70 hover:text-[#14213D] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[#14213D]">
                  Kata Kunci (Keyword) *
                </label>
                <input
                  required
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  placeholder="Contoh: pipa bocor"
                  className="mt-1 h-10 w-full rounded-lg border border-[#E5E5E5] bg-white px-3 font-mono text-xs text-[#14213D] focus:border-[#14213D] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#14213D]">
                    Kategori *
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-[#E5E5E5] bg-white px-2.5 text-xs text-[#14213D]"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#14213D]">
                    Instansi Tujuan *
                  </label>
                  <select
                    value={agencyId}
                    onChange={(e) => setAgencyId(e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-[#E5E5E5] bg-white px-2.5 text-xs text-[#14213D]"
                  >
                    {agencies.map((ag) => (
                      <option key={ag.id} value={ag.id}>
                        {ag.shortName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#14213D]">
                    Prioritas
                  </label>
                  <select
                    value={priority}
                    onChange={(e) =>
                      handlePriorityChange(e.target.value as TicketPriority)
                    }
                    className="mt-1 h-10 w-full rounded-lg border border-[#E5E5E5] bg-white px-2 text-xs font-semibold text-[#14213D]"
                  >
                    {(Object.keys(PRIORITY_LABELS) as TicketPriority[]).map(
                      (p) => (
                        <option key={p} value={p}>
                          {PRIORITY_LABELS[p]}
                        </option>
                      ),
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#14213D]">
                    Urgensi (1-100)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    required
                    value={urgencyScore}
                    onChange={(e) => setUrgencyScore(Number(e.target.value))}
                    className="mt-1 h-10 w-full rounded-lg border border-[#E5E5E5] bg-white px-2.5 font-mono text-xs text-[#14213D]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#14213D]">
                    SLA (menit)
                  </label>
                  <input
                    type="number"
                    min={30}
                    step={30}
                    required
                    value={slaMinutes}
                    onChange={(e) => setSlaMinutes(Number(e.target.value))}
                    className="mt-1 h-10 w-full rounded-lg border border-[#E5E5E5] bg-white px-2.5 font-mono text-xs text-[#14213D]"
                  />
                </div>
              </div>
              <p className="text-[11px] text-[#14213D]/70">
                Pratinjau SLA:{" "}
                <strong className="text-[#14213D]">
                  {formatSlaMinutesLabel(slaMinutes)}
                </strong>{" "}
                (240 mnt = 4 jam, 1440 mnt = 1 hari, 4320 mnt = 3 hari).
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="h-9 rounded-lg border border-[#E5E5E5] bg-white px-4 text-xs font-semibold text-[#14213D] hover:bg-[#14213D]/5 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="h-9 rounded-lg bg-[#14213D] px-4 text-xs font-semibold text-white hover:bg-[#000000] cursor-pointer"
              >
                Simpan Aturan
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
