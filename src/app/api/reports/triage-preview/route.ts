import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured } from "@/lib/supabase/env";
import { classifyReport, scoreSimilarTickets } from "@/lib/server/triage";
import { similarQuerySchema } from "@/lib/validations/report";
import type { Agency, Ticket, TriageRule } from "@/types/database";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Body JSON tidak valid." },
      { status: 400 },
    );
  }

  const parsed = similarQuerySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Parameter pratinjau tidak valid." },
      { status: 400 },
    );
  }

  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json({
      configured: false,
      triage: null,
      similar: [],
    });
  }

  const admin = createAdminClient();
  const { title = "", description = "", category = "", location = "" } =
    parsed.data;

  const [
    { data: agencies },
    { data: rules },
    { data: activeTickets },
  ] = await Promise.all([
    admin.from("agencies").select("*").eq("is_active", true),
    admin.from("triage_rules").select("*").eq("is_active", true),
    title.length >= 4
      ? admin
          .from("tickets")
          .select(
            "id, tracking_code, title, description, category, location_text, status, priority, support_count, created_at",
          )
          .in("status", ["NEW", "ACCEPTED", "IN_PROGRESS"])
          .order("created_at", { ascending: false })
          .limit(100)
      : Promise.resolve({ data: [] }),
  ]);

  const triage =
    (title.length > 0 || description.length > 0) &&
    agencies &&
    agencies.length > 0
      ? classifyReport({
          title,
          description,
          category,
          rules: (rules ?? []) as TriageRule[],
          agencies: agencies as Agency[],
        })
      : null;

  const similar =
    title.length >= 4 && activeTickets
      ? scoreSimilarTickets(
          { title, description, category, location },
          activeTickets as Array<
            Pick<
              Ticket,
              | "id"
              | "tracking_code"
              | "title"
              | "description"
              | "category"
              | "location_text"
              | "status"
              | "priority"
              | "support_count"
              | "created_at"
            >
          >,
        )
      : [];

  return NextResponse.json({
    configured: true,
    triage,
    similar,
  });
}
