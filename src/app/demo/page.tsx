import Link from "next/link";
import { isDemoModeEnabled } from "@/lib/demo/config";
import { buildDemoDataset } from "@/lib/demo/dataset";
import {
  verifyAuditChain,
  type AuditChainVerificationResult,
} from "@/lib/server/audit";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Lock } from "lucide-react";
import { DemoPortalView } from "./demo-portal-view";

export const dynamic = "force-dynamic";

export default function DemoPage() {
  if (!isDemoModeEnabled()) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <Card className="border-primary/25">
          <CardHeader>
            <Badge variant="secondary" className="mb-2 w-fit gap-1">
              <Lock className="h-3 w-3" />
              Mode Produksi Aktif
            </Badge>
            <CardTitle className="text-xl">
              Portal Demo &amp; Role Switcher Dinonaktifkan
            </CardTitle>
            <CardDescription>
              Sesuai kebijakan keamanan produksi, pergantian peran simulasi dan
              dataset demo tidak tersedia pada lingkungan produksi kecuali
              diaktifkan secara eksplisit melalui variabel{" "}
              <code className="rounded bg-muted px-1 py-0.5 text-xs">
                ENABLE_DEMO_MODE=true
              </code>
              .
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Button asChild>
              <Link href="/report">Buat Laporan Publik</Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/track">Lacak Laporan</Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/transparency">Dashboard Transparansi</Link>
            </Button>
            <Button variant="ghost" asChild>
              <Link href="/login">Login Staf</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const dataset = buildDemoDataset();
  const verifications: Record<string, AuditChainVerificationResult> = {};
  for (const ticket of dataset.tickets) {
    const chain = dataset.auditLogs.filter((l) => l.ticketId === ticket.id);
    verifications[ticket.id] = verifyAuditChain(ticket.id, chain);
  }

  return (
    <DemoPortalView
      initialDataset={dataset}
      initialVerifications={verifications}
    />
  );
}
