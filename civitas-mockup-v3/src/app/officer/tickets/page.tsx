"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useCivitas } from "@/context/civitas-context";
import { PRIORITY_LABELS, STATUS_LABELS, getSlaMetrics } from "@/lib/sla";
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
import { Search } from "lucide-react";

const PAGE_SIZE = 8;

export default function OfficerTicketsPage() {
  const { tickets, agencies, activeOfficerAgencyId } = useCivitas();
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [priorityFilter, setPriorityFilter] = useState("ALL");
  const [slaFilter, setSlaFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState<"DATE_DESC" | "SLA_ASC">("DATE_DESC");
  const [page, setPage] = useState(1);

  const agency = agencies.find((a) => a.id === activeOfficerAgencyId);
  const agencyTickets = useMemo(
    () => tickets.filter((t) => t.agencyId === activeOfficerAgencyId),
    [tickets, activeOfficerAgencyId],
  );
  const categories = useMemo(
    () => Array.from(new Set(agencyTickets.map((t) => t.category))),
    [agencyTickets],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = agencyTickets.filter((t) => {
      if (
        q &&
        !t.trackingCode.toLowerCase().includes(q) &&
        !t.title.toLowerCase().includes(q) &&
        !t.location.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (categoryFilter !== "ALL" && t.category !== categoryFilter)
        return false;
      if (statusFilter !== "ALL" && t.status !== statusFilter) return false;
      if (priorityFilter !== "ALL" && t.priority !== priorityFilter)
        return false;
      if (slaFilter !== "ALL" && getSlaMetrics(t).health !== slaFilter)
        return false;
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "SLA_ASC") {
        return getSlaMetrics(a).remainingMs - getSlaMetrics(b).remainingMs;
      }
      return (
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    });
  }, [
    agencyTickets,
    search,
    categoryFilter,
    statusFilter,
    priorityFilter,
    slaFilter,
    sortBy,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-primary">
          Manajemen Laporan — {agency?.name}
        </h1>
        <p className="text-sm text-muted-foreground">
          Cari, filter, dan kelola laporan yang ditugaskan ke instansi Anda.
        </p>
      </div>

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
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-md border bg-card px-2.5 text-xs"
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
          >
            <option value="ALL">Semua Status</option>
            {(Object.keys(STATUS_LABELS) as Array<keyof typeof STATUS_LABELS>).map(
              (s) => (
                <option key={s} value={s}>
                  {STATUS_LABELS[s]}
                </option>
              ),
            )}
          </select>
          <select
            value={priorityFilter}
            onChange={(e) => {
              setPriorityFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-md border bg-card px-2.5 text-xs"
          >
            <option value="ALL">Semua Prioritas</option>
            {(
              Object.keys(PRIORITY_LABELS) as Array<keyof typeof PRIORITY_LABELS>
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
          >
            <option value="ALL">Semua SLA</option>
            <option value="SAFE">Aman</option>
            <option value="WARNING">Mendekati SLA</option>
            <option value="OVERDUE">Terlambat</option>
          </select>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">
            Daftar Tiket ({filtered.length})
          </CardTitle>
          <select
            value={sortBy}
            onChange={(e) =>
              setSortBy(e.target.value as "DATE_DESC" | "SLA_ASC")
            }
            className="h-8 rounded-md border bg-card px-2 text-xs"
          >
            <option value="DATE_DESC">Terbaru Masuk</option>
            <option value="SLA_ASC">SLA Terdekat</option>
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
                    <TableCell className="text-xs text-muted-foreground">
                      {t.location}
                    </TableCell>
                    <TableCell>
                      <PriorityBadge priority={t.priority} />
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={t.status} />
                    </TableCell>
                    <TableCell>
                      <SlaBadge ticket={t} />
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
              Halaman {page} dari {totalPages}
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                Sebelumnya
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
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
