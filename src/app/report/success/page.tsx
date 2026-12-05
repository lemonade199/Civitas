import { headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured } from "@/lib/supabase/env";
import { checkDistributedRateLimitFromHeaders } from "@/lib/server/rate-limit-distributed";
import { TRACKING_CODE_REGEX } from "@/lib/validations/report";
import type { TicketPriority } from "@/types/database";
import type { SubmittedReportSummary } from "../report-form";
import { SuccessView } from "./success-view";

export const dynamic = "force-dynamic";

interface SuccessRow {
  tracking_code: string;
  category: string;
  priority: TicketPriority;
  sla_duration_minutes: number;
  sla_deadline: string;
  matched_keywords: string[];
  triage_reason: string | null;
  agencies: { name: string } | { name: string }[] | null;
}

export default async function ReportSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string | string[] }>;
}) {
  const { code } = await searchParams;
  const rawCode = Array.isArray(code) ? code[0] : code;
  const normalizedCode = rawCode?.trim().toUpperCase() || null;

  let serverSummary: SubmittedReportSummary | null = null;

  if (
    normalizedCode &&
    TRACKING_CODE_REGEX.test(normalizedCode) &&
    isSupabaseAdminConfigured()
  ) {
    const rate = await checkDistributedRateLimitFromHeaders(
      "success-ssr",
      await headers(),
      30,
    );
    if (rate.allowed) {
      const admin = createAdminClient();
      const { data } = await admin
        .from("tickets")
        .select(
          "tracking_code, category, priority, sla_duration_minutes, sla_deadline, matched_keywords, triage_reason, agencies(name)",
        )
        .eq("tracking_code", normalizedCode)
        .maybeSingle<SuccessRow>();

      if (data) {
        const ag = Array.isArray(data.agencies)
          ? data.agencies[0]
          : data.agencies;
        serverSummary = {
          trackingCode: data.tracking_code,
          category: data.category,
          priority: data.priority,
          agencyName: ag?.name ?? "-",
          slaDurationMinutes: data.sla_duration_minutes,
          slaDeadline: data.sla_deadline,
          matchedKeywords: data.matched_keywords ?? [],
          triageReason: data.triage_reason,
        };
      }
    }
  }

  return <SuccessView code={normalizedCode} serverSummary={serverSummary} />;
}
