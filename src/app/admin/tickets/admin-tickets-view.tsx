"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { staffFetch } from "@/lib/client/fetch-with-timeout";
import { PRIORITY_LABELS, STATUS_LABELS } from "@/lib/sla";
import type { AdminTicketRow, AdminTicketsData } from "@/lib/server/admin";
import { ADMIN_REPORT_CATEGORIES } from "@/lib/validations/admin";
import {
  PriorityBadge,
  SlaBadge,
  StatusBadge,
} from "@/components/shared/status-badges";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { TicketPriority } from "@/types/database";
import { AlertCircle, Info, Search } from "lucide-react";

interface AdminTicketsFilters {
  q: string;
  agencyId: string;
  status: string;
  priority: string;
  sla: string;
}

export function AdminTicketsView({
  data,
  initialFilters,
}: {
  data: AdminTicketsData;
  initialFilters: AdminTicketsFilters;
}) {
  const router = useRouter();
  const [search, setSearch] = useState(initialFilters.q);
  const [agencyFilter, setAgencyFilter] = useState(initialFilters.agencyId);
  const [statusFilter, setStatusFilter] = useState(initialFilters.status);
  const [priorityFilter, setPriorityFilter] = useState(initialFilters.priority);
  const [slaFilter, setSlaFilter] = useState(initialFilters.sla);
  const [nowMs, setNowMs] = useState(data.fetchedAtMs);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Classification modal
  const [classTarget, setClassTarget] = useState<AdminTicketRow | null>(null);
  const [clsCategory, setClsCategory] = useState<string>(
    ADMIN_REPORT_CATEGORIES[0],
  );
  const [clsPriority, setClsPriority] = useState<TicketPriority>("MEDIUM");
  const [clsUrgency, setClsUrgency] = useState(60);
  const [clsAgencyId, setClsAgencyId] = useState("");
  const [clsReason, setClsReason] = useState("");

  // SLA modal
  const [slaTarget, setSlaTarget] = useState<AdminTicketRow | null>(null);
  const [slaMinutes, setSlaMinutes] = useState(1440);
  const [slaReason, setSlaReason] = useState("");

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const activeAgencies = useMemo(
    () => data.agencies.filter((a) => a.isActive),
    [data.agencies],
  );
  const busyRef = useRef(false);
  const inactiveSelectedAgency = useMemo(
    () =>
      clsAgencyId
        ? (data.agencies.find((a) => a.id === clsAgencyId && !a.isActive) ??
          null)
        : null,
    [clsAgencyId, data.agencies],
  );

  const navigateWithFilters = (
    next: Partial<AdminTicketsFilters> & { page?: number },
  ) => {
    const qVal = next.q !== undefined ? next.q : search;
    const agencyVal = next.agencyId !== undefined ? next.agencyId : agencyFilter;
    const statusVal = next.status !== undefined ? next.status : statusFilter;
    const priorityVal =
      next.priority !== undefined ? next.priority : priorityFilter;
    const slaVal = next.sla !== undefined ? next.sla : slaFilter;
    const pageVal = next.page ?? 1;

    const params = new URLSearchParams();
    if (qVal.trim()) params.set("q", qVal.trim());
    if (agencyVal !== "ALL") params.set("agencyId", agencyVal);
    if (statusVal !== "ALL") params.set("status", statusVal);
    if (priorityVal !== "ALL") params.set("priority", priorityVal);
    if (slaVal !== "ALL") params.set("sla", slaVal);
    if (pageVal > 1) params.set("page", String(pageVal));

    const qs = params.toString();
    router.push(qs ? `/admin/tickets?${qs}` : "/admin/tickets");
  };

  useEffect(() => {
    if (search.trim() === initialFilters.q.trim()) return;
    const timer = setTimeout(() => {
      navigateWithFilters({ q: search, page: 1 });
    }, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const safePage = data.page;
  const totalPages = data.totalPages;
  const paginated = data.tickets;

  const openClassificationModal = (ticket: AdminTicketRow) => {
    setActionError(null);
    setFeedback(null);
    setClassTarget(ticket);
    setClsCategory(
      ADMIN_REPORT_CATEGORIES.includes(
        ticket.category as (typeof ADMIN_REPORT_CATEGORIES)[number],
      )
        ? ticket.category
        : ADMIN_REPORT_CATEGORIES[0],
    );
    setClsPriority(ticket.priority);
    setClsUrgency(ticket.urgencyScore);
    setClsAgencyId(ticket.agencyId);
    setClsReason("");
  };

  const openSlaModal = (ticket: AdminTicketRow) => {
    setActionError(null);
    setFeedback(null);
    setSlaTarget(ticket);
    setSlaMinutes(ticket.slaDurationMinutes);
    setSlaReason("");
  };

  const submitClassification = async () => {
    if (!classTarget || busyRef.current || busy) return;
    busyRef.current = true;
    setBusy(true);
    setActionError(null);
    try {
      const res = await staffFetch(
        `/api/admin/tickets/${classTarget.id}/classification`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            category: clsCategory,
            priority: clsPriority,
            urgencyScore: Number(clsUrgency),
            agencyId: clsAgencyId,
            reason: clsReason.trim(),
          }),
        },
      );
      const json = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!res.ok) {
        setActionError(json?.error ?? "Gagal memperbarui klasifikasi tiket.");
        return;
      }
      setFeedback(
        `Klasifikasi tiket ${classTarget.trackingCode} berhasil diperbarui.`,
      );
      setClassTarget(null);
      router.refresh();
    } catch {
      setActionError("Terjadi gangguan koneksi ke server.");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const submitSla = async () => {
    if (!slaTarget || busyRef.current || busy) return;
    busyRef.current = true;
    setBusy(true);
    setActionError(null);
    try {
      const res = await staffFetch(`/api/admin/tickets/${slaTarget.id}/sla`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slaDurationMinutes: Number(slaMinutes),
          reason: slaReason.trim(),
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!res.ok) {
        setActionError(json?.error ?? "Gagal memperbarui target SLA.");
        return;
      }
      setFeedback(
        `Target SLA tiket ${slaTarget.trackingCode} berhasil diperbarui.`,
      );
      setSlaTarget(null);
      router.refresh();
    } catch {
      setActionError("Terjadi gangguan koneksi ke server.");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-primary">
          Semua Laporan (Lintas Instansi)
        </h1>
        <p className="text-sm text-muted-foreground">
          Admin dapat memantau seluruh laporan, mengoreksi klasifikasi, dan
          menyesuaikan SLA dengan alasan tercatat.
        </p>
      </div>

      {!data.configured && (
        <div className="flex items-start gap-2.5 rounded-lg border border-sla-warning/40 bg-sla-warning/10 p-3.5 text-xs text-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-sla-warning" />
          <span>
            Layanan database belum aktif di lingkungan ini. Daftar laporan akan
            tampil setelah konfigurasi backend tersedia.
          </span>
        </div>
      )}

      {data.loadError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-destructive/40 bg-destructive/10 p-3.5 text-xs text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>Gagal memuat daftar seluruh laporan dari server.</span>
        </div>
      )}

      {data.truncated && (
        <div className="flex items-start gap-2.5 rounded-lg border border-sla-warning/40 bg-sla-warning/10 p-3 text-xs text-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-sla-warning" />
          <span>
            Menampilkan 1.000 laporan terbaru dari total {data.totalCount}{" "}
            laporan tersimpan.
          </span>
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className="rounded-lg border border-sla-safe/40 bg-sla-safe/10 p-3 text-xs font-medium text-sla-safe"
        >
          {feedback}
        </div>
      )}

      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kode atau judul..."
              className="pl-9"
              aria-label="Cari laporan"
            />
          </div>
          <select
            value={agencyFilter}
            onChange={(e) => {
              const val = e.target.value;
              setAgencyFilter(val);
              navigateWithFilters({ agencyId: val, page: 1 });
            }}
            className="h-10 rounded-md border bg-card px-2.5 text-xs"
            aria-label="Filter instansi"
          >
            <option value="ALL">Semua Instansi</option>
            {data.agencies.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => {
              const val = e.target.value;
              setStatusFilter(val);
              navigateWithFilters({ status: val, page: 1 });
            }}
            className="h-10 rounded-md border bg-card px-2.5 text-xs"
            aria-label="Filter status"
          >
            <option value="ALL">Semua Status</option>
            {(
              Object.keys(STATUS_LABELS) as Array<keyof typeof STATUS_LABELS>
            ).map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </select>
          <select
            value={priorityFilter}
            onChange={(e) => {
              const val = e.target.value;
              setPriorityFilter(val);
              navigateWithFilters({ priority: val, page: 1 });
            }}
            className="h-10 rounded-md border bg-card px-2.5 text-xs"
            aria-label="Filter prioritas"
          >
            <option value="ALL">Semua Prioritas</option>
            {(
              Object.keys(PRIORITY_LABELS) as Array<
                keyof typeof PRIORITY_LABELS
              >
            ).map((p) => (
              <option key={p} value={p}>
                {PRIORITY_LABELS[p]}
              </option>
            ))}
          </select>
          <select
            value={slaFilter}
            onChange={(e) => {
              const val = e.target.value;
              setSlaFilter(val);
              navigateWithFilters({ sla: val, page: 1 });
            }}
            className="h-10 rounded-md border bg-card px-2.5 text-xs"
            aria-label="Filter SLA"
          >
            <option value="ALL">Semua SLA</option>
            <option value="SAFE">Aman</option>
            <option value="WARNING">Mendekati SLA</option>
            <option value="OVERDUE">Terlambat</option>
          </select>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Daftar Seluruh Tiket ({data.totalCount})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Kode</TableHead>
                <TableHead>Judul</TableHead>
                <TableHead>Instansi</TableHead>
                <TableHead>Prioritas</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>SLA</TableHead>
                <TableHead>Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginated.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="py-8 text-center text-muted-foreground"
                  >
                    Tidak ada laporan yang cocok dengan filter.
                  </TableCell>
                </TableRow>
              ) : (
                paginated.map((t) => {
                  const isClosed =
                    t.status === "COMPLETED" || t.status === "REJECTED";
                  return (
                    <TableRow key={t.id}>
                      <TableCell className="font-mono font-semibold text-primary">
                        {t.trackingCode}
                        {t.isEscalated && (
                          <Badge variant="overdue" className="ml-1.5 text-[10px]">
                            Escalated
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="max-w-[220px] truncate font-medium">
                        {t.title}
                      </TableCell>
                      <TableCell className="text-xs">{t.agencyCode}</TableCell>
                      <TableCell>
                        <PriorityBadge priority={t.priority} />
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={t.status} />
                      </TableCell>
                      <TableCell>
                        <SlaBadge
                          ticket={t}
                          nowMs={nowMs}
                          slaMode={data.slaMode}
                        />
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1.5">
                          <Button size="sm" variant="outline" asChild>
                            <Link href={`/officer/tickets/${t.id}`}>Detail</Link>
                          </Button>
                          {!isClosed && (
                            <>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => openClassificationModal(t)}
                              >
                                Koreksi
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => openSlaModal(t)}
                              >
                                Ubah SLA
                              </Button>
                            </>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>

          <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
            <span>
              Halaman {safePage} dari {totalPages}
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={safePage <= 1}
                onClick={() =>
                  navigateWithFilters({ page: Math.max(1, safePage - 1) })
                }
              >
                Sebelumnya
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={safePage >= totalPages}
                onClick={() =>
                  navigateWithFilters({
                    page: Math.min(totalPages, safePage + 1),
                  })
                }
              >
                Berikutnya
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Classification Correction Modal */}
      <Dialog
        open={Boolean(classTarget)}
        onOpenChange={(open) => !busy && !open && setClassTarget(null)}
      >
        <DialogContent hideCloseButton={busy}>
          <DialogHeader>
            <DialogTitle>
              Koreksi Klasifikasi — {classTarget?.trackingCode}
            </DialogTitle>
            <DialogDescription>
              Perubahan instansi atau prioritas tidak me-reset target SLA dan
              akan dicatat ke dalam audit trail.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            {actionError && (
              <div
                role="alert"
                className="rounded-md border border-destructive/40 bg-destructive/10 p-2.5 text-xs text-destructive"
              >
                {actionError}
              </div>
            )}
            <div>
              <label
                htmlFor="cls-category"
                className="mb-1 block text-xs font-medium"
              >
                Kategori
              </label>
              <select
                id="cls-category"
                value={clsCategory}
                onChange={(e) => setClsCategory(e.target.value)}
                className="h-10 w-full rounded-md border bg-card px-2.5 text-sm"
              >
                {ADMIN_REPORT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="cls-priority"
                  className="mb-1 block text-xs font-medium"
                >
                  Prioritas
                </label>
                <select
                  id="cls-priority"
                  value={clsPriority}
                  onChange={(e) =>
                    setClsPriority(e.target.value as TicketPriority)
                  }
                  className="h-10 w-full rounded-md border bg-card px-2.5 text-sm"
                >
                  {(
                    Object.keys(PRIORITY_LABELS) as Array<
                      keyof typeof PRIORITY_LABELS
                    >
                  ).map((p) => (
                    <option key={p} value={p}>
                      {PRIORITY_LABELS[p]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="cls-urgency"
                  className="mb-1 block text-xs font-medium"
                >
                  Skor Urgensi (0–100)
                </label>
                <Input
                  id="cls-urgency"
                  type="number"
                  min={0}
                  max={100}
                  value={clsUrgency}
                  onChange={(e) => setClsUrgency(Number(e.target.value))}
                />
              </div>
            </div>
            <div>
              <label
                htmlFor="cls-agency"
                className="mb-1 block text-xs font-medium"
              >
                Instansi Penanggung Jawab
              </label>
              <select
                id="cls-agency"
                value={clsAgencyId}
                onChange={(e) => setClsAgencyId(e.target.value)}
                className="h-10 w-full rounded-md border bg-card px-2.5 text-sm"
              >
                {inactiveSelectedAgency && (
                  <option value={inactiveSelectedAgency.id}>
                    {inactiveSelectedAgency.name} (
                    {inactiveSelectedAgency.code}) (Nonaktif)
                  </option>
                )}
                {activeAgencies.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.code})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="cls-reason"
                className="mb-1 block text-xs font-medium"
              >
                Alasan Koreksi <span className="text-destructive">*</span>
              </label>
              <Input
                id="cls-reason"
                value={clsReason}
                onChange={(e) => setClsReason(e.target.value)}
                placeholder="Wajib diisi (min. 5 karakter)"
                maxLength={500}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => setClassTarget(null)}
            >
              Batal
            </Button>
            <Button
              disabled={busy || clsReason.trim().length < 5 || !clsAgencyId}
              onClick={submitClassification}
            >
              {busy ? "Menyimpan..." : "Simpan Klasifikasi"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* SLA Override Modal */}
      <Dialog
        open={Boolean(slaTarget)}
        onOpenChange={(open) => !busy && !open && setSlaTarget(null)}
      >
        <DialogContent hideCloseButton={busy}>
          <DialogHeader>
            <DialogTitle>Ubah Target SLA — {slaTarget?.trackingCode}</DialogTitle>
            <DialogDescription>
              Batas waktu dihitung ulang dari waktu laporan dibuat menggunakan
              mode {data.slaMode}. Alasan wajib diisi dan diaudit.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            {actionError && (
              <div
                role="alert"
                className="rounded-md border border-destructive/40 bg-destructive/10 p-2.5 text-xs text-destructive"
              >
                {actionError}
              </div>
            )}
            <div>
              <label
                htmlFor="tickets-sla-minutes"
                className="mb-1 block text-xs font-medium"
              >
                Durasi SLA Baru (menit)
              </label>
              <Input
                id="tickets-sla-minutes"
                type="number"
                min={15}
                max={60 * 24 * 90}
                value={slaMinutes}
                onChange={(e) => setSlaMinutes(Number(e.target.value))}
              />
            </div>
            <div>
              <label
                htmlFor="tickets-sla-reason"
                className="mb-1 block text-xs font-medium"
              >
                Alasan Perubahan SLA <span className="text-destructive">*</span>
              </label>
              <Input
                id="tickets-sla-reason"
                value={slaReason}
                onChange={(e) => setSlaReason(e.target.value)}
                placeholder="Wajib diisi (min. 5 karakter)"
                maxLength={500}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => setSlaTarget(null)}
            >
              Batal
            </Button>
            <Button
              disabled={busy || slaReason.trim().length < 5 || slaMinutes < 15}
              onClick={submitSla}
            >
              {busy ? "Menyimpan..." : "Simpan Target SLA"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
