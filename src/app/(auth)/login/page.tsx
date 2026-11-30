import { RoutePlaceholder } from "@/components/shared/route-placeholder";

export default function LoginPage() {
  return (
    <RoutePlaceholder
      title="Login Petugas & Admin"
      route="/login"
      access="Officer / Admin"
      description="Halaman autentikasi Supabase Auth untuk petugas instansi dan admin platform."
    />
  );
}
