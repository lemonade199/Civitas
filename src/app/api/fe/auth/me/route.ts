import { createAdminClient } from "@/lib/supabase/admin";
import {
  feError,
  feJson,
  feOptions,
  getBearerStaff,
  mapStaffProfile,
} from "@/lib/server/fe-adapter";

export function OPTIONS(request: Request) {
  return feOptions(request);
}

export async function GET(request: Request) {
  const staff = await getBearerStaff(request);
  if (!staff) {
    return feError("Autentikasi diperlukan.", 401, "UNAUTHORIZED", request);
  }

  const admin = createAdminClient();
  const { data: userRes } = await admin.auth.admin.getUserById(staff.id);
  const title =
    typeof userRes?.user?.user_metadata?.title === "string"
      ? userRes.user.user_metadata.title
      : null;

  return feJson(
    {
      user: mapStaffProfile({
        id: staff.id,
        fullName: staff.fullName,
        email: staff.email,
        role: staff.role,
        agencyId: staff.agencyId,
        isActive: staff.isActive,
        title,
      }),
    },
    200,
    request,
  );
}
