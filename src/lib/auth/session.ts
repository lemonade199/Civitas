import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getDefaultPortalForRole } from "@/lib/auth/rbac";
import type { UserRole } from "@/types/database";

export interface AuthenticatedStaff {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  agencyId: string | null;
  agencyName: string | null;
  isActive: boolean;
}

interface ProfileQueryRow {
  id: string;
  full_name: string;
  role: UserRole;
  agency_id: string | null;
  is_active: boolean;
  agencies: { name: string } | { name: string }[] | null;
}

export async function getCurrentStaff(): Promise<AuthenticatedStaff | null> {
  if (!isSupabaseConfigured()) {
    return null;
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return null;
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, full_name, role, agency_id, is_active, agencies(name)")
    .eq("id", user.id)
    .maybeSingle<ProfileQueryRow>();

  if (profileError || !profile || !profile.is_active) {
    return null;
  }

  const agencyRelation = Array.isArray(profile.agencies)
    ? profile.agencies[0]
    : profile.agencies;

  return {
    id: profile.id,
    email: user.email ?? "",
    fullName: profile.full_name,
    role: profile.role,
    agencyId: profile.agency_id,
    agencyName: agencyRelation?.name ?? null,
    isActive: profile.is_active,
  };
}

export async function requireStaff(
  allowedRoles?: UserRole[],
): Promise<AuthenticatedStaff> {
  const staff = await getCurrentStaff();
  if (!staff) {
    redirect(isSupabaseConfigured() ? "/login" : "/login?error=unconfigured");
  }

  if (allowedRoles && !allowedRoles.includes(staff.role)) {
    redirect(getDefaultPortalForRole(staff.role));
  }

  return staff;
}
