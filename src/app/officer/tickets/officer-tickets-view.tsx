"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  PRIORITY_LABELS,
  STATUS_LABELS,
  type SlaMode,
} from "@/lib/sla";
import { REPORT_CATEGORIES } from "@/lib/validations/report";
import type { OfficerTicketRow } from "@/lib/server/officer";
import {
  PriorityBadge,
  SlaBadge,
  StatusBadge,
} from "@/components/shared/status-badges";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { AlertCircle, Info, Search } from "lucide-react";

const WIB_DATE_FORMATTER = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

interface OfficerTicketsFilters {
  q: string;
  category: string;
  status: string;
  priority: string;
  sla: string;
  sort: "DATE_DESC" | "SLA_ASC" | "URGENCY_DESC";
}

interface OfficerTicketsViewProps {
  data: {
    configured: boolean;
    loadError: boolean;
    slaMode: SlaMode;
    agencyName: string;
    fetchedAtMs: number;
    page: number;
    pageSize: number;
    totalCount: number;
    totalPages: number;
    tickets: OfficerTicketRow[];
  };
  initialFilters: OfficerTicketsFilters;
}

export function OfficerTicketsView({
  data,
  initialFilters,
}: OfficerTicketsViewProps) {
  const router = useRouter();
  const [search, setSearch] = useState(initialFilters.q);
  const [categoryFilter, setCategoryFilter] = useState(initialFilters.category);
  const [statusFilter, setStatusFilter] = useState(
    initialFilters.status in STATUS_LABELS ? initialFilters.status : "ALL",
  );
  const [priorityFilter, setPriorityFilter] = useState(
    initialFilters.priority in PRIORITY_LABELS
      ? initialFilters.priority
      : "ALL",
  );
  const [slaFilter, setSlaFilter] = useState(
    ["SAFE", "WARNING", "OVERDUE"].includes(initialFilters.sla)
      ? initialFilters.sla
      : "ALL",
  );
  const [sortBy, setSortBy] = useState<
    "DATE_DESC" | "SLA_ASC" | "URGENCY_DESC"
  >(initialFilters.sort);
  const [nowMs, setNowMs] = useState(data.fetchedAtMs);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const navigateWithFilters = (
    next: Partial<OfficerTicketsFilters> & { page?: number },
  ) => {
    const qVal = next.q !== undefined ? next.q : search;
    const categoryVal =
      next.category !== undefined ? next.category : categoryFilter;
    const statusVal = next.status !== undefined ? next.status : statusFilter;
    const priorityVal =
      next.priority !== undefined ? next.priority : priorityFilter;
    const slaVal = next.sla !== undefined ? next.sla : slaFilter;
    const sortVal = next.sort !== undefined ? next.sort : sortBy;
    const pageVal = next.page ?? 1;

    const params = new URLSearchParams();
    if (qVal.trim()) params.set("q", qVal.trim());
    if (categoryVal !== "ALL") params.set("category", categoryVal);
    if (statusVal !== "ALL") params.set("status", statusVal);
    if (priorityVal !== "ALL") params.set("priority", priorityVal);
    if (slaVal !== "ALL") params.set("sla", slaVal);
    if (sortVal !== "DATE_DESC") params.set("sort", sortVal);
    if (pageVal > 1) params.set("page", String(pageVal));

    const qs = params.toString();
    router.push(qs ? `/officer/tickets?${qs}` : "/officer/tickets");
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-primary">
          Manajemen Laporan — {data.agencyName}
        </h1>
        <p className="text-sm text-muted-foreground">
          Cari, filter, dan kelola laporan yang ditugaskan ke instansi Anda.
        </p>
      </div>

      {!data.configured && (
        <div className="flex items-start gap-2.5 rounded-lg border border-sla-warning/40 bg-sla-warning/10 p-3.5 text-xs text-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-sla-warning" />
          <span>
            Layanan database belum aktif di lingkungan ini. Daftar tiket akan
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
          <span>
            Gagal memuat daftar tiket dari server. Silakan muat ulang halaman.
          </span>
        </div>
      )}

      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-3 lg:grid-cols-6">
          <div className="relative sm:col-span-2">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kode, judul, lokasi..."
              className="pl-9"
              aria-label="Cari tiket"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => {
              const val = e.target.value;
              setCategoryFilter(val);
              navigateWithFilters({ category: val, page: 1 });
            }}
            className="h-10 rounded-md border bg-card px-2.5 text-xs"
            aria-label="Filter kategori"
          >
            <option value="ALL">Semua Kategori</option>
            {REPORT_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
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
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <CardTitle className="text-base">
            Daftar Tiket ({data.totalCount})
          </CardTitle>
          <select
            value={sortBy}
            onChange={(e) => {
              const val = e.target.value as
                | "DATE_DESC"
                | "SLA_ASC"
                | "URGENCY_DESC";
              setSortBy(val);
              navigateWithFilters({ sort: val, page: 1 });
            }}
            className="h-8 rounded-md border bg-card px-2 text-xs"
            aria-label="Urutkan daftar tiket"
          >
            <option value="DATE_DESC">Terbaru Masuk</option>
            <option value="SLA_ASC">SLA Terdekat</option>
            <option value="URGENCY_DESC">Skor Urgensi Tertinggi</option>
          </select>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Ticket ID</TableHead>
                <TableHead>Judul</TableHead>
                <TableHead>Kategori</TableHead>
                <TableHead>Lokasi</TableHead>
                <TableHead>Prioritas</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>SLA</TableHead>
                <TableHead>Tanggal</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginated.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={8}
                    className="text-center text-muted-foreground py-8"
                  >
                    Tidak ada laporan yang cocok dengan filter.
                  </TableCell>
                </TableRow>
              ) : (
                paginated.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell>
                      <Link
                        href={`/officer/tickets/${t.id}`}
                        className="font-mono font-semibold text-primary hover:underline"
                      >
                        {t.trackingCode}
                      </Link>
                    </TableCell>
                    <TableCell className="max-w-[240px] truncate font-medium">
                      <Link
                        href={`/officer/tickets/${t.id}`}
                        className="hover:underline"
                      >
                        {t.title}
                      </Link>
                    </TableCell>
                    <TableCell className="text-xs">{t.category}</TableCell>
                    <TableCell className="text-xs text-muted-foreground max-w-[180px] truncate">
                      {t.locationText}
                    </TableCell>
                    <TableCell>
                      <PriorityBadge priority={t.priority} />
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={t.status} />
                    </TableCell>
                    <TableCell>
                      <SlaBadge ticket={t} nowMs={nowMs} slaMode={data.slaMode} />
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {WIB_DATE_FORMATTER.format(new Date(t.createdAt))}
                    </TableCell>
                  </TableRow>
                ))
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
    </div>
  );
}
