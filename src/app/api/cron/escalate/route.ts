import { NextResponse } from "next/server";
import { runAutomaticEscalation } from "@/lib/server/admin";
import { isSupabaseAdminConfigured } from "@/lib/supabase/env";
import { verifyCronSecret } from "@/lib/validations/admin";

async function handleCronEscalate(request: Request) {
  const noStore = { "Cache-Control": "no-store" };
  const secret = process.env.CRON_SECRET;

  if (!secret || secret.trim().length < 8 || !isSupabaseAdminConfigured()) {
    return NextResponse.json(
      { error: "Layanan scheduler eskalasi belum dikonfigurasi." },
      { status: 503, headers: noStore },
    );
  }

  if (!verifyCronSecret(request.headers.get("authorization"), secret)) {
    return NextResponse.json(
      { error: "Token scheduler tidak valid." },
      { status: 401, headers: noStore },
    );
  }

  const summary = await runAutomaticEscalation(null);
  return NextResponse.json(summary, {
    status: summary.ok ? 200 : 500,
    headers: noStore,
  });
}

export async function GET(request: Request) {
  return handleCronEscalate(request);
}

export async function POST(request: Request) {
  return handleCronEscalate(request);
}
