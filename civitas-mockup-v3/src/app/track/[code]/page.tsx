"use client";

import { use, useMemo } from "react";
import Link from "next/link";
import { useCivitas } from "@/context/civitas-context";
import { getSlaMetrics } from "@/lib/sla";
import { findSimilarTickets } from "@/lib/triage";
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
  FileImage,
  Lock,
  MapPin,
  ShieldCheck,
  ThumbsUp,
} from "lucide-react";

export default function TrackDetailPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = use(params);
  const decoded = decodeURIComponent(code).toUpperCase();
  const { tickets, agencies, supportedTicketIds, supportTicket } = useCivitas();

  const ticket = tickets.find((t) => t.trackingCode.toUpperCase() === decoded);

  const similarTickets = useMemo(() => {
    if (!ticket) return [];
    return findSimilarTickets(
      ticket.title,
      ticket.description,
      ticket.category,
      tickets.filter((t) => t.id !== ticket.id),
    );
  }, [ticket, tickets]);

  if (!ticket) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <Card>
          <CardHeader>
            <CardTitle className="text-destructive">
              Laporan Tidak Ditemukan
            </CardTitle>
            <CardDescription>
              Kode tracking <span className="font-mono">{decoded}</span> tidak
              terdaftar di sistem.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild>
              <Link href="/track">Kembali ke Pencarian</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const agency = agencies.find((a) => a.id === ticket.agencyId);
  const sla = getSlaMetrics(ticket);
  const alreadySupported = supportedTicketIds.includes(ticket.id);

  const stepProgress =
    ticket.status === "NEW"
      ? 25
      : ticket.status === "ACCEPTED"
        ? 50
        : ticket.status === "IN_PROGRESS"
          ? 75
          : 100;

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
              <SlaBadge ticket={ticket} />
              {ticket.isEscalated && (
                <Badge variant="overdue">
                  <AlertTriangle className="h-3 w-3" />
                  Terlambat / Escalated
                </Badge>
              )}
            </div>
            <Button
              variant={alreadySupported ? "secondary" : "accent"}
              size="sm"
              onClick={() => supportTicket(ticket.id)}
            >
              <ThumbsUp className="h-4 w-4" />
              {alreadySupported ? "Didukung" : "Dukung Laporan Serupa"} (
              {ticket.supportCount})
            </Button>
          </div>

          <CardTitle className="text-xl sm:text-2xl text-primary">
            {ticket.title}
          </CardTitle>
          <CardDescription className="text-sm text-foreground/85">
            {ticket.description}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="grid gap-3 rounded-lg border bg-muted/40 p-4 text-xs sm:grid-cols-4">
            <div>
              <span className="text-muted-foreground">Kategori</span>
              <p className="mt-0.5 font-semibold">{ticket.category}</p>
            </div>
            <div>
              <span className="text-muted-foreground">Instansi Penanggung Jawab</span>
              <p className="mt-0.5 flex items-center gap-1 font-semibold text-primary">
                <Building2 className="h-3.5 w-3.5 text-accent-strong" />
                {agency?.name ?? "-"}
              </p>
            </div>
            <div>
              <span className="text-muted-foreground">Lokasi</span>
              <p className="mt-0.5 flex items-center gap-1 font-semibold">
                <MapPin className="h-3.5 w-3.5 text-muted-foreground" />
                {ticket.location}, Kel. {ticket.kelurahan}
              </p>
            </div>
            <div>
              <span className="text-muted-foreground">Pengalihan Instansi</span>
              <p className="mt-0.5 flex items-center gap-1 font-semibold">
                <ArrowRightLeft className="h-3.5 w-3.5 text-muted-foreground" />
                {ticket.transferCount}x Pengalihan
              </p>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="font-medium text-muted-foreground">
                Progress Penanganan ({stepProgress}%)
              </span>
              <span className="font-mono text-muted-foreground">
                Utilisasi SLA: {sla.utilizationPct}%
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-accent transition-all"
                style={{ width: `${stepProgress}%` }}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Timeline */}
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
              {ticket.events.map((evt, idx) => (
                <div
                  key={evt.id}
                  className="relative flex gap-3 border-l-2 border-primary/25 pl-4 pb-2 last:pb-0"
                >
                  <div className="absolute -left-[7px] top-1 h-3 w-3 rounded-full bg-primary" />
                  <div className="flex-1 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-primary">
                        {evt.eventType.replace(/_/g, " ")}
                      </span>
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {new Date(evt.createdAt).toLocaleString("id-ID")}
                      </span>
                    </div>
                    {evt.publicNote && (
                      <p className="text-sm text-foreground">{evt.publicNote}</p>
                    )}
                    <p className="text-[11px] text-muted-foreground">
                      Oleh: {evt.actorRole === "CITIZEN" ? "Pelapor" : evt.actorName}
                    </p>
                  </div>
                  {idx === ticket.events.length - 1 &&
                    ticket.status === "COMPLETED" && (
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-sla-safe" />
                    )}
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Evidence */}
          <Card>
            <CardHeader>
              <CardTitle>Bukti Publik</CardTitle>
              <CardDescription>
                Dokumentasi lapangan dan bukti penyelesaian yang diizinkan untuk
                publik.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {ticket.evidence.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Belum ada lampiran bukti pada laporan ini.
                </p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {ticket.evidence.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex items-start gap-3 rounded-lg border bg-muted/30 p-3"
                    >
                      <FileImage className="h-5 w-5 shrink-0 text-accent-strong mt-0.5" />
                      <div className="text-xs">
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
                        <p className="font-semibold text-foreground">
                          {ev.fileName}
                        </p>
                        <p className="text-muted-foreground">{ev.previewLabel}</p>
                      </div>
                    </div>
                  ))}
                </div>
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
                Total Event Tercatat: {ticket.events.length}
              </p>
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
                    key={st.id}
                    href={`/track/${st.trackingCode}`}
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
