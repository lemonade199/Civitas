import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  buildCorsHeaders,
  feError,
  feOptions,
  getBearerStaff,
} from "@/lib/server/fe-adapter";
import { UUID_REGEX } from "@/lib/validations/officer";

export function OPTIONS(request: Request) {
  return feOptions(request);
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const staff = await getBearerStaff(request);
  if (!staff) {
    return feError("Autentikasi diperlukan.", 401, "UNAUTHORIZED", request);
  }
  if (staff.role !== "ADMIN") {
    return feError("Hanya Administrator yang dapat menghapus aturan triage.", 403, "FORBIDDEN", request);
  }

  const { id } = await context.params;
  if (!UUID_REGEX.test(id)) {
    return feError("ID aturan tidak valid.", 400, "INVALID_ID", request);
  }

  const admin = createAdminClient();
  const { error } = await admin.from("triage_rules").delete().eq("id", id);

  if (error) {
    return feError("Gagal menghapus aturan triage.", 500, "DB_ERROR", request);
  }

  return new NextResponse(null, {
    status: 204,
    headers: buildCorsHeaders(request),
  });
}
