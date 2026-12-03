import type { UserRole } from "@/types/database";

export type StaffSessionInfo = {
  role: UserRole;
  isActive: boolean;
  agencyId: string | null;
};

export type RouteAccessDecision =
  | { allow: true }
  | { allow: false; redirectTo: string };

export function getDefaultPortalForRole(role: UserRole): "/admin" | "/officer" {
  return role === "ADMIN" ? "/admin" : "/officer";
}

function matchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function sanitizeRedirectPath(
  nextPath: string | null | undefined,
  role: UserRole,
): string {
  const fallback = getDefaultPortalForRole(role);
  if (!nextPath) return fallback;

  const trimmed = nextPath.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\") ||
    trimmed.includes("://") ||
    /[\r\n\t\0]/.test(trimmed)
  ) {
    return fallback;
  }

  let parsedPath = trimmed;
  try {
    parsedPath = new URL(trimmed, "http://localhost").pathname;
  } catch {
    return fallback;
  }

  if (matchesPrefix(parsedPath, "/login")) {
    return fallback;
  }

  if (role === "OFFICER" && matchesPrefix(parsedPath, "/admin")) {
    return "/officer";
  }

  return trimmed;
}

export function evaluateRouteAccess(
  pathname: string,
  staff: StaffSessionInfo | null,
  supabaseConfigured: boolean,
): RouteAccessDecision {
  const isAdminRoute = matchesPrefix(pathname, "/admin");
  const isOfficerRoute = matchesPrefix(pathname, "/officer");

  if (isAdminRoute || isOfficerRoute) {
    if (!supabaseConfigured) {
      return { allow: false, redirectTo: "/login?error=unconfigured" };
    }
    if (!staff) {
      return {
        allow: false,
        redirectTo: `/login?next=${encodeURIComponent(pathname)}`,
      };
    }
    if (!staff.isActive) {
      return { allow: false, redirectTo: "/login?error=inactive" };
    }
    if (isAdminRoute && staff.role !== "ADMIN") {
      return { allow: false, redirectTo: "/officer" };
    }
    if (
      isOfficerRoute &&
      staff.role !== "OFFICER" &&
      staff.role !== "ADMIN"
    ) {
      return { allow: false, redirectTo: "/login?error=unauthorized" };
    }
    return { allow: true };
  }

  if (pathname === "/login" && staff?.isActive) {
    return { allow: false, redirectTo: getDefaultPortalForRole(staff.role) };
  }

  return { allow: true };
}
