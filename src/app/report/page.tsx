import { isSupabaseAdminConfigured } from "@/lib/supabase/env";
import { ReportForm } from "./report-form";

export const dynamic = "force-dynamic";

export default function ReportPage() {
  return <ReportForm supabaseConfigured={isSupabaseAdminConfigured()} />;
}
