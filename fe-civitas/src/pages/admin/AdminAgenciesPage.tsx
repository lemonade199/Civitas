import React, { useMemo, useState } from "react";
import { Building2, Plus, Search, X } from "lucide-react";
import { useCivitas } from "../../context/CivitasContext";
import { getSlaMetrics } from "../../lib/sla";

function AgencyHeaderWatermark({
  code,
  agencyId,
  className,
}: {
  code: string;
  agencyId: string;
  className: string;
}) {
  const key = `${agencyId} ${code}`.toUpperCase();

  // Dinas Perhubungan: traffic signal
  if (key.includes("DISHUB")) {
    return (
      <svg
        viewBox="0 0 96 96"
        fill="none"
        aria-hidden="true"
        className={className}
      >
        <rect
          x="28"
          y="10"
          width="40"
          height="64"
          rx="10"
          stroke="currentColor"
          strokeWidth="2.5"
        />
        <circle cx="48" cy="26" r="7" stroke="currentColor" strokeWidth="2.5" />
        <circle cx="48" cy="42" r="7" stroke="currentColor" strokeWidth="2.5" />
        <circle cx="48" cy="58" r="7" stroke="currentColor" strokeWidth="2.5" />
        <path
          d="M48 74V88M34 88H62M20 24H28M20 40H28M20 56H28M68 24H76M68 40H76M68 56H76"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  // Dinas Pekerjaan Umum: perspective road & construction lane
  if (key.includes("DPU")) {
    return (
      <svg
        viewBox="0 0 96 96"
        fill="none"
        aria-hidden="true"
        className={className}
      >
        <path
          d="M32 14L14 84M64 14L82 84"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <path
          d="M48 18V28M48 38V52M48 64V80"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <path
          d="M24 14H72M10 84H86"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  // Dinas Lingkungan Hidup: botanical leaf
  if (key.includes("DLH")) {
    return (
      <svg
        viewBox="0 0 96 96"
        fill="none"
        aria-hidden="true"
        className={className}
      >
        <path
          d="M78 18C52 18 26 30 22 62C21 70 25 76 34 76C64 76 78 52 78 18Z"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path
          d="M18 82C30 68 48 48 72 24"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <path
          d="M38 60L34 46M52 46L48 34M46 54L60 56"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  // Satpol PP: civic shield
  if (key.includes("SATPOL")) {
    return (
      <svg
        viewBox="0 0 96 96"
        fill="none"
        aria-hidden="true"
        className={className}
      >
        <path
          d="M48 12L18 24V46C18 66 30.8 79.4 48 86C65.2 79.4 78 66 78 46V24L48 12Z"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path
          d="M48 24V72M30 44H66"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  // Dinas Sosial: heart cradled by hands
  if (key.includes("DINSOS")) {
    return (
      <svg
        viewBox="0 0 96 96"
        fill="none"
        aria-hidden="true"
        className={className}
      >
        <path
          d="M48 54C48 54 30 42.5 30 30.5C30 24.5 34.5 20 40 20C43.6 20 46.6 21.9 48 24.8C49.4 21.9 52.4 20 56 20C61.5 20 66 24.5 66 30.5C66 42.5 48 54 48 54Z"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path
          d="M16 58L28 72C31 75.5 35.5 78 40.5 78H48M80 58L68 72C65 75.5 60.5 78 55.5 78H48"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M16 58C19 54 24 54 27 57L36 66M80 58C77 54 72 54 69 57L60 66"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  // Default fallback: outlined civic building
  return (
    <svg
      viewBox="0 0 96 96"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M18 82H78M24 82V26L48 14L72 26V82M36 40H42M54 40H60M36 54H42M54 54H60M44 82V66H52V82"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function AdminAgenciesPage() {
  const {
    agencies,
    users,
    tickets,
    settings,
    addAgency,
    toggleAgencyActive,
  } = useCivitas();

  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL");
  const [modalOpen, setModalOpen] = useState(false);

  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [shortName, setShortName] = useState("");
  const [description, setDescription] = useState("");

  const filtered = useMemo(() => {
    return agencies.filter((ag) => {
      if (activeFilter === "ACTIVE" && !ag.isActive) return false;
      if (activeFilter === "INACTIVE" && ag.isActive) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        if (
          !ag.name.toLowerCase().includes(q) &&
          !ag.code.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [agencies, activeFilter, search]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !name.trim()) return;
    addAgency({ code, name, shortName: shortName || name, description });
    setCode("");
    setName("");
    setShortName("");
    setDescription("");
    setModalOpen(false);
  };

  const handleViewAgencyTickets = () => {
    window.location.hash = "#/admin/tickets";
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#14213D]/70">
            Direktori Organisasi Layanan
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-[#14213D]">
            Manajemen Instansi ({agencies.length})
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#FCA311] px-4 py-2 text-xs font-bold text-[#14213D] transition-colors hover:bg-[#FCA311]/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D] focus-visible:ring-offset-2 cursor-pointer"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Tambah Instansi Baru
        </button>
      </div>

      {/* Search + Active Filter */}
      <div className="flex flex-col gap-3 rounded-xl border border-[#E5E5E5] bg-white p-4 sm:flex-row">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#14213D]/70"
            aria-hidden="true"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama atau kode instansi..."
            className="h-10 w-full rounded-lg border border-[#E5E5E5] bg-white pl-9 pr-3 text-xs text-[#14213D] placeholder:text-[#14213D]/50 focus:border-[#14213D] focus:outline-none"
          />
        </div>
        <select
          aria-label="Filter status instansi"
          value={activeFilter}
          onChange={(e) =>
            setActiveFilter(e.target.value as "ALL" | "ACTIVE" | "INACTIVE")
          }
          className="h-10 rounded-lg border border-[#E5E5E5] bg-white px-3 text-xs font-semibold text-[#14213D] focus:border-[#14213D] focus:outline-none"
        >
          <option value="ALL">Semua Status</option>
          <option value="ACTIVE">Aktif</option>
          <option value="INACTIVE">Nonaktif</option>
        </select>
      </div>

      {/* Responsive Agency Cards Grid: 1 col mobile, 2 cols tablet, 3 cols desktop */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-[#E5E5E5] bg-white p-10 text-center space-y-2">
          <p className="font-display text-sm font-bold text-[#14213D]">
            Tidak ada instansi yang sesuai filter
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setActiveFilter("ALL");
            }}
            className="text-xs font-semibold text-[#14213D] underline cursor-pointer"
          >
            Reset Filter
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((ag) => {
            const staffCount = users.filter((u) => u.agencyId === ag.id).length;
            const agTickets = tickets.filter((t) => t.agencyId === ag.id);
            const done = agTickets.filter((t) => t.status === "COMPLETED");
            const onTime = done.filter(
              (t) =>
                getSlaMetrics(t, settings.slaMethod).health ===
                "COMPLETED_ONTIME",
            );
            const slaPct =
              done.length > 0
                ? Math.round((onTime.length / done.length) * 100)
                : 100;

            const slaPillClasses =
              slaPct >= 90
                ? "bg-[#2E7D5B] text-white"
                : slaPct >= 70
                  ? "bg-[#FCA311] text-[#14213D]"
                  : "bg-[#C0392B] text-white";

            const patternId = `diag-pattern-${ag.id}`;

            return (
              <article
                key={ag.id}
                className="flex flex-col overflow-hidden rounded-xl border border-[#E5E5E5] bg-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
              >
                {/* 1. Visual Header (140px tall) */}
                <div
                  className={`relative h-[140px] w-full overflow-hidden p-4 ${
                    ag.isActive ? "bg-[#14213D]" : "bg-[#E5E5E5]"
                  }`}
                >
                  {/* Subtle Diagonal Line Pattern (inline SVG) */}
                  <svg
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 h-full w-full"
                  >
                    <defs>
                      <pattern
                        id={patternId}
                        width="12"
                        height="12"
                        patternUnits="userSpaceOnUse"
                        patternTransform="rotate(45)"
                      >
                        <line
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="12"
                          stroke={ag.isActive ? "#FFFFFF" : "#14213D"}
                          strokeOpacity="0.05"
                          strokeWidth="1.5"
                        />
                      </pattern>
                    </defs>
                    <rect
                      width="100%"
                      height="100%"
                      fill={`url(#${patternId})`}
                    />
                  </svg>

                  {/* Large Outlined Agency Watermark Icon on Right Side */}
                  <AgencyHeaderWatermark
                    code={ag.code}
                    agencyId={ag.id}
                    className={`pointer-events-none absolute -bottom-3 right-3 h-28 w-28 ${
                      ag.isActive ? "text-white/20" : "text-[#14213D]/20"
                    }`}
                  />

                  {/* Header Top Row: Agency Code Chip + Status Pill */}
                  <div className="relative z-10 flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center rounded-md px-2.5 py-1 font-mono text-xs font-bold tracking-wide ${
                        ag.isActive
                          ? "bg-white/15 text-white"
                          : "bg-[#14213D]/10 text-[#14213D]"
                      }`}
                    >
                      {ag.code}
                    </span>

                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold leading-none ${
                        ag.isActive
                          ? "bg-[#2E7D5B] text-white"
                          : "border border-[#14213D]/20 bg-[#E5E5E5] text-[#14213D]/70"
                      }`}
                    >
                      {ag.isActive ? "Aktif" : "Nonaktif"}
                    </span>
                  </div>
                </div>

                {/* 2. Overlapping 48px Chip (half on header, half on body) */}
                <div className="relative z-10 -mt-6 px-5">
                  <div
                    className={`inline-flex h-12 w-12 items-center justify-center rounded-xl ring-4 ring-white shadow-xs ${
                      ag.isActive
                        ? "bg-[#FCA311] text-[#14213D]"
                        : "bg-[#E5E5E5] text-[#14213D]/60"
                    }`}
                  >
                    <Building2 className="h-6 w-6" aria-hidden="true" />
                  </div>
                </div>

                {/* 3. Body: Agency Name & 2-Line Clamped Description */}
                <div className="flex-1 px-5 pt-3 pb-4">
                  <h2
                    className={`font-display text-base font-bold leading-snug ${
                      ag.isActive ? "text-[#14213D]" : "text-[#14213D]/70"
                    }`}
                  >
                    {ag.name}
                  </h2>
                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#14213D]/70">
                    {ag.description}
                  </p>
                </div>

                {/* 4. Divider + Four Stats in a Row */}
                <div className="border-t border-[#E5E5E5] px-5 py-4">
                  <div className="grid grid-cols-4 gap-2 text-center items-start">
                    <div>
                      <p className="text-[11px] font-medium text-[#14213D]/70">
                        Petugas
                      </p>
                      <p className="mt-1 font-mono text-sm font-bold text-[#14213D] tabular-nums">
                        {staffCount}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-medium text-[#14213D]/70">
                        Laporan
                      </p>
                      <p className="mt-1 font-mono text-sm font-bold text-[#14213D] tabular-nums">
                        {agTickets.length}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-medium text-[#14213D]/70">
                        Selesai
                      </p>
                      <p className="mt-1 font-mono text-sm font-bold text-[#2E7D5B] tabular-nums">
                        {done.length}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-medium text-[#14213D]/70 whitespace-nowrap">
                        Tepat waktu
                      </p>
                      <span
                        className={`mt-1 inline-flex items-center justify-center rounded-full px-2 py-0.5 font-mono text-xs font-bold leading-none tabular-nums ${slaPillClasses}`}
                      >
                        {slaPct}%
                      </span>
                    </div>
                  </div>
                </div>

                {/* 5. Footer: Two Side-by-Side Buttons */}
                <div className="grid grid-cols-2 gap-2.5 px-5 pb-5 pt-1">
                  <button
                    type="button"
                    onClick={handleViewAgencyTickets}
                    className="inline-flex h-9 items-center justify-center rounded-lg bg-[#14213D] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#000000] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D] focus-visible:ring-offset-2 cursor-pointer"
                  >
                    Lihat Laporan
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleAgencyActive(ag.id)}
                    className={`inline-flex h-9 items-center justify-center rounded-lg border px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D] focus-visible:ring-offset-2 cursor-pointer ${
                      ag.isActive
                        ? "border-[#E5E5E5] bg-white text-[#14213D] hover:border-[#C0392B] hover:text-[#C0392B]"
                        : "border-[#2E7D5B] bg-white text-[#2E7D5B] hover:bg-[#2E7D5B]/10"
                    }`}
                  >
                    {ag.isActive ? "Nonaktifkan" : "Aktifkan"}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Add Agency Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-agency-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#14213D]/60 p-4 backdrop-blur-xs"
        >
          <form
            onSubmit={handleAdd}
            className="w-full max-w-md rounded-xl border border-[#E5E5E5] bg-white p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2
                id="add-agency-title"
                className="font-display text-lg font-bold text-[#14213D]"
              >
                Tambah Instansi Baru
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Tutup modal tambah instansi"
                className="rounded-lg p-1 text-[#14213D]/70 hover:text-[#14213D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[#14213D]">
                  Kode Instansi *
                </label>
                <input
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="Contoh: DINKES"
                  className="mt-1 h-10 w-full rounded-lg border border-[#E5E5E5] bg-white px-3 font-mono text-xs uppercase text-[#14213D] focus:border-[#14213D] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#14213D]">
                  Nama Lengkap Instansi *
                </label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Dinas Kesehatan"
                  className="mt-1 h-10 w-full rounded-lg border border-[#E5E5E5] bg-white px-3 text-xs text-[#14213D] focus:border-[#14213D] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#14213D]">
                  Nama Singkat
                </label>
                <input
                  value={shortName}
                  onChange={(e) => setShortName(e.target.value)}
                  placeholder="Contoh: Dinkes"
                  className="mt-1 h-10 w-full rounded-lg border border-[#E5E5E5] bg-white px-3 text-xs text-[#14213D] focus:border-[#14213D] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#14213D]">
                  Deskripsi Layanan
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Ringkasan ruang lingkup aduan..."
                  className="mt-1 w-full rounded-lg border border-[#E5E5E5] bg-white p-2.5 text-xs text-[#14213D] focus:border-[#14213D] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="h-9 rounded-lg border border-[#E5E5E5] bg-white px-4 text-xs font-semibold text-[#14213D] hover:bg-[#14213D]/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D] cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="h-9 rounded-lg bg-[#14213D] px-4 text-xs font-semibold text-white hover:bg-[#000000] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D] cursor-pointer"
              >
                Simpan Instansi
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
