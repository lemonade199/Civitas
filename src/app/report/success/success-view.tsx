"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { PRIORITY_LABELS, formatSlaMinutesLabel } from "@/lib/sla";
import type { SubmittedReportSummary } from "../report-form";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Check,
  CheckCircle2,
  Copy,
  FilePlus2,
  QrCode,
  Search,
  Sparkles,
} from "lucide-react";

interface SuccessViewProps {
  code: string | null;
  serverSummary: SubmittedReportSummary | null;
}

const noopSubscribe = () => () => {};

function readSessionSummary(code: string | null): string | null {
  if (!code || typeof window === "undefined") return null;
  try {
    return window.sessionStorage.getItem(`civitas-report-summary:${code}`);
  } catch {
    return null;
  }
}

export function SuccessView({ code, serverSummary }: SuccessViewProps) {
  const [copied, setCopied] = useState(false);
  const rawStored = useSyncExternalStore(
    noopSubscribe,
    () => readSessionSummary(code),
    () => null,
  );

  let storedSummary: SubmittedReportSummary | null = null;
  if (!serverSummary && rawStored) {
    try {
      storedSummary = JSON.parse(rawStored) as SubmittedReportSummary;
    } catch {
      storedSummary = null;
    }
  }

  const summary = serverSummary ?? storedSummary;

  if (!code || !summary) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <Card>
          <CardHeader>
            <CardTitle className="text-primary">
              Ringkasan Laporan Tidak Ditemukan
            </CardTitle>
            <CardDescription>
              Silakan kirim laporan baru atau lacak laporan menggunakan kode
              tracking Anda.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <Button asChild>
              <Link href="/report">Buat Laporan Baru</Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/track">Lacak Laporan</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(summary.trackingCode);
    } catch {
      // ignore clipboard fallback
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Card className="border-sla-safe/40">
        <CardHeader className="text-center pb-3">
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-sla-safe/15 text-sla-safe">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <CardTitle className="text-2xl text-primary">
            Laporan Berhasil Dikirim
          </CardTitle>
          <CardDescription>
            Simpan kode tracking berikut untuk memantau status dan SLA
            penanganan secara terbuka.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-6">
          <div className="flex flex-col items-center justify-between gap-4 rounded-lg border bg-muted/50 p-5 sm:flex-row">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Kode Tracking Anda
              </span>
              <p className="mt-1 font-mono text-2xl font-bold tracking-wide text-primary">
                {summary.trackingCode}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Button variant="outline" onClick={handleCopy}>
                {copied ? (
                  <Check className="h-4 w-4 text-sla-safe" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
                {copied ? "Tersalin" : "Salin Kode"}
              </Button>
              <div
                className="flex h-14 w-14 items-center justify-center rounded-md border bg-card text-primary"
                title="QR Code Tracking"
              >
                <QrCode className="h-9 w-9" />
              </div>
            </div>
          </div>

          <div className="space-y-3 rounded-lg border p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-primary">
              <Sparkles className="h-4 w-4 text-accent-strong" />
              Hasil Klasifikasi Smart Triage
            </div>
            <div className="grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <span className="text-xs text-muted-foreground">Kategori</span>
                <p className="font-medium">{summary.category}</p>
              </div>
              <div>
                <span className="text-xs text-muted-foreground">
                  Instansi Tujuan
                </span>
                <p className="font-medium">{summary.agencyName}</p>
              </div>
              <div>
                <span className="text-xs text-muted-foreground">Prioritas</span>
                <div className="mt-0.5">
                  <Badge variant="warning">
                    {PRIORITY_LABELS[summary.priority]}
                  </Badge>
                </div>
              </div>
              <div>
                <span className="text-xs text-muted-foreground">
                  Estimasi SLA
                </span>
                <p className="font-mono font-semibold">
                  {formatSlaMinutesLabel(summary.slaDurationMinutes)}
                </p>
              </div>
            </div>
            {summary.matchedKeywords.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {summary.matchedKeywords.map((kw) => (
                  <Badge key={kw} variant="accent" className="text-[10px]">
                    {kw}
                  </Badge>
                ))}
              </div>
            )}
            {summary.triageReason && (
              <p className="rounded bg-muted p-2.5 text-xs text-muted-foreground">
                {summary.triageReason}
              </p>
            )}
          </div>

          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Button size="lg" asChild>
              <Link
                href={`/track/${encodeURIComponent(summary.trackingCode)}`}
              >
                <Search className="h-4 w-4" />
                Lacak Laporan Ini
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link href="/report">
                <FilePlus2 className="h-4 w-4" />
                Buat Laporan Baru
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
