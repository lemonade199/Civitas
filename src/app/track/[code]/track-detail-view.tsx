"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getSlaMetrics, type SlaMode } from "@/lib/sla";
import { fetchWithTimeout } from "@/lib/client/fetch-with-timeout";
import type { PublicAuditVerificationResponse } from "@/lib/server/audit-logs";
import { formatWibDateTime, type PublicTicketDetail } from "@/lib/public-tracking";
import {
  PriorityBadge,
  SlaBadge,
  StatusBadge,
} from "@/components/shared/status-badges";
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
  AlertTriangle,
  ArrowLeft,
  ArrowRightLeft,
  Building2,
  CheckCircle2,
  ExternalLink,
  FileImage,
  FileText,
  Loader2,
  Lock,
  MapPin,
  ShieldCheck,
  ThumbsUp,
} from "lucide-react";

export function TrackDetailView({
  detail,
  initialNowMs,
  slaMode = "CALENDAR",
}: {
  detail: PublicTicketDetail;
  initialNowMs: number;
  slaMode?: SlaMode;
}) {
  const { ticket, events, evidence, privateEvidenceCount, audit, similarTickets } =
    detail;

  const [nowMs, setNowMs] = useState(initialNowMs);
  const [supportCount, setSupportCount] = useState(ticket.supportCount);
  const [supported, setSupported] = useState(false);
  const [supporting, setSupporting] = useState(false);
  const [supportError, setSupportError] = useState<string | null>(null);
  const [verifyingAudit, setVerifyingAudit] = useState(false);
  const [auditCheck, setAuditCheck] =
    useState<PublicAuditVerificationResponse | null>(null);
  const [auditCheckError, setAuditCheckError] = useState<string | null>(null);

  const isClosed =
    ticket.status === "COMPLETED" || ticket.status === "REJECTED";
  const isRejected = ticket.status === "REJECTED";

  useEffect(() => {
    if (isClosed) return;
    const id = setInterval(() => {
      setNowMs(Date.now());
    }, 30_000);
    return () => clearInterval(id);
  }, [isClosed]);

  const sla = getSlaMetrics(ticket, nowMs, slaMode);

  const stepProgress =
    ticket.status === "NEW"
      ? 25
      : ticket.status === "ACCEPTED"
        ? 50
        : ticket.status === "IN_PROGRESS"
          ? 75
          : ticket.status === "COMPLETED"
            ? 100
            : 0;

  const formattedDeadline = formatWibDateTime(ticket.slaDeadline);

  const handleSupport = async () => {
    if (supporting || supported || isClosed) return;
    setSupporting(true);
    setSupportError(null);

    try {
      const res = await fetchWithTimeout(
        `/api/reports/${encodeURIComponent(ticket.trackingCode)}/support`,
        { method: "POST" },
      );
      const body = (await res.json().catch(() => null)) as {
        supportCount?: number;
        alreadySupported?: boolean;
        error?: string;
      } | null;

      if (res.ok && typeof body?.supportCount === "number") {
        setSupportCount(body.supportCount);
        setSupported(true);
      } else if (res.status === 409 && body?.alreadySupported) {
        setSupported(true);
      } else {
        setSupportError(
          body?.error ?? "Gagal mencatat dukungan. Coba beberapa saat lagi.",
        );
      }
    } catch {
      setSupportError("Terjadi gangguan koneksi saat mengirim dukungan.");
    } finally {
      setSupporting(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/track"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Pencarian
        </Link>
        <Badge variant="outline" className="gap-1 text-xs">
          <Lock className="h-3 w-3" />
          Tampilan Publik Aman (Identitas & Catatan Internal Disembunyikan)
        </Badge>
      </div>

      {/* Header Summary */}
      <Card>
        <CardHeader className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded bg-primary/10 px-2.5 py-1 font-mono text-sm font-bold text-primary">
                {ticket.trackingCode}
              </span>
              <StatusBadge status={ticket.status} />
              <PriorityBadge priority={ticket.priority} />
              <SlaBadge ticket={ticket} nowMs={nowMs} slaMode={slaMode} />
              {(ticket.isEscalated || (!isClosed && sla.isOverdue)) && (
                <Badge variant="overdue">
                  <AlertTriangle className="h-3 w-3" />
                  {ticket.isEscalated ? "Terlambat / Escalated" : "Melewati SLA"}
                </Badge>
              )}
            </div>
            <div className="flex flex-col items-start sm:items-end gap-1">
              <Button
                variant={supported ? "secondary" : "accent"}
                size="sm"
                disabled={supporting || supported || isClosed}
                title={
                  isClosed
                    ? "Laporan sudah ditutup sehingga tidak dapat didukung lagi."
                    : undefined
                }
                onClick={handleSupport}
              >
                {supporting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ThumbsUp className="h-4 w-4" />
                )}
                {supported
                  ? "Didukung"
                  : isClosed
                    ? "Dukungan Ditutup"
                    : "Dukung Laporan Serupa"}{" "}
                ({supportCount})
              </Button>
              {supportError && (
                <span role="alert" className="text-[11px] text-destructive">
                  {supportError}
                </span>
              )}
            </div>
          </div>

          <h1 className="text-xl font-semibold leading-tight tracking-tight sm:text-2xl text-primary">
            {ticket.title}
          </h1>
          <CardDescription className="text-sm text-foreground/85 whitespace-pre-line break-words">
            {ticket.description}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="grid gap-3 rounded-lg border bg-muted/40 p-4 text-xs sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <span className="text-muted-foreground">Kategori</span>
              <p className="mt-0.5 font-semibold">{ticket.category}</p>
            </div>
            <div>
              <span className="text-muted-foreground">
                Instansi Penanggung Jawab
              </span>
              <p className="mt-0.5 flex items-center gap-1 font-semibold text-primary">
                <Building2 className="h-3.5 w-3.5 text-accent-strong" />
                {ticket.agencyName}
              </p>
            </div>
            <div>
              <span className="text-muted-foreground">Lokasi</span>
              <p className="mt-0.5 flex items-center gap-1 font-semibold">
                <MapPin className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                {ticket.locationText}
              </p>
            </div>
            <div>
              <span className="text-muted-foreground">
                Pengalihan & Target SLA
              </span>
              <p className="mt-0.5 flex items-center gap-1 font-semibold">
                <ArrowRightLeft className="h-3.5 w-3.5 text-muted-foreground" />
                {ticket.transferCount}x Pengalihan
              </p>
              {formattedDeadline && (
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  Target: {formattedDeadline}
                </p>
              )}
            </div>
          </div>

          {/* Progress Bar */}
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="font-medium text-muted-foreground">
                {isRejected
                  ? "Laporan Ditolak"
                  : `Progress Penanganan (${stepProgress}%)`}
              </span>
              {!isRejected && (
                <span className="font-mono text-muted-foreground">
                  Utilisasi SLA: {sla.utilizationPct}%
                </span>
              )}
            </div>
            <div
              role="progressbar"
              aria-valuenow={stepProgress}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Progress penanganan laporan"
              className="h-2.5 w-full overflow-hidden rounded-full bg-muted"
            >
              <div
                className={`h-full rounded-full transition-all ${
                  isRejected ? "bg-muted-foreground/30" : "bg-accent"
                }`}
                style={{ width: `${Math.min(100, stepProgress)}%` }}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Timeline & Evidence */}
        <div className="lg:col-span-8 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Timeline Penanganan Publik</CardTitle>
              <CardDescription>
                Seluruh catatan publik dan riwayat status yang tercatat di
                sistem.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {events.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Belum ada riwayat penanganan yang tercatat.
                </p>
              ) : (
                events.map((evt, idx) => (
                  <div
                    key={evt.id}
                    className="relative flex gap-3 border-l-2 border-primary/25 pl-4 pb-2 last:pb-0"
                  >
                    <div className="absolute -left-[7px] top-1 h-3 w-3 rounded-full bg-primary" />
                    <div className="flex-1 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-primary">
                          {evt.eventLabel}
                        </span>
                        <span className="font-mono text-[11px] text-muted-foreground">
                          {formatWibDateTime(evt.createdAt) ?? evt.createdAt}
                        </span>
                      </div>
                      {evt.publicNote && (
                        <p className="text-sm text-foreground">
                          {evt.publicNote}
                        </p>
                      )}
                      <p className="text-[11px] text-muted-foreground">
                        Oleh: {evt.actorLabel}
                      </p>
                    </div>
                    {idx === events.length - 1 &&
                      ticket.status === "COMPLETED" && (
                        <CheckCircle2 className="h-5 w-5 shrink-0 text-sla-safe" />
                      )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Bukti Publik</CardTitle>
              <CardDescription>
                Dokumentasi lapangan dan bukti penyelesaian yang diizinkan untuk
                publik.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {evidence.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {privateEvidenceCount > 0
                    ? "Belum ada bukti penyelesaian publik yang diunggah petugas."
                    : "Belum ada lampiran bukti pada laporan ini."}
                </p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {evidence.map((ev) => (
                    <div
                      key={ev.id}
                      className="space-y-2 rounded-lg border bg-muted/30 p-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5 min-w-0">
                          {ev.mimeType === "application/pdf" ? (
                            <FileText className="h-5 w-5 shrink-0 text-primary mt-0.5" />
                          ) : (
                            <FileImage className="h-5 w-5 shrink-0 text-accent-strong mt-0.5" />
                          )}
                          <div className="min-w-0 text-xs">
                            <Badge
                              variant={
                                ev.kind === "COMPLETION" ? "safe" : "secondary"
                              }
                              className="mb-1 text-[10px]"
                            >
                              {ev.kind === "COMPLETION"
                                ? "Bukti Penyelesaian"
                                : "Bukti Laporan"}
                            </Badge>
                            <p className="font-semibold text-foreground truncate">
                              {ev.fileName}
                            </p>
                            <p className="text-muted-foreground">
                              {Math.max(1, Math.round(ev.fileSize / 1024))} KB
                            </p>
                          </div>
                        </div>
                        {ev.signedUrl && (
                          <a
                            href={ev.signedUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={
                              ev.mimeType === "application/pdf"
                                ? `Unduh ${ev.fileName}`
                                : `Buka ${ev.fileName}`
                            }
                            className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-primary hover:underline"
                          >
                            {ev.mimeType === "application/pdf"
                              ? "Unduh"
                              : "Buka"}
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                      {ev.signedUrl && ev.mimeType.startsWith("image/") && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={ev.signedUrl}
                          alt={ev.fileName}
                          className="h-36 w-full rounded border object-cover"
                        />
                      )}
                    </div>
                  ))}
                </div>
              )}

              {privateEvidenceCount > 0 && (
                <p className="rounded bg-muted p-2.5 text-xs text-muted-foreground">
                  {privateEvidenceCount} lampiran bukti tersimpan secara privat
                  untuk verifikasi petugas yang berwenang.
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Audit & Similar Reports */}
        <aside className="lg:col-span-4 space-y-4">
          <Card className="border-primary/20">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <ShieldCheck className="h-4 w-4 text-accent-strong" />
                Integritas Audit Trail
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs text-muted-foreground">
              <p>
                Setiap perubahan status dan pengalihan tiket ini dicatat dalam
                hash chain SHA-256.
              </p>
              <p className="font-mono text-[11px] text-primary">
                Total Event Tercatat: {audit.totalEvents}
              </p>
              {audit.latestHashPrefix && (
                <p className="font-mono text-[11px] text-muted-foreground">
                  Seq #{audit.latestSequence} • Hash: {audit.latestHashPrefix}…
                </p>
              )}
              <div className="pt-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={verifyingAudit}
                  onClick={async () => {
                    setVerifyingAudit(true);
                    setAuditCheckError(null);
                    try {
                      const res = await fetchWithTimeout(
                        `/api/reports/${encodeURIComponent(ticket.trackingCode)}/verify-audit`,
                      );
                      const json = (await res.json().catch(() => ({}))) as
                        | PublicAuditVerificationResponse
                        | { error?: string };
                      if (!res.ok || !("steps" in json)) {
                        setAuditCheckError(
                          "error" in json && json.error
                            ? json.error
                            : "Gagal memverifikasi integritas audit.",
                        );
                        return;
                      }
                      setAuditCheck(json);
                    } catch {
                      setAuditCheckError(
                        "Terjadi kesalahan jaringan saat memverifikasi audit.",
                      );
                    } finally {
                      setVerifyingAudit(false);
                    }
                  }}
                >
                  {verifyingAudit ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Memverifikasi...
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Verifikasi Integritas
                    </>
                  )}
                </Button>
              </div>
              {auditCheckError && (
                <p className="rounded bg-destructive/10 p-2 text-[11px] text-destructive">
                  {auditCheckError}
                </p>
              )}
              {auditCheck && (
                <div className="space-y-2 rounded-md border bg-muted/30 p-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <Badge variant={auditCheck.valid ? "safe" : "overdue"}>
                      {auditCheck.valid
                        ? "Rantai Hash Valid"
                        : `Bermasalah (Seq #${auditCheck.firstBrokenSequence ?? "-"})`}
                    </Badge>
                    <span className="font-mono text-[10px] text-muted-foreground">
                      {auditCheck.verifiedEvents}/{auditCheck.totalEvents} valid
                    </span>
                  </div>
                  <p className="text-[11px] text-foreground">
                    {auditCheck.failureLabel}
                  </p>
                  <p className="text-[10px] text-muted-foreground">
                    Diperiksa:{" "}
                    {formatWibDateTime(auditCheck.checkedAt) ??
                      auditCheck.checkedAt}
                  </p>
                  {auditCheck.steps.length > 0 && (
                    <ul className="space-y-1 border-t pt-2">
                      {auditCheck.steps.map((step) => (
                        <li
                          key={step.sequenceNumber}
                          className="flex items-center justify-between gap-2 text-[10px]"
                        >
                          <span className="truncate">
                            #{step.sequenceNumber} {step.eventLabel}
                          </span>
                          <span
                            className={`shrink-0 font-mono ${
                              step.valid ? "text-sla-safe" : "text-destructive"
                            }`}
                          >
                            {step.valid ? "OK" : "RUSAK"} •{" "}
                            {step.currentHashPrefix}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Laporan Serupa</CardTitle>
              <CardDescription>
                Aduan aktif dengan topik atau lokasi berdekatan.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {similarTickets.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Tidak ada laporan serupa yang aktif saat ini.
                </p>
              ) : (
                similarTickets.map((st) => (
                  <Link
                    key={st.trackingCode}
                    href={`/track/${encodeURIComponent(st.trackingCode)}`}
                    className="block rounded-md border p-3 text-xs hover:bg-muted/50"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-semibold text-primary">
                        {st.trackingCode}
                      </span>
                      <span className="text-muted-foreground">
                        {st.supportCount} dukungan
                      </span>
                    </div>
                    <p className="mt-1 font-medium text-foreground">
                      {st.title}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {st.locationText}
                    </p>
                  </Link>
                ))
              )}
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
