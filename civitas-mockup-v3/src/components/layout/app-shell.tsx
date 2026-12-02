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
  ArrowUpRight,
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
import { AccessibilityPanel } from "@/components/shared/accessibility-panel";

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
    <div className="flex min-h-screen flex-col bg-white">
      {/* Mockup role switcher (preview chrome) */}
      <div className="border-b border-border/70 bg-white/90 text-foreground backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs">
          <div className="flex items-center gap-2">
            <Badge variant="accent" className="text-[10px] uppercase tracking-wider">
              Interactive Mockup
            </Badge>
            <span className="hidden text-muted-foreground sm:inline">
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
                  "cursor-pointer rounded-full px-3 py-1 font-medium transition-colors",
                  effectiveRole === r
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "bg-muted text-muted-foreground hover:bg-secondary hover:text-foreground",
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
              className="ml-1 inline-flex cursor-pointer items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
            >
              <RotateCcw className="h-3 w-3" />
              <span className="hidden md:inline">Reset Data</span>
            </button>
          </div>
        </div>
      </div>

      {!isSidebarLayout ? (
        <>
          {/* Floating glass header for citizens */}
          <header className="sticky top-0 z-30 bg-white/75 px-3 pb-2 pt-3 backdrop-blur-md sm:px-6">
            <div className="mx-auto max-w-7xl">
              <div className="mb-2 hidden items-center justify-between px-4 text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground lg:flex">
                <span>CIVITAS · Civic Integrity & Transparency</span>
                <span>Transparansi Publik · Data Simulasi</span>
              </div>

              <div className="flex h-16 items-center justify-between gap-3 rounded-full border border-white/80 bg-white/80 pl-2 pr-2 shadow-[0_12px_40px_-16px_rgba(1,0,56,0.28)] backdrop-blur-xl">
                <Link href="/" className="flex items-center gap-2.5 pl-1">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-deep text-base font-bold text-accent">
                    C
                  </span>
                  <span className="flex flex-col leading-none">
                    <span className="text-[15px] font-bold tracking-tight text-primary-deep">
                      CIVITAS
                    </span>
                    <span className="mt-1 text-[11px] text-muted-foreground">
                      Civic Integrity & Transparency
                    </span>
                  </span>
                </Link>

                <nav className="hdr-desktop hidden items-center gap-1 rounded-full bg-muted/70 p-1 lg:flex">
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
                          "inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium transition-all duration-200",
                          active
                            ? "bg-white text-primary-deep shadow-sm"
                            : "text-muted-foreground hover:bg-white/70 hover:text-foreground",
                        )}
                      >
                        <item.icon className="h-4 w-4" />
                        {item.label}
                      </Link>
                    );
                  })}
                </nav>

                <div className="hdr-desktop hidden items-center gap-2 lg:flex">
                  <Button variant="ghost" size="sm" className="rounded-full" asChild>
                    <Link href="/login">
                      <LogIn className="h-4 w-4" />
                      Login Staf
                    </Link>
                  </Button>
                  <Button size="sm" className="rounded-full pl-4 pr-3" asChild>
                    <Link href="/report">
                      Buat Laporan
                      <ArrowUpRight className="h-4 w-4" />
                    </Link>
                  </Button>
                </div>

                <button
                  type="button"
                  className="hdr-mobile cursor-pointer rounded-full p-2.5 text-foreground hover:bg-muted lg:hidden"
                  onClick={() => setMobileOpen((v) => !v)}
                  aria-label="Toggle menu"
                >
                  {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
                </button>
              </div>

              {mobileOpen && (
                <div className="hdr-drawer mt-2 space-y-1 rounded-3xl border bg-white p-3 shadow-xl lg:hidden">
                  {CITIZEN_NAV.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-muted"
                    >
                      <item.icon className="h-4 w-4" />
                      {item.label}
                    </Link>
                  ))}
                  <div className="flex gap-2 pt-2">
                    <Button variant="outline" size="sm" className="flex-1 rounded-full" asChild>
                      <Link href="/login" onClick={() => setMobileOpen(false)}>
                        Login Staf
                      </Link>
                    </Button>
                    <Button size="sm" className="flex-1 rounded-full" asChild>
                      <Link href="/report" onClick={() => setMobileOpen(false)}>
                        Buat Laporan
                      </Link>
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </header>

          <main className="flex-1">{children}</main>
        </>
      ) : (
        <div className="flex flex-1">
          {/* Desktop sidebar (white) */}
          <aside
            className={cn(
              "hidden shrink-0 flex-col border-r bg-white transition-all duration-200 md:flex",
              collapsed ? "w-16" : "w-64",
            )}
          >
            <div className="flex h-16 items-center justify-between border-b px-3">
              {!collapsed && (
                <Link href="/" className="flex items-center gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary-deep text-sm font-bold text-accent">
                    C
                  </div>
                  <div className="leading-tight">
                    <span className="block text-sm font-bold text-primary-deep">
                      CIVITAS
                    </span>
                    <span className="block text-[10px] uppercase tracking-wider text-muted-foreground">
                      {effectiveRole === "ADMIN" ? "Admin Portal" : "Officer Portal"}
                    </span>
                  </div>
                </Link>
              )}
              <button
                type="button"
                onClick={() => setCollapsed((v) => !v)}
                className="cursor-pointer rounded-full p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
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
              <div className="border-b p-3">
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Instansi Petugas
                </label>
                <select
                  value={activeOfficerAgencyId}
                  onChange={(e) => setActiveOfficerAgencyId(e.target.value)}
                  className="w-full rounded-xl border bg-muted px-2.5 py-2 text-xs font-medium"
                >
                  {agencies.map((ag) => (
                    <option key={ag.id} value={ag.id}>
                      {ag.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <nav className="flex-1 space-y-1 p-3">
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
                      "flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200",
                      active
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground",
                      collapsed && "justify-center px-2",
                    )}
                  >
                    <item.icon className="h-4 w-4 shrink-0" />
                    {!collapsed && <span>{item.label}</span>}
                  </Link>
                );
              })}
            </nav>

            <div className="border-t p-3">
              <Link
                href="/"
                className={cn(
                  "flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground",
                  collapsed && "justify-center px-2",
                )}
              >
                <Home className="h-4 w-4 shrink-0" />
                {!collapsed && <span>Portal Publik</span>}
              </Link>
            </div>
          </aside>

          <div className="flex min-w-0 flex-1 flex-col">
            {/* Mobile header + drawer */}
            <header className="flex h-14 items-center justify-between border-b bg-white px-4 md:hidden">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMobileOpen((v) => !v)}
                  className="cursor-pointer rounded-full p-1.5 hover:bg-muted"
                  aria-label="Menu"
                >
                  <Menu className="h-5 w-5" />
                </button>
                <span className="font-bold text-primary-deep">CIVITAS {effectiveRole}</span>
              </div>
              <Link href="/" className="text-xs font-medium text-primary underline">
                Beranda Publik
              </Link>
            </header>

            {mobileOpen && (
              <div className="space-y-1 border-b bg-white p-3 md:hidden">
                {sidebarItems.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium hover:bg-muted"
                  >
                    <item.icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                ))}
              </div>
            )}

            <main className="flex-1 overflow-x-hidden p-4 sm:p-6">{children}</main>
          </div>
        </div>
      )}

      <AccessibilityPanel />
    </div>
  );
}
