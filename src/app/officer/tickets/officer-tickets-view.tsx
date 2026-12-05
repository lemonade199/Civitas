"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  PRIORITY_LABELS,
  STATUS_LABELS,
  getSlaMetrics,
  type SlaMode,
} from "@/lib/sla";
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

const PAGE_SIZE = 8;

interface OfficerTicketsViewProps {
  data: {
    configured: boolean;
    loadError: boolean;
    slaMode: SlaMode;
    agencyName: string;
    fetchedAtMs: number;
    tickets: OfficerTicketRow[];
  };
  initialStatus: string;
  initialSla: string;
}

export function OfficerTicketsView({
  data,
  initialStatus,
  initialSla,
}: OfficerTicketsViewProps) {
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState(
    initialStatus in STATUS_LABELS ? initialStatus : "ALL",
  );
  const [priorityFilter, setPriorityFilter] = useState("ALL");
  const [slaFilter, setSlaFilter] = useState(
    ["SAFE", "WARNING", "OVERDUE"].includes(initialSla) ? initialSla : "ALL",
  );
  const [sortBy, setSortBy] = useState<
    "DATE_DESC" | "SLA_ASC" | "URGENCY_DESC"
  >("DATE_DESC");
  const [page, setPage] = useState(1);
  const [nowMs, setNowMs] = useState(data.fetchedAtMs);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const categories = useMemo(
    () => Array.from(new Set(data.tickets.map((t) => t.category))),
    [data.tickets],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = data.tickets.filter((t) => {
      if (
        q &&
        !t.trackingCode.toLowerCase().includes(q) &&
        !t.title.toLowerCase().includes(q) &&
        !t.locationText.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (categoryFilter !== "ALL" && t.category !== categoryFilter) {
        return false;
      }
      if (statusFilter !== "ALL" && t.status !== statusFilter) return false;
      if (priorityFilter !== "ALL" && t.priority !== priorityFilter) {
        return false;
      }
      if (
        slaFilter !== "ALL" &&
        getSlaMetrics(t, nowMs, data.slaMode).health !== slaFilter
      ) {
        return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "SLA_ASC") {
        return (
          getSlaMetrics(a, nowMs, data.slaMode).remainingMs -
          getSlaMetrics(b, nowMs, data.slaMode).remainingMs
        );
      }
      if (sortBy === "URGENCY_DESC") {
        return b.urgencyScore - a.urgencyScore;
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [
    data.tickets,
    search,
    categoryFilter,
    statusFilter,
    priorityFilter,
    slaFilter,
    sortBy,
    nowMs,
    data.slaMode,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  );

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
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari kode, judul, lokasi..."
              className="pl-9"
              aria-label="Cari tiket"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-md border bg-card px-2.5 text-xs"
            aria-label="Filter kategori"
          >
            <option value="ALL">Semua Kategori</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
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
              setPriorityFilter(e.target.value);
              setPage(1);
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
              setSlaFilter(e.target.value);
              setPage(1);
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
            Daftar Tiket ({filtered.length})
          </CardTitle>
          <select
            value={sortBy}
            onChange={(e) => {
              setSortBy(
                e.target.value as "DATE_DESC" | "SLA_ASC" | "URGENCY_DESC",
              );
              setPage(1);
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
                      {new Date(t.createdAt).toLocaleDateString("id-ID")}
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
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Sebelumnya
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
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
