import { createClient } from "@supabase/supabase-js";
import { getSupabasePublicEnv, isSupabaseConfigured } from "@/lib/supabase/env";
import { checkDistributedRateLimit } from "@/lib/server/rate-limit-distributed";
import { feError, feJson, feOptions } from "@/lib/server/fe-adapter";

export function OPTIONS(request: Request) {
  return feOptions(request);
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return feError("Layanan autentikasi belum dikonfigurasi.", 503, "UNCONFIGURED", request);
  }

  const rate = await checkDistributedRateLimit("fe-forgot-password", request, 5);
  if (!rate.allowed) {
    return feError(
      "Terlalu banyak permintaan reset password. Coba lagi nanti.",
      429,
      "RATE_LIMITED",
      request,
    );
  }

  let body: { email?: string };
  try {
    body = await request.json();
  } catch {
    return feError("Body JSON tidak valid.", 400, "INVALID_JSON", request);
  }

  const email = (body.email ?? "").trim().toLowerCase();
  if (!email || !email.includes("@")) {
    return feError("Masukkan alamat email kedinasan yang valid.", 400, "VALIDATION_ERROR", request);
  }

  const { url, anonKey } = getSupabasePublicEnv();
  const anonClient = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  await anonClient.auth.resetPasswordForEmail(email).catch(() => undefined);

  return feJson(
    {
      message:
        "Jika email terdaftar pada sistem, instruksi reset kata sandi telah dikirim.",
    },
    200,
    request,
  );
}
