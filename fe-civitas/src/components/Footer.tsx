import { CivitasLogo } from "./CivitasLogo";

interface FooterProps {
  onNavigate: (path: string) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="border-t border-[#293A80]/40 bg-[#010038] text-white">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <CivitasLogo size={36} variant="light" />
            <div className="space-y-0.5">
              <p className="font-display text-base font-extrabold tracking-tight text-white">
                CIVITAS
              </p>
              <p className="text-xs text-[#C6D4F0]">
                Civic Integrity &amp; Transparency System
              </p>
            </div>
          </div>

          <nav
            aria-label="Navigasi footer"
            className="flex flex-wrap gap-x-6 gap-y-2 text-xs font-medium text-[#D8E2F6]"
          >
            <button
              type="button"
              onClick={() => onNavigate("/report")}
              className="hover:text-white hover:underline cursor-pointer"
            >
              Buat Laporan
            </button>
            <button
              type="button"
              onClick={() => onNavigate("/alur")}
              className="hover:text-white hover:underline cursor-pointer"
            >
              Alur 3D
            </button>
            <button
              type="button"
              onClick={() => onNavigate("/track")}
              className="hover:text-white hover:underline cursor-pointer"
            >
              Lacak Laporan
            </button>
            <button
              type="button"
              onClick={() => onNavigate("/transparency")}
              className="hover:text-white hover:underline cursor-pointer"
            >
              Transparansi
            </button>
            <button
              type="button"
              onClick={() => onNavigate("/login")}
              className="hover:text-white hover:underline cursor-pointer"
            >
              Login Staf
            </button>
          </nav>
        </div>

        <div className="mt-6 border-t border-white/10 pt-5 text-xs text-[#9FB3DC]">
          © 2026 CIVITAS — Membangun Transparansi, Memberdayakan Warga.
        </div>
      </div>
    </footer>
  );
}
