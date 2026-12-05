"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { staffFetch } from "@/lib/client/fetch-with-timeout";
import type {
  AdminAgenciesData,
  AdminAgencySummaryRow,
} from "@/lib/server/admin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { AlertCircle, Building2, Info, Pencil, Plus, Search } from "lucide-react";

export function AdminAgenciesView({ data }: { data: AdminAgenciesData }) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">(
    "ALL",
  );
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Add modal
  const [addOpen, setAddOpen] = useState(false);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");

  // Edit modal
  const [editTarget, setEditTarget] = useState<AdminAgencySummaryRow | null>(
    null,
  );
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.agencies.filter((a) => {
      if (
        q &&
        !a.name.toLowerCase().includes(q) &&
        !a.code.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (statusFilter === "ACTIVE" && !a.isActive) return false;
      if (statusFilter === "INACTIVE" && a.isActive) return false;
      return true;
    });
  }, [data.agencies, search, statusFilter]);

  const handleAdd = async () => {
    if (busyRef.current || busy || !name.trim() || !code.trim()) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await staffFetch("/api/admin/agencies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          code: code.trim().toUpperCase(),
          description: description.trim(),
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!res.ok) {
        setError(json?.error ?? "Gagal menambahkan instansi.");
        return;
      }
      setFeedback(`Instansi "${name.trim()}" berhasil ditambahkan.`);
      setAddOpen(false);
      setName("");
      setCode("");
      setDescription("");
      router.refresh();
    } catch {
      setError("Terjadi gangguan koneksi ke server.");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const openEdit = (ag: AdminAgencySummaryRow) => {
    setError(null);
    setFeedback(null);
    setEditTarget(ag);
    setEditName(ag.name);
    setEditDescription(ag.description ?? "");
  };

  const handleEdit = async () => {
    if (busyRef.current || busy || !editTarget || !editName.trim()) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      const res = await staffFetch(`/api/admin/agencies/${editTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName.trim(),
          description: editDescription.trim(),
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!res.ok) {
        setError(json?.error ?? "Gagal memperbarui instansi.");
        return;
      }
      setFeedback(`Instansi "${editName.trim()}" berhasil diperbarui.`);
      setEditTarget(null);
      router.refresh();
    } catch {
      setError("Terjadi gangguan koneksi ke server.");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const handleToggleActive = async (ag: AdminAgencySummaryRow) => {
    if (busyRef.current || busy) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await staffFetch(`/api/admin/agencies/${ag.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !ag.isActive }),
      });
      const json = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!res.ok) {
        setError(json?.error ?? "Gagal mengubah status instansi.");
        return;
      }
      setFeedback(
        `Instansi ${ag.code} kini berstatus ${!ag.isActive ? "Aktif" : "Nonaktif"}.`,
      );
      router.refresh();
    } catch {
      setError("Terjadi gangguan koneksi ke server.");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-primary">
            Manajemen Instansi
          </h1>
          <p className="text-sm text-muted-foreground">
            Kelola daftar instansi, status aktif, dan pantau performa SLA.
          </p>
        </div>
        <Button
          disabled={!data.configured}
          onClick={() => {
            setError(null);
            setAddOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          Tambah Instansi
        </Button>
      </div>

      {!data.configured && (
        <div className="flex items-start gap-2.5 rounded-lg border border-sla-warning/40 bg-sla-warning/10 p-3.5 text-xs text-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-sla-warning" />
          <span>
            Layanan database belum aktif. Pengelolaan instansi membutuhkan
            konfigurasi backend aktif.
          </span>
        </div>
      )}

      {data.loadError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-destructive/40 bg-destructive/10 p-3.5 text-xs text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>Gagal memuat daftar instansi dari server.</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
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
        <CardContent className="flex flex-wrap gap-3 p-4">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama atau kode instansi..."
              className="pl-9"
              aria-label="Cari instansi"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "ALL" | "ACTIVE" | "INACTIVE")
            }
            className="h-10 rounded-md border bg-card px-3 text-sm"
            aria-label="Filter status instansi"
          >
            <option value="ALL">Semua Status</option>
            <option value="ACTIVE">Aktif</option>
            <option value="INACTIVE">Nonaktif</option>
          </select>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        {filtered.length === 0 ? (
          <Card className="md:col-span-2">
            <CardContent className="py-8 text-center text-sm text-muted-foreground">
              Tidak ada instansi yang cocok.
            </CardContent>
          </Card>
        ) : (
          filtered.map((ag) => (
            <Card key={ag.id}>
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <CardTitle className="flex items-center gap-2 text-primary">
                      <Building2 className="h-4 w-4 text-accent-strong" />
                      {ag.name}
                    </CardTitle>
                    <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                      Kode: {ag.code}
                    </p>
                    <CardDescription className="mt-1">
                      {ag.description || "Instansi layanan publik."}
                    </CardDescription>
                  </div>
                  <Badge variant={ag.isActive ? "safe" : "secondary"}>
                    {ag.isActive ? "Aktif" : "Nonaktif"}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-2 rounded-md border bg-muted/40 p-3 text-center text-xs sm:grid-cols-4">
                  <div>
                    <span className="text-muted-foreground">Petugas</span>
                    <p className="font-bold text-primary">{ag.staffCount}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Laporan</span>
                    <p className="font-bold text-primary">{ag.ticketCount}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Selesai</span>
                    <p className="font-bold text-sla-safe">
                      {ag.completedTicketCount}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">SLA</span>
                    <p className="font-bold text-accent-strong">
                      {ag.onTimePct}%
                    </p>
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={busy}
                    onClick={() => openEdit(ag)}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Ubah
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => handleToggleActive(ag)}
                  >
                    {ag.isActive ? "Nonaktifkan" : "Aktifkan"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Add Modal */}
      <Dialog
        open={addOpen}
        onOpenChange={(open) => !busy && setAddOpen(open)}
      >
        <DialogContent hideCloseButton={busy}>
          <DialogHeader>
            <DialogTitle>Tambah Instansi Baru</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            {error && (
              <div
                role="alert"
                className="rounded-md border border-destructive/40 bg-destructive/10 p-2.5 text-xs text-destructive"
              >
                {error}
              </div>
            )}
            <div>
              <label
                htmlFor="ag-add-name"
                className="mb-1 block text-xs font-medium"
              >
                Nama Instansi
              </label>
              <Input
                id="ag-add-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Dinas Pemadam Kebakaran"
                maxLength={120}
              />
            </div>
            <div>
              <label
                htmlFor="ag-add-code"
                className="mb-1 block text-xs font-medium"
              >
                Kode Instansi (Unik, huruf kapital)
              </label>
              <Input
                id="ag-add-code"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="DAMKAR"
                maxLength={20}
                className="font-mono uppercase"
              />
            </div>
            <div>
              <label
                htmlFor="ag-add-desc"
                className="mb-1 block text-xs font-medium"
              >
                Deskripsi
              </label>
              <Input
                id="ag-add-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Tugas pokok instansi..."
                maxLength={500}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => setAddOpen(false)}
            >
              Batal
            </Button>
            <Button
              onClick={handleAdd}
              disabled={busy || name.trim().length < 3 || code.trim().length < 2}
            >
              {busy ? "Menyimpan..." : "Simpan Instansi"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Modal */}
      <Dialog
        open={Boolean(editTarget)}
        onOpenChange={(open) => !busy && !open && setEditTarget(null)}
      >
        <DialogContent hideCloseButton={busy}>
          <DialogHeader>
            <DialogTitle>Ubah Instansi — {editTarget?.code}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            {error && (
              <div
                role="alert"
                className="rounded-md border border-destructive/40 bg-destructive/10 p-2.5 text-xs text-destructive"
              >
                {error}
              </div>
            )}
            <div>
              <label
                htmlFor="ag-edit-name"
                className="mb-1 block text-xs font-medium"
              >
                Nama Instansi
              </label>
              <Input
                id="ag-edit-name"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                maxLength={120}
              />
            </div>
            <div>
              <label
                htmlFor="ag-edit-desc"
                className="mb-1 block text-xs font-medium"
              >
                Deskripsi
              </label>
              <Input
                id="ag-edit-desc"
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                maxLength={500}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => setEditTarget(null)}
            >
              Batal
            </Button>
            <Button
              onClick={handleEdit}
              disabled={busy || editName.trim().length < 3}
            >
              {busy ? "Menyimpan..." : "Simpan Perubahan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
