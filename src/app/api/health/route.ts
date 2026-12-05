import { NextResponse } from "next/server";
import { isDemoModeEnabled } from "@/lib/demo/config";
import { isCronConfigured } from "@/lib/server/admin";
import {
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "@/lib/supabase/env";

export async function GET() {
  return NextResponse.json(
    {
      status: "ok",
      app: "civitas",
      configured: {
        supabase: isSupabaseConfigured(),
        admin: isSupabaseAdminConfigured(),
        cron: isCronConfigured(),
        demoMode: isDemoModeEnabled(),
      },
      timestamp: new Date().toISOString(),
    },
    {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    },
  );
}
