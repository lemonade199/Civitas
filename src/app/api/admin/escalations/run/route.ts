import { NextResponse } from "next/server";
import {
  requireAdminApiRequest,
  runAutomaticEscalation,
} from "@/lib/server/admin";

export async function POST(request: Request) {
  const gate = await requireAdminApiRequest(request, "admin:escalate", 10);
  if (!gate.ok) return gate.response;

  const summary = await runAutomaticEscalation(gate.staff.id);
  return NextResponse.json(summary, {
    status: summary.ok ? 200 : 500,
    headers: { "Cache-Control": "no-store" },
  });
}
