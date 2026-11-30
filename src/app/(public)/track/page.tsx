import { RoutePlaceholder } from "@/components/shared/route-placeholder";

export default function TrackPage() {
  return (
    <RoutePlaceholder
      title="Lacak Laporan"
      route="/track"
      access="Public"
      description="Pencarian laporan publik berdasarkan tracking code."
    />
  );
}
