import { NextResponse } from "next/server";
import { runAutomaticEscalation } from "@/lib/server/admin";
import { checkDistributedRateLimit } from "@/lib/server/rate-limit-distributed";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured } from "@/lib/supabase/env";
import { verifyCronSecret } from "@/lib/validations/admin";

async function handleCronEscalate(request: Request) {
  const noStore = { "Cache-Control": "no-store" };
  const rate = await checkDistributedRateLimit("cron:escalate", request, 10);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Terlalu banyak permintaan scheduler." },
      {
        status: 429,
        headers: {
          ...noStore,
          "Retry-After": String(rate.retryAfterSeconds),
        },
      },
    );
  }

  const secret = process.env.CRON_SECRET;

  if (!secret || secret.trim().length < 32 || !isSupabaseAdminConfigured()) {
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

  try {
    await createAdminClient().rpc("prune_expired_rate_limits", {
      p_older_than_seconds: 300,
      p_batch_size: 5000,
    });
  } catch {
    // non-fatal if migration 0008 is not yet applied
  }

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
