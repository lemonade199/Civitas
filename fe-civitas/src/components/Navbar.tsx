import { useEffect, useState } from "react";
import { LayoutDashboard, Menu, X } from "lucide-react";
import { useCivitas } from "../context/CivitasContext";
import { CivitasLogo } from "./CivitasLogo";

interface NavbarProps {
  currentPath: string;
  onNavigate: (path: string) => void;
}

const PUBLIC_NAV = [
  { label: "Beranda", path: "/" },
  { label: "Alur 3D", path: "/alur" },
  { label: "Lacak Laporan", path: "/track" },
  { label: "Transparansi", path: "/transparency" },
];

export function Navbar({ currentPath, onNavigate }: NavbarProps) {
  const { isAuthenticated, role } = useCivitas();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  const handleNav = (path: string) => {
    setMobileOpen(false);
    onNavigate(path);
  };

  const isActive = (path: string) => {
    if (path === "/") return currentPath === "/";
    return currentPath === path || currentPath.startsWith(`${path}/`);
  };

  const staffPortalPath = role === "ADMIN" ? "/admin" : "/officer";
  const staffPortalLabel =
    role === "ADMIN" ? "Portal Admin" : "Portal Petugas";

  return (
    <header className="fixed top-3 inset-x-0 z-40 px-4 sm:px-6 pointer-events-none">
      <div className="pointer-events-auto mx-auto flex w-full max-w-4xl items-center justify-between gap-3 rounded-full bg-[#111318]/95 p-1.5 shadow-[0_14px_34px_-6px_rgba(1,0,56,0.32)] ring-1 ring-white/10 backdrop-blur-md">
        {/* Brand Circle */}
        <button
          type="button"
          onClick={() => handleNav("/")}
          title="CIVITAS — Beranda"
          aria-label="CIVITAS — Beranda"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white shadow-xs transition-transform hover:scale-[1.03] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#111318]"
        >
          <CivitasLogo size={32} className="rounded-full" />
        </button>

        {/* Center Nav Links */}
        <nav aria-label="Navigasi warga" className="hidden lg:flex items-center gap-6 px-2">
          {PUBLIC_NAV.map((item) => {
            const active = isActive(item.path);
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => handleNav(item.path)}
                aria-current={active ? "page" : undefined}
                className={`relative rounded-full py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#111318] ${
                  active
                    ? "text-white font-semibold"
                    : "text-white/70 hover:text-white"
                }`}
              >
                {item.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute left-1/2 -bottom-0.5 h-1 w-1 -translate-x-1/2 rounded-full bg-[#FCA311]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Right Actions */}
        <div className="flex items-center gap-2 shrink-0">
          {isAuthenticated ? (
            <button
              type="button"
              onClick={() => handleNav(staffPortalPath)}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium text-white/80 transition-colors hover:bg-white/10 hover:text-white whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#111318]"
            >
              <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
              {staffPortalLabel}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleNav("/login")}
              className="hidden sm:inline-flex items-center rounded-full px-3.5 py-2 text-sm font-medium text-white/75 transition-colors hover:bg-white/10 hover:text-white whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#111318]"
            >
              Login Staf
            </button>
          )}
          <button
            type="button"
            onClick={() => handleNav("/report")}
            className="hidden sm:inline-flex items-center justify-center rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-[#111318] shadow-xs transition-colors hover:bg-[#EEF2F9] whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#111318]"
          >
            Buat Laporan
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? "Tutup menu" : "Buka menu"}
            aria-expanded={mobileOpen}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 lg:hidden cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#111318]"
          >
            {mobileOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <>
          <div
            aria-hidden="true"
            onClick={() => setMobileOpen(false)}
            className="pointer-events-auto fixed inset-0 -z-10 bg-black/20 backdrop-blur-[1px] lg:hidden"
          />
          <div className="pointer-events-auto mx-auto mt-2 w-full max-w-4xl rounded-2xl bg-[#111318]/95 p-3 shadow-xl ring-1 ring-white/10 backdrop-blur-md lg:hidden">
          <div className="flex flex-col gap-1">
            {PUBLIC_NAV.map((item) => {
              const active = isActive(item.path);
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => handleNav(item.path)}
                  className={`flex min-h-[44px] items-center rounded-xl px-3.5 text-left text-sm font-medium cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                    active
                      ? "bg-white/12 text-white font-semibold"
                      : "text-white/75 hover:bg-white/8 hover:text-white"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
            <div className="mt-2 grid grid-cols-2 gap-2 border-t border-white/10 pt-3">
              <button
                type="button"
                onClick={() => handleNav(isAuthenticated ? staffPortalPath : "/login")}
                className="flex min-h-[44px] items-center justify-center rounded-full border border-white/20 text-sm font-semibold text-white hover:bg-white/10 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                {isAuthenticated ? staffPortalLabel : "Login Staf"}
              </button>
              <button
                type="button"
                onClick={() => handleNav("/report")}
                className="flex min-h-[44px] items-center justify-center rounded-full bg-white text-sm font-semibold text-[#111318] hover:bg-[#EEF2F9] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                Buat Laporan
              </button>
            </div>
          </div>
          </div>
        </>
      )}
    </header>
  );
}
