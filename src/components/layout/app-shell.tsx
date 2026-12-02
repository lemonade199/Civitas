"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCivitas } from "@/context/civitas-context";
import { cn } from "@/lib/utils/cn";
import type { MockRole } from "@/types/civitas";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Building2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FilePlus2,
  FileText,
  Home,
  Inbox,
  LayoutDashboard,
  LogIn,
  Menu,
  RotateCcw,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  Sliders,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const CITIZEN_NAV: NavItem[] = [
  { label: "Beranda", href: "/", icon: Home },
  { label: "Buat Laporan", href: "/report", icon: FilePlus2 },
  { label: "Lacak Laporan", href: "/track", icon: Search },
  { label: "Transparansi", href: "/transparency", icon: BarChart3 },
  { label: "Demo", href: "/demo", icon: Shield },
];

const OFFICER_NAV: NavItem[] = [
  { label: "Dashboard", href: "/officer", icon: LayoutDashboard },
  { label: "Inbox Laporan", href: "/officer/tickets", icon: Inbox },
  {
    label: "Laporan Ditangani",
    href: "/officer/tickets?status=IN_PROGRESS",
    icon: Activity,
  },
  {
    label: "Laporan Terlambat",
    href: "/officer/tickets?sla=OVERDUE",
    icon: AlertTriangle,
  },
  { label: "Statistik Instansi", href: "/transparency", icon: BarChart3 },
  { label: "Profil", href: "/officer/profile", icon: UserCheck },
];

const ADMIN_NAV: NavItem[] = [
  { label: "Dashboard", href: "/admin", icon: LayoutDashboard },
  { label: "Semua Laporan", href: "/admin/tickets", icon: FileText },
  { label: "Monitoring SLA", href: "/admin/sla", icon: Clock },
  { label: "Eskalasi", href: "/admin/escalations", icon: AlertTriangle },
  { label: "Instansi", href: "/admin/agencies", icon: Building2 },
  { label: "Pengguna & Petugas", href: "/admin/users", icon: Users },
  { label: "Aturan Klasifikasi", href: "/admin/triage-rules", icon: Sliders },
  { label: "Audit Logs", href: "/admin/audit-logs", icon: ShieldCheck },
  { label: "Pengaturan Sistem", href: "/admin/settings", icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    role,
    setRole,
    agencies,
    activeOfficerAgencyId,
    setActiveOfficerAgencyId,
    resetDemoData,
  } = useCivitas();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Sync effective shell mode with route prefix if user navigates directly
  const effectiveRole: MockRole = pathname.startsWith("/admin")
    ? "ADMIN"
    : pathname.startsWith("/officer")
      ? "OFFICER"
      : role;

  const isSidebarLayout =
    effectiveRole === "OFFICER" || effectiveRole === "ADMIN";

  const handleRoleSwitch = (nextRole: MockRole) => {
    setRole(nextRole);
    setMobileOpen(false);
    if (nextRole === "CITIZEN") router.push("/");
    if (nextRole === "OFFICER") router.push("/officer");
    if (nextRole === "ADMIN") router.push("/admin");
  };

  const sidebarItems = effectiveRole === "ADMIN" ? ADMIN_NAV : OFFICER_NAV;

  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* Top Mockup Role Switcher Bar */}
      <div className="sticky top-0 z-40 border-b border-white/10 bg-primary-deep text-primary-foreground">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-1.5 text-xs">
          <div className="flex items-center gap-2">
            <Badge variant="accent" className="text-[10px] uppercase tracking-wider">
              Interactive Mockup
            </Badge>
            <span className="hidden sm:inline text-primary-foreground/80">
              Preview Role Switcher (Simulasi Tanpa Login):
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {(["CITIZEN", "OFFICER", "ADMIN"] as MockRole[]).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => handleRoleSwitch(r)}
                className={cn(
                  "rounded px-2.5 py-1 font-medium transition-colors cursor-pointer",
                  effectiveRole === r
                    ? "bg-accent text-accent-foreground"
                    : "bg-white/10 text-primary-foreground/85 hover:bg-white/20",
                )}
              >
                {r === "CITIZEN"
                  ? "Warga (Public)"
                  : r === "OFFICER"
                    ? "Petugas (Officer)"
                    : "Admin"}
              </button>
            ))}
            <button
              type="button"
              onClick={resetDemoData}
              title="Reset data simulasi ke kondisi awal"
              className="ml-1 inline-flex items-center gap-1 rounded bg-white/10 px-2 py-1 text-primary-foreground/85 hover:bg-white/20 cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              <span className="hidden md:inline">Reset Data</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Navigation: Topbar for Citizen, Sidebar for Officer/Admin */}
      {!isSidebarLayout ? (
        <>
          <header className="border-b bg-card shadow-sm">
            <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4">
              <Link href="/" className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-deep text-accent font-bold">
                  C
                </div>
                <div>
                  <span className="block text-base font-bold leading-none tracking-tight text-primary">
                    CIVITAS
                  </span>
                  <span className="block text-[11px] text-muted-foreground">
                    Civic Integrity & Transparency
                  </span>
                </div>
              </Link>

              <nav className="hidden md:flex items-center gap-1">
                {CITIZEN_NAV.map((item) => {
                  const active =
                    item.href === "/"
                      ? pathname === "/"
                      : pathname.startsWith(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                        active
                          ? "bg-primary text-white shadow-sm"
                          : "text-muted-foreground hover:bg-muted hover:text-foreground",
                      )}
                    >
                      <item.icon className="h-4 w-4" />
                      {item.label}
                    </Link>
                  );
                })}
              </nav>

              <div className="hidden md:flex items-center gap-2">
                <Button variant="outline" size="sm" asChild>
                  <Link href="/login">
                    <LogIn className="h-4 w-4" />
                    Login Staf
                  </Link>
                </Button>
                <Button size="sm" asChild>
                  <Link href="/report">Buat Laporan</Link>
                </Button>
              </div>

              <button
                type="button"
                className="md:hidden rounded-md p-2 text-foreground hover:bg-muted cursor-pointer"
                onClick={() => setMobileOpen((v) => !v)}
                aria-label="Toggle menu"
              >
                {mobileOpen ? (
                  <X className="h-5 w-5" />
                ) : (
                  <Menu className="h-5 w-5" />
                )}
              </button>
            </div>

            {mobileOpen && (
              <div className="border-t bg-card px-4 py-3 md:hidden space-y-1">
                {CITIZEN_NAV.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium hover:bg-muted"
                  >
                    <item.icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                ))}
                <div className="pt-2 flex gap-2">
                  <Button variant="outline" size="sm" className="flex-1" asChild>
                    <Link href="/login" onClick={() => setMobileOpen(false)}>
                      Login Staf
                    </Link>
                  </Button>
                  <Button size="sm" className="flex-1" asChild>
                    <Link href="/report" onClick={() => setMobileOpen(false)}>
                      Buat Laporan
                    </Link>
                  </Button>
                </div>
              </div>
            )}
          </header>

          <main className="flex-1">{children}</main>
        </>
      ) : (
        <div className="flex flex-1">
          {/* Desktop Sidebar */}
          <aside
            className={cn(
              "hidden md:flex flex-col border-r border-white/10 bg-primary-deep text-white transition-all duration-200 shrink-0",
              collapsed ? "w-16" : "w-64",
            )}
          >
            <div className="flex h-14 items-center justify-between border-b border-white/10 px-3">
              {!collapsed && (
                <Link href="/" className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-md bg-accent text-accent-foreground text-sm font-bold">
                    C
                  </div>
                  <div className="leading-tight">
                    <span className="block text-sm font-bold text-white">
                      CIVITAS
                    </span>
                    <span className="block text-[10px] uppercase tracking-wider text-white/60">
                      {effectiveRole === "ADMIN"
                        ? "Admin Portal"
                        : "Officer Portal"}
                    </span>
                  </div>
                </Link>
              )}
              <button
                type="button"
                onClick={() => setCollapsed((v) => !v)}
                className="rounded-md p-1.5 text-white/70 hover:bg-white/10 hover:text-white cursor-pointer"
                aria-label="Toggle sidebar"
              >
                {collapsed ? (
                  <ChevronRight className="h-4 w-4" />
                ) : (
                  <ChevronLeft className="h-4 w-4" />
                )}
              </button>
            </div>

            {effectiveRole === "OFFICER" && !collapsed && (
              <div className="border-b border-white/10 p-3">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-white/60 mb-1">
                  Instansi Petugas
                </label>
                <select
                  value={activeOfficerAgencyId}
                  onChange={(e) => setActiveOfficerAgencyId(e.target.value)}
                  className="w-full rounded-md border border-white/20 bg-primary px-2.5 py-1.5 text-xs font-medium text-white"
                >
                  {agencies.map((ag) => (
                    <option key={ag.id} value={ag.id}>
                      {ag.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <nav className="flex-1 space-y-1 p-2">
              {sidebarItems.map((item) => {
                const baseHref = item.href.split("?")[0];
                const active =
                  baseHref === "/officer" || baseHref === "/admin"
                    ? pathname === baseHref
                    : pathname.startsWith(baseHref);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={collapsed ? item.label : undefined}
                    className={cn(
                      "flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                      active
                        ? "bg-white text-primary-deep font-semibold shadow-sm"
                        : "text-white/75 hover:bg-white/10 hover:text-white",
                      collapsed && "justify-center px-2",
                    )}
                  >
                    <item.icon className="h-4 w-4 shrink-0" />
                    {!collapsed && <span>{item.label}</span>}
                  </Link>
                );
              })}
            </nav>

            <div className="border-t border-white/10 p-2">
              <Link
                href="/"
                className={cn(
                  "flex items-center gap-2 rounded-md px-3 py-2 text-xs font-medium text-white/70 hover:bg-white/10 hover:text-white",
                  collapsed && "justify-center px-2",
                )}
              >
                <Home className="h-4 w-4 shrink-0" />
                {!collapsed && <span>Portal Publik</span>}
              </Link>
            </div>
          </aside>

          {/* Mobile Sidebar Header + Drawer */}
          <div className="flex flex-1 flex-col min-w-0">
            <header className="flex h-14 items-center justify-between border-b bg-card px-4 md:hidden">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMobileOpen((v) => !v)}
                  className="rounded-md p-1.5 hover:bg-muted cursor-pointer"
                  aria-label="Menu"
                >
                  <Menu className="h-5 w-5" />
                </button>
                <span className="font-bold text-primary-deep">
                  CIVITAS {effectiveRole}
                </span>
              </div>
              <Link
                href="/"
                className="text-xs font-medium text-primary underline"
              >
                Beranda Publik
              </Link>
            </header>

            {mobileOpen && (
              <div className="border-b bg-card p-3 md:hidden space-y-1">
                {sidebarItems.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium hover:bg-muted"
                  >
                    <item.icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                ))}
              </div>
            )}

            <main className="flex-1 p-4 sm:p-6 overflow-x-hidden">
              {children}
            </main>
          </div>
        </div>
      )}
    </div>
  );
}
