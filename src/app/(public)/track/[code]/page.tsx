import { RoutePlaceholder } from "@/components/shared/route-placeholder";

interface TrackDetailPageProps {
  params: Promise<{ code: string }>;
}

export default async function TrackDetailPage({
  params,
}: TrackDetailPageProps) {
  const { code } = await params;

  return (
    <RoutePlaceholder
      title={`Detail Tracking: ${code}`}
      route="/track/[code]"
      access="Public"
      description="Status penanganan, SLA countdown, timeline publik, jumlah pengalihan, dan verifikasi integritas."
    />
  );
}
