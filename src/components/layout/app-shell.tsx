"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import {
  usePathname,
  useSearchParams,
  type ReadonlyURLSearchParams,
} from "next/navigation";
import { logoutAction } from "@/app/login/actions";
import type { AuthenticatedStaff } from "@/lib/auth/session";
import { getDefaultPortalForRole } from "@/lib/auth/rbac";
import { cn } from "@/lib/utils/cn";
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
  LogOut,
  Menu,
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

interface AppShellProps {
  children: React.ReactNode;
  initialStaff: AuthenticatedStaff | null;
}

function isSidebarItemActive(
  itemHref: string,
  pathname: string,
  searchParams: ReadonlyURLSearchParams,
): boolean {
  const [baseHref, rawQuery] = itemHref.split("?");
  if (rawQuery) {
    if (pathname !== baseHref) return false;
    const targetParams = new URLSearchParams(rawQuery);
    return Array.from(targetParams.entries()).every(
      ([k, v]) => searchParams.get(k) === v,
    );
  }
  if (baseHref === "/officer/tickets") {
    return (
      pathname.startsWith("/officer/tickets") &&
      !searchParams.get("status") &&
      !searchParams.get("sla")
    );
  }
  if (baseHref === "/officer" || baseHref === "/admin") {
    return pathname === baseHref;
  }
  return pathname.startsWith(baseHref);
}

function SidebarNavLinks({
  items,
  pathname,
  collapsed,
  mobile = false,
  onNavigate,
}: {
  items: NavItem[];
  pathname: string;
  collapsed: boolean;
  mobile?: boolean;
  onNavigate?: () => void;
}) {
  const searchParams = useSearchParams();

  return (
    <>
      {items.map((item) => {
        const active = isSidebarItemActive(item.href, pathname, searchParams);
        if (mobile) {
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              onClick={onNavigate}
              className={cn(
                "flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                active ? "bg-primary text-white" : "hover:bg-muted",
              )}
            >
              <item.icon className="h-4 w-4" />
              {item.label}
            </Link>
          );
        }
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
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
    </>
  );
}

export function AppShell({ children, initialStaff }: AppShellProps) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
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

  const isAdminSidebar =
    pathname.startsWith("/admin") && initialStaff?.role === "ADMIN";
  const isOfficerSidebar =
    pathname.startsWith("/officer") &&
    (initialStaff?.role === "OFFICER" || initialStaff?.role === "ADMIN");
  const isSidebarLayout = isAdminSidebar || isOfficerSidebar;

  const sidebarItems = isAdminSidebar ? ADMIN_NAV : OFFICER_NAV;
  const portalHref = initialStaff
    ? getDefaultPortalForRole(initialStaff.role)
    : "/login";

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-white focus:shadow-lg"
      >
        Lewati ke konten utama
      </a>
      {!isSidebarLayout ? (
        <>
          <header className="border-b bg-card shadow-sm">
            <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4">
              <Link href="/" className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent text-accent-foreground font-bold">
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

              <nav
                aria-label="Navigasi utama"
                className="hidden lg:flex items-center gap-1"
              >
                {CITIZEN_NAV.map((item) => {
                  const active =
                    item.href === "/"
                      ? pathname === "/"
                      : pathname.startsWith(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium transition-colors",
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

              <div className="hidden lg:flex items-center gap-2">
                {initialStaff ? (
                  <>
                    <Button variant="outline" size="sm" asChild>
                      <Link href={portalHref}>
                        <LayoutDashboard className="h-4 w-4" />
                        {initialStaff.role === "ADMIN"
                          ? "Dashboard Admin"
                          : "Dashboard Petugas"}
                      </Link>
                    </Button>
                    <form action={logoutAction}>
                      <Button type="submit" variant="ghost" size="sm">
                        <LogOut className="h-4 w-4" />
                        Keluar
                      </Button>
                    </form>
                  </>
                ) : (
                  <>
                    <Button variant="outline" size="sm" asChild>
                      <Link href="/login">
                        <LogIn className="h-4 w-4" />
                        Login Staf
                      </Link>
                    </Button>
                    <Button size="sm" asChild>
                      <Link href="/report">Buat Laporan</Link>
                    </Button>
                  </>
                )}
              </div>

              <button
                type="button"
                className="lg:hidden rounded-md p-2 text-foreground hover:bg-muted cursor-pointer"
                onClick={() => setMobileOpen((v) => !v)}
                aria-label="Toggle menu"
                aria-expanded={mobileOpen}
              >
                {mobileOpen ? (
                  <X className="h-5 w-5" />
                ) : (
                  <Menu className="h-5 w-5" />
                )}
              </button>
            </div>

            {mobileOpen && (
              <nav
                aria-label="Navigasi utama mobile"
                className="border-t bg-card px-4 py-3 lg:hidden space-y-1"
              >
                {CITIZEN_NAV.map((item) => {
                  const active =
                    item.href === "/"
                      ? pathname === "/"
                      : pathname.startsWith(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      onClick={() => setMobileOpen(false)}
                      className={cn(
                        "flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                        active
                          ? "bg-primary text-white"
                          : "hover:bg-muted",
                      )}
                    >
                      <item.icon className="h-4 w-4" />
                      {item.label}
                    </Link>
                  );
                })}
                <div className="pt-2 flex gap-2">
                  {initialStaff ? (
                    <>
                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1"
                        asChild
                      >
                        <Link
                          href={portalHref}
                          onClick={() => setMobileOpen(false)}
                        >
                          {initialStaff.role === "ADMIN"
                            ? "Dashboard Admin"
                            : "Dashboard Petugas"}
                        </Link>
                      </Button>
                      <form action={logoutAction} className="flex-1">
                        <Button
                          type="submit"
                          variant="ghost"
                          size="sm"
                          className="w-full"
                        >
                          Keluar
                        </Button>
                      </form>
                    </>
                  ) : (
                    <>
                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1"
                        asChild
                      >
                        <Link
                          href="/login"
                          onClick={() => setMobileOpen(false)}
                        >
                          Login Staf
                        </Link>
                      </Button>
                      <Button size="sm" className="flex-1" asChild>
                        <Link
                          href="/report"
                          onClick={() => setMobileOpen(false)}
                        >
                          Buat Laporan
                        </Link>
                      </Button>
                    </>
                  )}
                </div>
              </nav>
            )}
          </header>

          <main id="main-content" className="flex-1">
            {children}
          </main>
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
                      {isAdminSidebar ? "Admin Portal" : "Officer Portal"}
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

            {initialStaff && !collapsed && (
              <div className="border-b border-white/10 px-3 py-2.5 text-xs">
                <p className="font-semibold text-white truncate">
                  {initialStaff.fullName}
                </p>
                <p className="text-[11px] text-white/70 truncate">
                  {initialStaff.role}
                  {initialStaff.agencyName
                    ? ` • ${initialStaff.agencyName}`
                    : ""}
                </p>
              </div>
            )}

            <nav aria-label="Navigasi portal" className="flex-1 space-y-1 p-2">
              <Suspense fallback={null}>
                <SidebarNavLinks
                  items={sidebarItems}
                  pathname={pathname}
                  collapsed={collapsed}
                />
              </Suspense>
            </nav>

            <div className="border-t border-white/10 p-2 space-y-1">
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
              <form action={logoutAction}>
                <button
                  type="submit"
                  title={collapsed ? "Keluar" : undefined}
                  className={cn(
                    "flex w-full items-center gap-2 rounded-md px-3 py-2 text-xs font-medium text-white/70 hover:bg-white/10 hover:text-white cursor-pointer",
                    collapsed && "justify-center px-2",
                  )}
                >
                  <LogOut className="h-4 w-4 shrink-0" />
                  {!collapsed && <span>Keluar</span>}
                </button>
              </form>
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
                  aria-expanded={mobileOpen}
                >
                  <Menu className="h-5 w-5" />
                </button>
                <span className="font-bold text-primary-deep">
                  CIVITAS {isAdminSidebar ? "ADMIN" : "OFFICER"}
                </span>
              </div>
              <form action={logoutAction}>
                <button
                  type="submit"
                  className="text-xs font-medium text-primary underline cursor-pointer"
                >
                  Keluar
                </button>
              </form>
            </header>

            {mobileOpen && (
              <nav
                aria-label="Navigasi portal mobile"
                className="border-b bg-card p-3 md:hidden space-y-1"
              >
                <Suspense fallback={null}>
                  <SidebarNavLinks
                    items={sidebarItems}
                    pathname={pathname}
                    collapsed={false}
                    mobile
                    onNavigate={() => setMobileOpen(false)}
                  />
                </Suspense>
              </nav>
            )}

            <main
              id="main-content"
              className="flex-1 p-4 sm:p-6 overflow-x-hidden"
            >
              {children}
            </main>
          </div>
        </div>
      )}
    </div>
  );
}
