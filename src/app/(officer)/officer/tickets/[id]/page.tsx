import { RoutePlaceholder } from "@/components/shared/route-placeholder";

interface OfficerTicketDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function OfficerTicketDetailPage({
  params,
}: OfficerTicketDetailPageProps) {
  const { id } = await params;

  return (
    <RoutePlaceholder
      title={`Detail Tiket Petugas: ${id}`}
      route="/officer/tickets/[id]"
      access="Officer"
      description="Detail laporan untuk petugas: terima laporan, ubah status, catatan, bukti, dan pengalihan instansi."
    />
  );
}
