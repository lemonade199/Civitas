import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseConfigured } from "./env";
import { evaluateRouteAccess, type StaffSessionInfo } from "@/lib/auth/rbac";
import type { UserRole } from "@/types/database";

function needsStaffCheck(pathname: string): boolean {
  return (
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    pathname === "/officer" ||
    pathname.startsWith("/officer/") ||
    pathname === "/login"
  );
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const configured = isSupabaseConfigured();
  const pathname = request.nextUrl.pathname;

  if (
    pathname === "/api/reports" ||
    pathname.startsWith("/api/reports/") ||
    pathname === "/api/cron" ||
    pathname.startsWith("/api/cron/")
  ) {
    return supabaseResponse;
  }

  if (!configured) {
    const decision = evaluateRouteAccess(pathname, null, false);
    if (!decision.allow) {
      return NextResponse.redirect(new URL(decision.redirectTo, request.url));
    }
    return supabaseResponse;
  }

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // Refresh auth session if expired
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!needsStaffCheck(pathname)) {
    return supabaseResponse;
  }

  let staffInfo: StaffSessionInfo | null = null;
  let profileLookupFailed = false;
  if (user) {
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role, is_active, agency_id")
      .eq("id", user.id)
      .maybeSingle<{
        role: UserRole;
        is_active: boolean;
        agency_id: string | null;
      }>();

    if (profileError) {
      profileLookupFailed = true;
    } else if (profile) {
      staffInfo = {
        role: profile.role,
        isActive: profile.is_active,
        agencyId: profile.agency_id,
      };
    }
  }

  const decision = evaluateRouteAccess(pathname, staffInfo, true);
  if (!decision.allow) {
    if (user && !profileLookupFailed && (!staffInfo || !staffInfo.isActive)) {
      await supabase.auth.signOut();
    }
    const redirectResponse = NextResponse.redirect(
      new URL(decision.redirectTo, request.url),
    );
    supabaseResponse.cookies.getAll().forEach((cookie) => {
      redirectResponse.cookies.set(cookie);
    });
    return redirectResponse;
  }

  return supabaseResponse;
}
