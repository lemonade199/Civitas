"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { formatSlaMinutesLabel } from "@/lib/sla";
import { PriorityBadge } from "@/components/shared/status-badges";
import type { SubmittedReportSummary } from "../report-form";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Check,
  CheckCircle2,
  Copy,
  FilePlus2,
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

const VALID_PRIORITIES = new Set(["LOW", "MEDIUM", "HIGH", "EMERGENCY"]);

function isValidSummary(value: unknown): value is SubmittedReportSummary {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.trackingCode === "string" &&
    typeof v.category === "string" &&
    typeof v.priority === "string" &&
    VALID_PRIORITIES.has(v.priority) &&
    typeof v.agencyName === "string" &&
    typeof v.slaDurationMinutes === "number" &&
    Number.isFinite(v.slaDurationMinutes) &&
    typeof v.slaDeadline === "string" &&
    Array.isArray(v.matchedKeywords) &&
    v.matchedKeywords.every((k) => typeof k === "string") &&
    (v.triageReason === null ||
      v.triageReason === undefined ||
      typeof v.triageReason === "string")
  );
}

function formatWibDeadline(iso: string): string | null {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return (
    new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(d) + " WIB"
  );
}

export function SuccessView({ code, serverSummary }: SuccessViewProps) {
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const rawStored = useSyncExternalStore(
    noopSubscribe,
    () => readSessionSummary(code),
    () => null,
  );

  let storedSummary: SubmittedReportSummary | null = null;
  if (!serverSummary && rawStored) {
    try {
      const parsed: unknown = JSON.parse(rawStored);
      if (isValidSummary(parsed)) {
        storedSummary = parsed;
      }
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
            <h1 className="text-2xl font-semibold leading-none tracking-tight text-primary">
              Ringkasan Laporan Tidak Ditemukan
            </h1>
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
      setCopied(true);
      setCopyFailed(false);
    } catch {
      setCopied(false);
      setCopyFailed(true);
    }
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => {
      setCopied(false);
      setCopyFailed(false);
    }, 2000);
  };

  const formattedDeadline = formatWibDeadline(summary.slaDeadline);

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Card className="border-sla-safe/40">
        <CardHeader className="text-center pb-3">
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-sla-safe/15 text-sla-safe">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-semibold leading-none tracking-tight text-primary">
            Laporan Berhasil Dikirim
          </h1>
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
            <div className="flex flex-col items-end gap-1">
              <Button variant="outline" onClick={handleCopy}>
                {copied ? (
                  <Check className="h-4 w-4 text-sla-safe" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
                {copied ? "Tersalin" : "Salin Kode"}
              </Button>
              {copyFailed && (
                <span role="alert" className="text-[11px] text-destructive">
                  Gagal menyalin otomatis. Salin kode secara manual.
                </span>
              )}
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
                  <PriorityBadge priority={summary.priority} />
                </div>
              </div>
              <div>
                <span className="text-xs text-muted-foreground">
                  Estimasi SLA
                </span>
                <p className="font-mono font-semibold">
                  {formatSlaMinutesLabel(summary.slaDurationMinutes)}
                </p>
                {formattedDeadline && (
                  <p className="text-[11px] text-muted-foreground">
                    Batas target: {formattedDeadline}
                  </p>
                )}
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
