import { NextResponse } from "next/server";
import { requireAdminApiRequest } from "@/lib/server/admin";
import {
  simulateTicketAuditTamper,
  verifyAllTicketAudits,
  verifyTicketAuditById,
} from "@/lib/server/audit-logs";
import { adminAuditVerifySchema } from "@/lib/validations/audit";

const NO_STORE = { "Cache-Control": "no-store" };

export async function POST(request: Request) {
  const gate = await requireAdminApiRequest(request, "admin:audit-verify", 20);
  if (!gate.ok) return gate.response;

  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return NextResponse.json(
      { error: "Content-Type harus application/json." },
      { status: 400, headers: NO_STORE },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Payload JSON tidak valid." },
      { status: 400, headers: NO_STORE },
    );
  }

  const parsed = adminAuditVerifySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ??
          "Parameter verifikasi audit tidak valid.",
      },
      { status: 400, headers: NO_STORE },
    );
  }

  const input = parsed.data;

  try {
    if (input.mode === "ticket" && input.ticketId) {
      const res = await verifyTicketAuditById(input.ticketId);
      if (!res.found || !res.result) {
        return NextResponse.json(
          { error: "Tiket tidak ditemukan." },
          { status: 404, headers: NO_STORE },
        );
      }
      return NextResponse.json(
        {
          mode: "ticket",
          trackingCode: res.trackingCode,
          checkedAt: res.checkedAt,
          result: res.result,
        },
        { status: 200, headers: NO_STORE },
      );
    }

    if (input.mode === "simulate_tamper" && input.ticketId) {
      const res = await simulateTicketAuditTamper(
        input.ticketId,
        input.targetSequence,
      );
      if (!res.found || !res.simulation) {
        return NextResponse.json(
          { error: "Tiket tidak ditemukan." },
          { status: 404, headers: NO_STORE },
        );
      }
      if (res.simulation.originalResult.totalEvents === 0) {
        return NextResponse.json(
          { error: "Tiket belum memiliki event audit untuk disimulasikan." },
          { status: 400, headers: NO_STORE },
        );
      }
      return NextResponse.json(
        {
          mode: "simulate_tamper",
          trackingCode: res.trackingCode,
          checkedAt: res.checkedAt,
          simulation: res.simulation,
        },
        { status: 200, headers: NO_STORE },
      );
    }

    const summary = await verifyAllTicketAudits();
    return NextResponse.json(
      {
        mode: "all",
        summary,
      },
      { status: 200, headers: NO_STORE },
    );
  } catch (err) {
    console.error("[api/admin/audit-logs/verify] verification failed", {
      message: err instanceof Error ? err.message : "unknown",
    });
    return NextResponse.json(
      { error: "Gagal menjalankan verifikasi integritas audit." },
      { status: 500, headers: NO_STORE },
    );
  }
}
