import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildCorsHeaders, feOptions, getBearerStaff } from "@/lib/server/fe-adapter";

export function OPTIONS(request: Request) {
  return feOptions(request);
}

export async function POST(request: Request) {
  const staff = await getBearerStaff(request);
  if (staff) {
    const authHeader = request.headers.get("authorization") ?? "";
    const token = authHeader.replace(/^Bearer\s+/i, "").trim();
    if (token) {
      const admin = createAdminClient();
      await admin.auth.admin.signOut(token, "local").catch(() => undefined);
    }
  }

  return new NextResponse(null, {
    status: 204,
    headers: buildCorsHeaders(request),
  });
}
