import type { Metadata } from "next";
import "./globals.css";
import { getCurrentStaff } from "@/lib/auth/session";
import { AppShell } from "@/components/layout/app-shell";

export const metadata: Metadata = {
  title: {
    default: "Civitas — Civic Integrity & Transparency System",
    template: "%s | Civitas",
  },
  description:
    "Platform digital untuk menyampaikan laporan permasalahan publik dan memantau proses penanganannya secara transparan.",
  icons: {
    icon: "/favicon.png",
    shortcut: "/favicon.ico",
    apple: "/favicon.png",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const staff = await getCurrentStaff();

  return (
    <html lang="id">
      <body className="min-h-screen bg-background text-foreground">
        <AppShell initialStaff={staff}>{children}</AppShell>
      </body>
    </html>
  );
}
