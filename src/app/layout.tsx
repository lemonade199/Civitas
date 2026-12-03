import type { Metadata } from "next";
import "./globals.css";
import { getCurrentStaff } from "@/lib/auth/session";
import { CivitasProvider } from "@/context/civitas-context";
import { AppShell } from "@/components/layout/app-shell";
import { ToastViewport } from "@/components/shared/toast-viewport";

export const metadata: Metadata = {
  title: {
    default: "Civitas — Civic Integrity & Transparency System",
    template: "%s | Civitas",
  },
  description:
    "Platform digital untuk menyampaikan laporan permasalahan publik dan memantau proses penanganannya secara transparan.",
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
        <CivitasProvider>
          <AppShell initialStaff={staff}>{children}</AppShell>
          <ToastViewport />
        </CivitasProvider>
      </body>
    </html>
  );
}
