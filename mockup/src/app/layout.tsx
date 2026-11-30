import type { Metadata } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { CivitasProvider } from "@/context/civitas-context";
import { AppShell } from "@/components/layout/app-shell";
import { ToastViewport } from "@/components/shared/toast-viewport";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "CIVITAS — Interactive UI/UX Mockup",
    template: "%s | CIVITAS Mockup",
  },
  description:
    "Interactive UI/UX Prototype for Civic Integrity & Transparency System (CIVITAS).",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen bg-background text-foreground">
        <CivitasProvider>
          <AppShell>{children}</AppShell>
          <ToastViewport />
        </CivitasProvider>
      </body>
    </html>
  );
}
