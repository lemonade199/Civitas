import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured } from "@/lib/supabase/env";
import {
  feError,
  feJson,
  feOptions,
  getBearerStaff,
  mapAgency,
} from "@/lib/server/fe-adapter";
import { adminAgencyCreateSchema } from "@/lib/validations/admin";
import type { Agency } from "@/types/database";

export function OPTIONS(request: Request) {
  return feOptions(request);
}

export async function GET(request: Request) {
  if (!isSupabaseAdminConfigured()) {
    return feError("Backend belum dikonfigurasi.", 503, "UNCONFIGURED", request);
  }
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("agencies")
    .select("*")
    .order("name", { ascending: true });

  if (error) {
    return feError("Gagal memuat daftar instansi.", 500, "DB_ERROR", request);
  }

  return feJson(((data ?? []) as Agency[]).map(mapAgency), 200, request);
}

export async function POST(request: Request) {
  const staff = await getBearerStaff(request);
  if (!staff) {
    return feError("Autentikasi diperlukan.", 401, "UNAUTHORIZED", request);
  }
  if (staff.role !== "ADMIN") {
    return feError("Hanya Administrator yang dapat menambah instansi.", 403, "FORBIDDEN", request);
  }

  let body: { code?: string; name?: string; shortName?: string; description?: string };
  try {
    body = await request.json();
  } catch {
    return feError("Body JSON tidak valid.", 400, "INVALID_JSON", request);
  }

  const parsed = adminAgencyCreateSchema.safeParse({
    code: (body.code ?? "").trim().toUpperCase(),
    name: (body.name ?? "").trim(),
    description: (body.description ?? "").trim(),
  });

  if (!parsed.success) {
    return feError(
      parsed.error.issues[0]?.message ?? "Data instansi tidak valid.",
      400,
      "VALIDATION_ERROR",
      request,
    );
  }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("agencies")
    .insert({
      code: parsed.data.code,
      name: parsed.data.name,
      description: parsed.data.description || null,
      is_active: true,
    })
    .select("*")
    .single<Agency>();

  if (error) {
    if (error.code === "23505") {
      return feError(
        `Kode instansi "${parsed.data.code}" sudah terdaftar.`,
        409,
        "DUPLICATE_CODE",
        request,
      );
    }
    return feError("Gagal menambahkan instansi.", 500, "DB_ERROR", request);
  }

  return feJson(mapAgency(data), 201, request);
}
