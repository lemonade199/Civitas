import { useState } from "react";
import { LayoutDashboard, Menu, X } from "lucide-react";
import { useCivitas } from "../context/CivitasContext";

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
    <header className="sticky top-0 z-40 border-b border-[#DCE3F1] bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
        {/* Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNav("/")}
          className="inline-flex items-center gap-2.5 rounded-md font-display text-lg font-extrabold tracking-tight text-[#010038] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D] focus-visible:ring-offset-2"
        >
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#010038] text-[#F39422]">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M12 2L4 5.5V11.5C4 16.8 7.4 21.4 12 22.8C16.6 21.4 20 16.8 20 11.5V5.5L12 2Z"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              <path
                d="M9 12.2L11.2 14.4L15.6 9.8"
                stroke="#FFFFFF"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          CIVITAS
        </button>

        {/* Center Nav Links */}
        <nav aria-label="Navigasi warga" className="hidden lg:flex items-center gap-6">
          {PUBLIC_NAV.map((item) => {
            const active = isActive(item.path);
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => handleNav(item.path)}
                className={`relative rounded py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D] focus-visible:ring-offset-2 ${
                  active
                    ? "text-[#010038] font-semibold"
                    : "text-[#4C5775] hover:text-[#293A80]"
                }`}
              >
                {item.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[21px] h-[2px] bg-[#F39422]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Right Actions */}
        <div className="flex items-center gap-2.5 shrink-0">
          {isAuthenticated ? (
            <button
              type="button"
              onClick={() => handleNav(staffPortalPath)}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-[#DCE3F1] bg-[#F6F8FC] px-3 py-2 text-sm font-semibold text-[#14213D] transition-colors hover:border-[#14213D] hover:bg-white whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D] focus-visible:ring-offset-2"
            >
              <LayoutDashboard className="h-4 w-4 text-[#14213D]" aria-hidden="true" />
              {staffPortalLabel}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleNav("/login")}
              className="hidden sm:inline-flex items-center rounded-lg px-3 py-2 text-sm font-medium text-[#293A80] transition-colors hover:bg-[#F6F8FC] hover:text-[#010038] whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D] focus-visible:ring-offset-2"
            >
              Login Staf
            </button>
          )}
          <button
            type="button"
            onClick={() => handleNav("/report")}
            className="hidden sm:inline-flex items-center rounded-lg bg-[#FCA311] px-4 py-2 text-sm font-semibold text-[#14213D] transition-colors hover:bg-[#FCA311]/90 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D] focus-visible:ring-offset-2"
          >
            Buat Laporan
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? "Tutup menu" : "Buka menu"}
            aria-expanded={mobileOpen}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#DCE3F1] text-[#010038] lg:hidden cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D] focus-visible:ring-offset-2"
          >
            {mobileOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-[#DCE3F1] bg-white px-4 py-4 lg:hidden">
          <div className="flex flex-col gap-1">
            {PUBLIC_NAV.map((item) => {
              const active = isActive(item.path);
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => handleNav(item.path)}
                  className={`flex min-h-[44px] items-center rounded-lg px-3 text-left text-sm font-medium cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D] focus-visible:ring-offset-2 ${
                    active
                      ? "bg-[#293A80]/8 text-[#010038] font-semibold"
                      : "text-[#4C5775] hover:bg-[#F6F8FC]"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
            <div className="mt-2 grid grid-cols-2 gap-2 border-t border-[#EDF1F8] pt-3">
              <button
                type="button"
                onClick={() => handleNav(isAuthenticated ? staffPortalPath : "/login")}
                className="flex min-h-[44px] items-center justify-center rounded-lg border border-[#DCE3F1] text-sm font-semibold text-[#293A80] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D] focus-visible:ring-offset-2"
              >
                {isAuthenticated ? staffPortalLabel : "Login Staf"}
              </button>
              <button
                type="button"
                onClick={() => handleNav("/report")}
                className="flex min-h-[44px] items-center justify-center rounded-lg bg-[#FCA311] text-sm font-semibold text-[#14213D] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D] focus-visible:ring-offset-2"
              >
                Buat Laporan
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
