import { requireStaff } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function OfficerLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  await requireStaff(["OFFICER", "ADMIN"]);
  return <>{children}</>;
}
