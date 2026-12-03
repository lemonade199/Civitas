import { isSupabaseAdminConfigured } from "@/lib/supabase/env";
import { TrackSearch } from "./track-search";

export const dynamic = "force-dynamic";

export default function TrackSearchPage() {
  return <TrackSearch supabaseConfigured={isSupabaseAdminConfigured()} />;
}
