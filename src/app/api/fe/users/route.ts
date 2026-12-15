import { createAdminClient } from "@/lib/supabase/admin";
import {
  feError,
  feJson,
  feOptions,
  getBearerStaff,
  mapStaffProfile,
} from "@/lib/server/fe-adapter";
import { adminUserCreateSchema } from "@/lib/validations/admin";
import type { UserRole } from "@/types/database";

export function OPTIONS(request: Request) {
  return feOptions(request);
}

export async function GET(request: Request) {
  const staff = await getBearerStaff(request);
  if (!staff) {
    return feError("Autentikasi diperlukan.", 401, "UNAUTHORIZED", request);
  }
  if (staff.role !== "ADMIN") {
    return feError("Akses daftar staf hanya untuk Administrator.", 403, "FORBIDDEN", request);
  }

  const admin = createAdminClient();
  const [profilesRes, authUsersRes] = await Promise.all([
    admin
      .from("profiles")
      .select("id, full_name, role, agency_id, is_active")
      .order("created_at", { ascending: true }),
    admin.auth.admin.listUsers({ perPage: 1000 }),
  ]);

  if (profilesRes.error) {
    return feError("Gagal memuat data staf.", 500, "DB_ERROR", request);
  }

  const authMap = new Map<string, { email: string; title?: string }>();
  for (const u of authUsersRes.data?.users ?? []) {
    authMap.set(u.id, {
      email: u.email ?? "",
      title:
        typeof u.user_metadata?.title === "string"
          ? u.user_metadata.title
          : undefined,
    });
  }

  const users = (
    (profilesRes.data ?? []) as Array<{
      id: string;
      full_name: string;
      role: UserRole;
      agency_id: string | null;
      is_active: boolean;
    }>
  ).map((p) => {
    const authInfo = authMap.get(p.id);
    return mapStaffProfile({
      id: p.id,
      fullName: p.full_name,
      email: authInfo?.email ?? "",
      role: p.role,
      agencyId: p.agency_id,
      isActive: p.is_active,
      title: authInfo?.title ?? null,
    });
  });

  return feJson(users, 200, request);
}

export async function POST(request: Request) {
  const staff = await getBearerStaff(request);
  if (!staff) {
    return feError("Autentikasi diperlukan.", 401, "UNAUTHORIZED", request);
  }
  if (staff.role !== "ADMIN") {
    return feError("Hanya Administrator yang dapat menambah akun staf.", 403, "FORBIDDEN", request);
  }

  let body: {
    name?: string;
    email?: string;
    role?: "ADMIN" | "OFFICER";
    agencyId?: string;
    title?: string;
    initialPassword?: string;
  };
  try {
    body = await request.json();
  } catch {
    return feError("Body JSON tidak valid.", 400, "INVALID_JSON", request);
  }

  const password = body.initialPassword?.trim() || "civitas123";
  const parsed = adminUserCreateSchema.safeParse({
    fullName: (body.name ?? "").trim(),
    email: (body.email ?? "").trim().toLowerCase(),
    password,
    role: body.role ?? "OFFICER",
    agencyId: body.role === "ADMIN" ? null : (body.agencyId ?? null),
  });

  if (!parsed.success) {
    return feError(
      parsed.error.issues[0]?.message ?? "Data akun staf tidak valid.",
      400,
      "VALIDATION_ERROR",
      request,
    );
  }

  const admin = createAdminClient();
  const title = (body.title ?? "").trim();

  const { data: authData, error: authErr } = await admin.auth.admin.createUser({
    email: parsed.data.email,
    password: parsed.data.password,
    email_confirm: true,
    user_metadata: {
      full_name: parsed.data.fullName,
      role: parsed.data.role,
      title: title || undefined,
    },
  });

  if (authErr || !authData.user) {
    const msg = authErr?.message?.toLowerCase() ?? "";
    if (msg.includes("already") || msg.includes("registered") || msg.includes("exists")) {
      return feError("Email tersebut sudah terdaftar pada sistem.", 409, "EMAIL_EXISTS", request);
    }
    return feError("Gagal membuat akun autentikasi staf.", 500, "AUTH_CREATE_FAILED", request);
  }

  const { error: profileErr } = await admin.from("profiles").insert({
    id: authData.user.id,
    full_name: parsed.data.fullName,
    role: parsed.data.role,
    agency_id: parsed.data.role === "ADMIN" ? null : parsed.data.agencyId,
    is_active: true,
  });

  if (profileErr) {
    await admin.auth.admin.deleteUser(authData.user.id).catch(() => undefined);
    return feError("Gagal menyimpan profil staf.", 500, "DB_ERROR", request);
  }

  return feJson(
    mapStaffProfile({
      id: authData.user.id,
      fullName: parsed.data.fullName,
      email: parsed.data.email,
      role: parsed.data.role,
      agencyId: parsed.data.role === "ADMIN" ? null : parsed.data.agencyId,
      isActive: true,
      title: title || null,
    }),
    201,
    request,
  );
}
