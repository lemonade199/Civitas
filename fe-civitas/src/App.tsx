import { useCallback, useEffect, useState } from "react";
import { CivitasProvider, useCivitas } from "./context/CivitasContext";
import { Navbar } from "./components/Navbar";
import { Footer } from "./components/Footer";
import { SidebarLayout } from "./components/SidebarLayout";
import { ToastContainer } from "./components/ToastContainer";

// Public Portal (8 pages)
import { LandingPage } from "./pages/public/LandingPage";
import { ReportPage } from "./pages/public/ReportPage";
import { ReportSuccessPage } from "./pages/public/ReportSuccessPage";
import { TrackSearchPage } from "./pages/public/TrackSearchPage";
import { TrackDetailPage } from "./pages/public/TrackDetailPage";
import { TransparencyPage } from "./pages/public/TransparencyPage";
import { LoginPage } from "./pages/public/LoginPage";
import { AlurPage } from "./pages/public/AlurPage";

// Officer Portal (4 pages)
import { OfficerDashboardPage } from "./pages/officer/OfficerDashboardPage";
import { OfficerTicketsPage } from "./pages/officer/OfficerTicketsPage";
import { OfficerTicketDetailPage } from "./pages/officer/OfficerTicketDetailPage";
import { OfficerProfilePage } from "./pages/officer/OfficerProfilePage";

// Admin Portal (9 pages)
import { AdminDashboardPage } from "./pages/admin/AdminDashboardPage";
import { AdminTicketsPage } from "./pages/admin/AdminTicketsPage";
import { AdminSlaPage } from "./pages/admin/AdminSlaPage";
import { AdminEscalationsPage } from "./pages/admin/AdminEscalationsPage";
import { AdminAgenciesPage } from "./pages/admin/AdminAgenciesPage";
import { AdminUsersPage } from "./pages/admin/AdminUsersPage";
import { AdminTriageRulesPage } from "./pages/admin/AdminTriageRulesPage";
import { AdminAuditLogsPage } from "./pages/admin/AdminAuditLogsPage";
import { AdminSettingsPage } from "./pages/admin/AdminSettingsPage";

interface ParsedLocation {
  path: string;
  query: Record<string, string>;
  fullPath: string;
}

function parseHashLocation(): ParsedLocation {
  const raw = window.location.hash.replace(/^#/, "") || "/";
  const normalized = raw.startsWith("/") ? raw : `/${raw}`;
  const [rawPath, rawSearch = ""] = normalized.split("?");
  const cleanPath =
    rawPath.length > 1 && rawPath.endsWith("/")
      ? rawPath.slice(0, -1)
      : rawPath || "/";
  const params = new URLSearchParams(rawSearch);
  const query: Record<string, string> = {};
  params.forEach((value, key) => {
    query[key] = value;
  });
  const fullPath = rawSearch ? `${cleanPath}?${rawSearch}` : cleanPath;
  return { path: cleanPath, query, fullPath };
}

function CivitasAppShell() {
  const { role, isAuthenticated, pushToast } = useCivitas();
  const [loc, setLoc] = useState<ParsedLocation>(() => parseHashLocation());

  useEffect(() => {
    const onHashChange = () => {
      setLoc(parseHashLocation());
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  const navigate = useCallback((target: string) => {
    const normalized = target.startsWith("/") ? target : `/${target}`;
    if (window.location.hash !== `#${normalized}`) {
      window.location.hash = `#${normalized}`;
    } else {
      setLoc(parseHashLocation());
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const { path, query, fullPath } = loc;

  // Real RBAC Route Guard enforcement
  useEffect(() => {
    const isAdminRoute = path.startsWith("/admin");
    const isOfficerTicketDetail = path.startsWith("/officer/tickets/");
    const isOfficerOnlyRoute =
      path.startsWith("/officer") && !isOfficerTicketDetail;

    if (isAdminRoute) {
      if (!isAuthenticated) {
        pushToast({
          title: "Autentikasi diperlukan",
          description: "Silakan login menggunakan akun Administrator.",
          variant: "warning",
        });
        navigate(`/login?redirect=${encodeURIComponent(fullPath)}`);
        return;
      }
      if (role !== "ADMIN") {
        pushToast({
          title: "Akses ditolak",
          description: "Halaman ini hanya tersedia untuk Administrator sistem.",
          variant: "error",
        });
        navigate("/officer");
        return;
      }
    }

    if (isOfficerOnlyRoute) {
      if (!isAuthenticated) {
        pushToast({
          title: "Autentikasi diperlukan",
          description: "Silakan login menggunakan akun Petugas instansi.",
          variant: "warning",
        });
        navigate(`/login?redirect=${encodeURIComponent(fullPath)}`);
        return;
      }
      if (role !== "OFFICER") {
        navigate("/admin");
        return;
      }
    }

    if (isOfficerTicketDetail) {
      if (!isAuthenticated) {
        pushToast({
          title: "Autentikasi diperlukan",
          description: "Silakan login sebagai Petugas atau Admin.",
          variant: "warning",
        });
        navigate(`/login?redirect=${encodeURIComponent(fullPath)}`);
        return;
      }
    }

    if (path === "/login" && isAuthenticated) {
      const requested = query.redirect;
      if (
        requested &&
        ((role === "ADMIN" &&
          (requested.startsWith("/admin") ||
            requested.startsWith("/officer/tickets/"))) ||
          (role === "OFFICER" && requested.startsWith("/officer")))
      ) {
        navigate(requested);
      } else {
        navigate(role === "ADMIN" ? "/admin" : "/officer");
      }
    }
  }, [path, fullPath, query.redirect, isAuthenticated, role, navigate, pushToast]);

  const canAccessAdmin = isAuthenticated && role === "ADMIN";
  const canAccessOfficer = isAuthenticated && role === "OFFICER";
  const canInspectTicket =
    isAuthenticated && (role === "OFFICER" || role === "ADMIN");

  const renderPage = () => {
    // Public routes
    if (path === "/") return <LandingPage onNavigate={navigate} />;
    if (path === "/alur") return <AlurPage onNavigate={navigate} />;
    if (path === "/report") return <ReportPage onNavigate={navigate} />;
    if (path === "/report/success")
      return <ReportSuccessPage onNavigate={navigate} />;
    if (path === "/track") return <TrackSearchPage onNavigate={navigate} />;
    if (path.startsWith("/track/")) {
      const code = decodeURIComponent(path.slice("/track/".length));
      return <TrackDetailPage code={code} onNavigate={navigate} />;
    }
    if (path === "/transparency") {
      return (
        <TransparencyPage
          initialAgency={query.agency}
          onNavigate={navigate}
        />
      );
    }
    if (path === "/login") {
      return (
        <LoginPage redirectTo={query.redirect} onNavigate={navigate} />
      );
    }

    // Officer routes (protected)
    if (path === "/officer") {
      return canAccessOfficer ? (
        <OfficerDashboardPage onNavigate={navigate} />
      ) : (
        <LoginPage redirectTo={fullPath} onNavigate={navigate} />
      );
    }
    if (path === "/officer/tickets") {
      return canAccessOfficer ? (
        <OfficerTicketsPage query={query} onNavigate={navigate} />
      ) : (
        <LoginPage redirectTo={fullPath} onNavigate={navigate} />
      );
    }
    if (path.startsWith("/officer/tickets/")) {
      if (!canInspectTicket) {
        return <LoginPage redirectTo={fullPath} onNavigate={navigate} />;
      }
      const ticketId = decodeURIComponent(
        path.slice("/officer/tickets/".length),
      );
      return (
        <OfficerTicketDetailPage ticketId={ticketId} onNavigate={navigate} />
      );
    }
    if (path === "/officer/profile") {
      return canAccessOfficer ? (
        <OfficerProfilePage onNavigate={navigate} />
      ) : (
        <LoginPage redirectTo={fullPath} onNavigate={navigate} />
      );
    }

    // Admin routes (protected)
    if (path.startsWith("/admin")) {
      if (!canAccessAdmin) {
        return <LoginPage redirectTo={fullPath} onNavigate={navigate} />;
      }
      if (path === "/admin") return <AdminDashboardPage onNavigate={navigate} />;
      if (path === "/admin/tickets")
        return <AdminTicketsPage onNavigate={navigate} />;
      if (path === "/admin/sla") return <AdminSlaPage onNavigate={navigate} />;
      if (path === "/admin/escalations")
        return <AdminEscalationsPage onNavigate={navigate} />;
      if (path === "/admin/agencies") return <AdminAgenciesPage />;
      if (path === "/admin/users") return <AdminUsersPage />;
      if (path === "/admin/triage-rules") return <AdminTriageRulesPage />;
      if (path === "/admin/audit-logs")
        return <AdminAuditLogsPage query={query} />;
      if (path === "/admin/settings") return <AdminSettingsPage />;
    }

    // Fallback
    return <LandingPage onNavigate={navigate} />;
  };

  const isAdminLayout =
    canAccessAdmin &&
    (path.startsWith("/admin") || path.startsWith("/officer/tickets/"));

  const isOfficerLayout =
    canAccessOfficer &&
    !isAdminLayout &&
    (path.startsWith("/officer") ||
      (path === "/transparency" && query.mode === "officer"));

  const isLoginLayout =
    !isAdminLayout &&
    !isOfficerLayout &&
    (path === "/login" || path.startsWith("/officer") || path.startsWith("/admin"));

  return (
    <div className="min-h-screen bg-[#F6F8FC] text-[#010038] flex flex-col">
      <div
        key={fullPath}
        aria-hidden="true"
        className="cv-route-bar fixed inset-x-0 top-0 z-50 h-[2.5px] pointer-events-none"
      />
      {isAdminLayout ? (
        <SidebarLayout
          mode="ADMIN"
          currentPath={path}
          currentQuery={query}
          onNavigate={navigate}
        >
          <div key={path} className="cv-page-enter">
            {renderPage()}
          </div>
        </SidebarLayout>
      ) : isOfficerLayout ? (
        <SidebarLayout
          mode="OFFICER"
          currentPath={path}
          currentQuery={query}
          onNavigate={navigate}
        >
          <div key={path} className="cv-page-enter">
            {renderPage()}
          </div>
        </SidebarLayout>
      ) : isLoginLayout ? (
        <main className="flex-1">
          <div key={path} className="cv-page-enter">
            {renderPage()}
          </div>
        </main>
      ) : (
        <>
          <Navbar currentPath={path} onNavigate={navigate} />
          <main
            className={
              path === "/" || path === "/alur"
                ? "flex-1"
                : "flex-1 pt-20"
            }
          >
            <div key={path} className="cv-page-enter">
              {renderPage()}
            </div>
          </main>
          <Footer onNavigate={navigate} />
        </>
      )}

      <ToastContainer />
    </div>
  );
}

export default function App() {
  return (
    <CivitasProvider>
      <CivitasAppShell />
    </CivitasProvider>
  );
}
