import { NextResponse } from "next/server";
import { requireAdminApiRequest } from "@/lib/server/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  ADMIN_UUID_REGEX,
  adminAgencyUpdateSchema,
} from "@/lib/validations/admin";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const noStore = { "Cache-Control": "no-store" };
  const gate = await requireAdminApiRequest(request, "admin:agencies", 30);
  if (!gate.ok) return gate.response;

  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
  if (!contentType.includes("application/json")) {
    return NextResponse.json(
      { error: "Content-Type harus application/json." },
      { status: 415, headers: noStore },
    );
  }

  const { id } = await context.params;
  if (!ADMIN_UUID_REGEX.test(id)) {
    return NextResponse.json(
      { error: "ID instansi tidak valid." },
      { status: 400, headers: noStore },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Body JSON tidak valid." },
      { status: 400, headers: noStore },
    );
  }

  const parsed = adminAgencyUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ?? "Data pembaruan instansi tidak valid.",
      },
      { status: 400, headers: noStore },
    );
  }

  const admin = createAdminClient();
  const { data: rpcRows, error: rpcErr } = await admin.rpc(
    "admin_update_agency_atomic",
    {
      p_agency_id: id,
      p_name: parsed.data.name ?? null,
      p_set_description: parsed.data.description !== undefined,
      p_description:
        parsed.data.description !== undefined
          ? parsed.data.description || null
          : null,
      p_is_active: parsed.data.isActive ?? null,
    },
  );

  if (rpcErr) {
    return NextResponse.json(
      { error: "Gagal memperbarui instansi." },
      { status: 500, headers: noStore },
    );
  }

  interface AgencyRpcRow {
    result_status?: string;
    conflict_count?: number;
    agency_id?: string;
    name?: string;
    code?: string;
    description?: string | null;
    is_active?: boolean;
  }

  const firstRow = (Array.isArray(rpcRows) ? rpcRows[0] : rpcRows) as
    | AgencyRpcRow
    | undefined;
  const resultStatus = firstRow?.result_status;

  if (resultStatus === "NOT_FOUND") {
    return NextResponse.json(
      { error: "Instansi tidak ditemukan." },
      { status: 404, headers: noStore },
    );
  }

  if (resultStatus === "OPEN_TICKETS") {
    const openTicketCount = firstRow?.conflict_count ?? 0;
    return NextResponse.json(
      {
        error: `Instansi masih memiliki ${openTicketCount} tiket aktif. Alihkan atau selesaikan tiket sebelum menonaktifkan instansi.`,
      },
      { status: 409, headers: noStore },
    );
  }

  if (resultStatus === "ACTIVE_OFFICERS") {
    const activeOfficerCount = firstRow?.conflict_count ?? 0;
    return NextResponse.json(
      {
        error: `Instansi masih memiliki ${activeOfficerCount} petugas aktif. Pindahkan atau nonaktifkan petugas terlebih dahulu sebelum menonaktifkan instansi.`,
      },
      { status: 409, headers: noStore },
    );
  }

  if (resultStatus === "LAST_ACTIVE_AGENCY") {
    return NextResponse.json(
      {
        error:
          "Minimal harus terdapat 1 instansi aktif agar pelaporan publik tetap dapat beroperasi.",
      },
      { status: 409, headers: noStore },
    );
  }

  if (resultStatus !== "OK" || !firstRow?.agency_id) {
    return NextResponse.json(
      { error: "Gagal memperbarui instansi." },
      { status: 500, headers: noStore },
    );
  }

  return NextResponse.json(
    {
      ok: true,
      agency: {
        id: firstRow.agency_id,
        name: firstRow.name,
        code: firstRow.code,
        description: firstRow.description ?? null,
        is_active: firstRow.is_active,
      },
    },
    { status: 200, headers: noStore },
  );
}
