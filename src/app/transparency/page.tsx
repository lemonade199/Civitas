import { getPublicTransparencyData } from "@/lib/server/transparency";
import { TransparencyView } from "./transparency-view";

export const dynamic = "force-dynamic";

export default async function TransparencyPage() {
  const data = await getPublicTransparencyData();
  return <TransparencyView data={data} />;
}
