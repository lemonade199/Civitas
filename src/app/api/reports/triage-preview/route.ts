import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured } from "@/lib/supabase/env";
import { isSameOriginRequest } from "@/lib/server/origin";
import { checkRateLimit, getRateLimitKey } from "@/lib/server/rate-limit";
import { classifyReport, scoreSimilarTickets } from "@/lib/server/triage";
import { similarQuerySchema } from "@/lib/validations/report";
import type { Agency, Ticket, TriageRule } from "@/types/database";

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json(
      { error: "Permintaan lintas situs tidak diizinkan." },
      { status: 403 },
    );
  }

  const rate = checkRateLimit(getRateLimitKey("triage-preview", request), 30);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Terlalu banyak permintaan pratinjau. Coba sebentar lagi." },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      },
    );
  }

  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
  if (!contentType.includes("application/json")) {
    return NextResponse.json(
      { error: "Content-Type harus application/json." },
      { status: 415 },
    );
  }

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
    { data: agencies, error: agErr },
    { data: rules, error: ruleErr },
    { data: activeTickets, error: ticketErr },
  ] = await Promise.all([
    admin
      .from("agencies")
      .select("*")
      .eq("is_active", true)
      .order("code", { ascending: true }),
    admin
      .from("triage_rules")
      .select("*")
      .eq("is_active", true)
      .order("urgency_score", { ascending: false })
      .order("keyword", { ascending: true }),
    title.length >= 4
      ? admin
          .from("tickets")
          .select(
            "id, tracking_code, title, description, category, location_text, status, priority, support_count, created_at",
          )
          .in("status", ["NEW", "ACCEPTED", "IN_PROGRESS"])
          .order("created_at", { ascending: false })
          .limit(100)
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (agErr || ruleErr || ticketErr) {
    return NextResponse.json(
      { error: "Gagal memuat pratinjau klasifikasi." },
      { status: 500 },
    );
  }

  const rawTriage =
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

  const triage = rawTriage
    ? {
        category: rawTriage.category,
        agencyName: rawTriage.agencyName,
        priority: rawTriage.priority,
        urgencyScore: rawTriage.urgencyScore,
        slaMinutes: rawTriage.slaMinutes,
        matchedKeywords: rawTriage.matchedKeywords,
        reason: rawTriage.reason,
      }
    : null;

  const rawSimilar =
    title.length >= 8 && activeTickets
      ? scoreSimilarTickets(
          {
            title,
            description,
            category: rawTriage?.category ?? category,
            location,
          },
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

  const similar = rawSimilar.map((item) => {
    const kelMatch = item.locationText.match(/Kel\.\s*[^,]+/i);
    return {
      trackingCode: item.trackingCode,
      title: item.title,
      category: item.category,
      locationText: kelMatch ? kelMatch[0].trim() : item.locationText,
      status: item.status,
      priority: item.priority,
      supportCount: item.supportCount,
      createdAt: item.createdAt,
    };
  });

  return NextResponse.json({
    configured: true,
    triage,
    similar,
  });
}
