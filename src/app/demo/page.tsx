import { RoutePlaceholder } from "@/components/shared/route-placeholder";

export default function DemoPage() {
  return (
    <RoutePlaceholder
      title="Lingkungan Demonstrasi Civitas"
      route="/demo"
      access="Demo environment"
      description="Portal simulasi dengan dataset demo terisolasi dan role switcher untuk demonstrasi."
    />
  );
}
