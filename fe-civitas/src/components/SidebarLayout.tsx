import React, { useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  Bell,
  Building2,
  Clock,
  FileText,
  Globe,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShieldCheck,
  Sliders,
  UserCircle,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { useCivitas } from "../context/CivitasContext";
import { getSlaMetrics } from "../lib/sla";

interface SidebarLayoutProps {
  mode: "OFFICER" | "ADMIN";
  currentPath: string;
  currentQuery: Record<string, string>;
  onNavigate: (path: string) => void;
  children: React.ReactNode;
}

interface MenuItem {
  label: string;
  path: string;
  matchQuery?: Record<string, string>;
  icon: typeof LayoutDashboard;
}

const OFFICER_MENU: MenuItem[] = [
  { label: "Dashboard", path: "/officer", icon: LayoutDashboard },
  { label: "Inbox Laporan", path: "/officer/tickets", icon: Inbox },
  {
    label: "Laporan Ditangani",
    path: "/officer/tickets?status=IN_PROGRESS",
    matchQuery: { status: "IN_PROGRESS" },
    icon: Wrench,
  },
  {
    label: "Laporan Terlambat",
    path: "/officer/tickets?sla=OVERDUE",
    matchQuery: { sla: "OVERDUE" },
    icon: AlertTriangle,
  },
  {
    label: "Statistik Instansi",
    path: "/transparency?mode=officer",
    matchQuery: { mode: "officer" },
    icon: BarChart3,
  },
  { label: "Profil", path: "/officer/profile", icon: UserCircle },
];

const ADMIN_MENU: MenuItem[] = [
  { label: "Dashboard", path: "/admin", icon: LayoutDashboard },
  { label: "Semua Laporan", path: "/admin/tickets", icon: FileText },
  { label: "Monitoring SLA", path: "/admin/sla", icon: Clock },
  { label: "Eskalasi", path: "/admin/escalations", icon: AlertTriangle },
  { label: "Instansi", path: "/admin/agencies", icon: Building2 },
  { label: "Pengguna & Petugas", path: "/admin/users", icon: Users },
  { label: "Aturan Klasifikasi", path: "/admin/triage-rules", icon: Sliders },
  { label: "Audit Logs", path: "/admin/audit-logs", icon: ShieldCheck },
  { label: "Pengaturan Sistem", path: "/admin/settings", icon: Settings },
];

export function SidebarLayout({
  mode,
  currentPath,
  currentQuery,
  onNavigate,
  children,
}: SidebarLayoutProps) {
  const {
    currentUser,
    tickets,
    settings,
    nowMs,
    activeOfficerAgencyId,
    getAgencyById,
    logout,
  } = useCivitas();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const items = mode === "OFFICER" ? OFFICER_MENU : ADMIN_MENU;
  const activeAgency = getAgencyById(activeOfficerAgencyId);

  const overdueAlertsCount = tickets.filter((t) => {
    if (mode === "OFFICER" && t.agencyId !== activeOfficerAgencyId) return false;
    return getSlaMetrics(t, settings.slaMethod, nowMs).health === "OVERDUE";
  }).length;

  const isMenuActive = (item: MenuItem) => {
    const basePath = item.path.split("?")[0];
    if (item.matchQuery) {
      if (currentPath !== basePath) return false;
      return Object.entries(item.matchQuery).every(
        ([k, v]) => currentQuery[k] === v,
      );
    }
    if (basePath === "/officer/tickets") {
      return (
        (currentPath === "/officer/tickets" &&
          !currentQuery.status &&
          !currentQuery.sla) ||
        currentPath.startsWith("/officer/tickets/")
      );
    }
    if (basePath === "/officer" || basePath === "/admin") {
      return currentPath === basePath;
    }
    return currentPath === basePath || currentPath.startsWith(`${basePath}/`);
  };

  const activeItemLabel =
    items.find((item) => isMenuActive(item))?.label ||
    (mode === "ADMIN" ? "Dashboard Admin" : "Dashboard Petugas");

  const handleLogout = () => {
    setMobileOpen(false);
    logout();
    onNavigate("/login");
  };

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex h-full flex-col bg-white">
      {/* Branded Header Block */}
      <div className="flex h-15 items-center justify-between bg-gradient-to-r from-[#010038] to-[#293A80] px-4 text-white">
        <button
          type="button"
          onClick={() => {
            setMobileOpen(false);
            onNavigate(mode === "OFFICER" ? "/officer" : "/admin");
          }}
          className="inline-flex items-center gap-2.5 font-display text-base font-extrabold tracking-tight text-white whitespace-nowrap overflow-hidden cursor-pointer"
        >
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FCA311] text-[#14213D] shadow-xs">
            <ShieldCheck className="h-4.5 w-4.5" aria-hidden="true" />
          </span>
          {(!collapsed || isMobile) && (
            <span className="flex items-baseline gap-1.5">
              <span>CIVITAS</span>
              <span className="text-[11px] font-medium text-[#C6D4F0]">
                {mode === "OFFICER" ? "Petugas" : "Admin"}
              </span>
            </span>
          )}
        </button>

        {isMobile && (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Tutup menu sidebar"
            className="rounded-lg p-1.5 text-white/80 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Assigned Agency Info for Officer (Bound to Authenticated Account) */}
      {mode === "OFFICER" && (!collapsed || isMobile) && activeAgency && (
        <div className="border-b border-[#EDF1F8] bg-[#FAFBFD] px-4 py-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5A6582]">
            Instansi Penugasan
          </p>
          <div className="mt-1.5 flex items-center gap-2">
            <span className="inline-flex rounded bg-[#14213D] px-2 py-0.5 font-mono text-[11px] font-bold text-white">
              {activeAgency.code}
            </span>
            <span className="truncate text-xs font-bold text-[#010038]">
              {activeAgency.shortName}
            </span>
          </div>
        </div>
      )}

      {/* Navigation List */}
      <nav
        aria-label="Menu portal staf"
        className="flex-1 overflow-y-auto py-4 space-y-1"
      >
        {items.map((item) => {
          const active = isMenuActive(item);
          const Icon = item.icon;
          return (
            <button
              key={item.path}
              type="button"
              title={collapsed && !isMobile ? item.label : undefined}
              onClick={() => {
                setMobileOpen(false);
                onNavigate(item.path);
              }}
              className={`flex min-h-[42px] w-full items-center gap-3 border-l-[3px] px-4 py-2 text-left text-sm transition-colors cursor-pointer ${
                active
                  ? "border-[#FCA311] bg-[#F4F7FC] font-bold text-[#010038]"
                  : "border-transparent font-medium text-[#5A6582] hover:bg-[#FAFBFD] hover:text-[#010038]"
              } ${collapsed && !isMobile ? "justify-center px-2" : ""}`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  active ? "text-[#14213D]" : "text-[#7A86A3]"
                }`}
                aria-hidden="true"
              />
              {(!collapsed || isMobile) && (
                <span className="truncate">{item.label}</span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom Utility Actions: Public Portal & Logout */}
      <div className="border-t border-[#EDF1F8] p-3 space-y-1">
        <button
          type="button"
          title={collapsed && !isMobile ? "Portal Publik" : undefined}
          onClick={() => {
            setMobileOpen(false);
            onNavigate("/");
          }}
          className={`flex min-h-[38px] w-full items-center gap-2.5 rounded-lg px-3 py-1.5 text-xs font-medium text-[#4C5775] transition-colors hover:bg-[#F4F7FC] hover:text-[#010038] cursor-pointer ${
            collapsed && !isMobile ? "justify-center px-2" : ""
          }`}
        >
          <Globe className="h-4 w-4 shrink-0 text-[#5A6582]" aria-hidden="true" />
          {(!collapsed || isMobile) && <span className="truncate">Portal Publik</span>}
        </button>
        <button
          type="button"
          title={collapsed && !isMobile ? "Keluar" : undefined}
          onClick={handleLogout}
          className={`flex min-h-[38px] w-full items-center gap-2.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-[#C0392B] transition-colors hover:bg-[#C0392B]/8 cursor-pointer ${
            collapsed && !isMobile ? "justify-center px-2" : ""
          }`}
        >
          <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
          {(!collapsed || isMobile) && <span className="truncate">Keluar</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F5F7FB]">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 border-r border-[#E5ECF6] bg-white transition-[width] duration-150 ${
          collapsed ? "w-[74px]" : "w-[256px]"
        }`}
      >
        <div className="sticky top-0 h-screen">
          {renderSidebarContent(false)}
        </div>
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#010038]/50 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-[272px] max-w-[85vw] bg-white shadow-xl">
            {renderSidebarContent(true)}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Clean White Workspace Top Bar */}
        <header className="sticky top-0 z-30 flex h-15 items-center justify-between gap-4 border-b border-[#E5ECF6] bg-white px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Buka menu navigasi"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#DCE3F1] text-[#010038] lg:hidden cursor-pointer"
            >
              <Menu className="h-4.5 w-4.5" />
            </button>

            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              aria-label={collapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
              className="hidden lg:inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#5A6582] hover:bg-[#F5F7FB] hover:text-[#010038] cursor-pointer"
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4.5 w-4.5" />
              ) : (
                <PanelLeftClose className="h-4.5 w-4.5" />
              )}
            </button>

            <div className="min-w-0">
              <p className="truncate font-display text-sm font-bold text-[#010038]">
                {activeItemLabel}
              </p>
              <p className="hidden truncate text-[11px] text-[#64748B] sm:block">
                {mode === "ADMIN"
                  ? "Portal Pengawasan & Tata Kelola CIVITAS"
                  : `Portal Operasional · ${activeAgency?.name || "Instansi"}`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() =>
                onNavigate(
                  mode === "ADMIN"
                    ? "/admin/escalations"
                    : "/officer/tickets?sla=OVERDUE",
                )
              }
              title="Peringatan SLA Overdue"
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5ECF6] bg-[#FAFBFD] text-[#4C5775] hover:border-[#C7D6EE] hover:text-[#010038] cursor-pointer"
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
              {overdueAlertsCount > 0 && (
                <span className="absolute -right-1 -top-1 inline-flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-[#C0392B] px-1 font-mono text-[10px] font-bold text-white tabular-nums">
                  {overdueAlertsCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() =>
                onNavigate(
                  mode === "ADMIN" ? "/admin/settings" : "/officer/profile",
                )
              }
              className="inline-flex items-center gap-2.5 rounded-lg border border-[#E5ECF6] bg-[#FAFBFD] py-1 pl-1.5 pr-3 hover:border-[#C7D6EE] cursor-pointer"
            >
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#14213D] font-display text-xs font-bold text-white">
                {currentUser?.name
                  .split(" ")
                  .slice(0, 2)
                  .map((w) => w[0])
                  .join("") || "ST"}
              </span>
              <span className="hidden text-left sm:block">
                <span className="block text-xs font-semibold leading-tight text-[#010038]">
                  {currentUser?.name || "Staf CIVITAS"}
                </span>
                <span className="block text-[10px] text-[#64748B]">
                  {mode === "ADMIN" ? "Administrator" : activeAgency?.code}
                </span>
              </span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              title="Keluar dari sesi staf"
              aria-label="Keluar dari sesi staf"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5ECF6] bg-[#FAFBFD] text-[#C0392B] hover:border-[#C0392B]/40 hover:bg-[#C0392B]/5 cursor-pointer"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
