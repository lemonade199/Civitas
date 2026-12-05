import { getPublicTransparencyData } from "@/lib/server/transparency";
import { computeTransparencyAnalytics } from "@/lib/transparency";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured } from "@/lib/supabase/env";
import { LandingView, type LandingAgencyCard } from "./landing-view";

export const dynamic = "force-dynamic";

export default async function LandingPage() {
  const data = await getPublicTransparencyData();
  const analytics = computeTransparencyAnalytics(
    data.tickets,
    data.agencies,
    data.fetchedAtMs,
  );

  let agencyCards: LandingAgencyCard[] = [];
  if (isSupabaseAdminConfigured()) {
    const admin = createAdminClient();
    const { data: rows } = await admin
      .from("agencies")
      .select("id, name, code, description, is_active")
      .eq("is_active", true)
      .order("name", { ascending: true })
      .returns<
        Array<{
          id: string;
          name: string;
          code: string;
          description: string | null;
          is_active: boolean;
        }>
      >();
    agencyCards = (rows ?? []).map((ag) => ({
      id: ag.id,
      name: ag.name,
      code: ag.code,
      description: ag.description ?? "Layanan pengaduan publik instansi.",
    }));
  }

  return (
    <LandingView
      configured={data.configured}
      kpis={{
        total: analytics.kpis.total,
        inProgress: analytics.kpis.inProgress,
        completed: analytics.kpis.completed,
        onTimePct: analytics.kpis.onTimePct,
      }}
      agencies={agencyCards}
    />
  );
}
