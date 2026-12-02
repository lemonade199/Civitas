"use client";

import { useMemo, useState } from "react";
import { useCivitas } from "@/context/civitas-context";
import { getSlaMetrics } from "@/lib/sla";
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
import { Building2, Plus, Search } from "lucide-react";

export default function AdminAgenciesPage() {
  const { agencies, tickets, users, addAgency, updateAgency } = useCivitas();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">(
    "ALL",
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [shortName, setShortName] = useState("");
  const [description, setDescription] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return agencies.filter((a) => {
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
  }, [agencies, search, statusFilter]);

  const handleAdd = () => {
    if (!name.trim() || !code.trim()) return;
    addAgency({
      name: name.trim(),
      code: code.trim().toUpperCase(),
      shortName: shortName.trim() || code.trim().toUpperCase(),
      description: description.trim() || "Instansi layanan publik.",
      isActive: true,
    });
    setModalOpen(false);
    setName("");
    setCode("");
    setShortName("");
    setDescription("");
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
        <Button onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" />
          Tambah Instansi
        </Button>
      </div>

      <Card>
        <CardContent className="flex flex-wrap gap-3 p-4">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama atau kode instansi..."
              className="pl-9"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "ALL" | "ACTIVE" | "INACTIVE")
            }
            className="h-10 rounded-md border bg-card px-3 text-sm"
          >
            <option value="ALL">Semua Status</option>
            <option value="ACTIVE">Aktif</option>
            <option value="INACTIVE">Nonaktif</option>
          </select>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        {filtered.map((ag) => {
          const agTickets = tickets.filter((t) => t.agencyId === ag.id);
          const agUsers = users.filter((u) => u.agencyId === ag.id);
          const done = agTickets.filter((t) => t.status === "COMPLETED");
          const onTime = done.filter(
            (t) => getSlaMetrics(t).health === "COMPLETED_ONTIME",
          ).length;
          const slaPct =
            done.length > 0 ? Math.round((onTime / done.length) * 100) : 0;

          return (
            <Card key={ag.id}>
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <CardTitle className="flex items-center gap-2 text-primary">
                      <Building2 className="h-4 w-4 text-accent-strong" />
                      {ag.name}
                    </CardTitle>
                    <CardDescription className="mt-1">
                      {ag.description}
                    </CardDescription>
                  </div>
                  <Badge variant={ag.isActive ? "safe" : "secondary"}>
                    {ag.isActive ? "Aktif" : "Nonaktif"}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-4 gap-2 rounded-md border bg-muted/40 p-3 text-center text-xs">
                  <div>
                    <span className="text-muted-foreground">Petugas</span>
                    <p className="font-bold text-primary">{agUsers.length}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Laporan</span>
                    <p className="font-bold text-primary">{agTickets.length}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Selesai</span>
                    <p className="font-bold text-sla-safe">{done.length}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">SLA</span>
                    <p className="font-bold text-accent-strong">{slaPct}%</p>
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      updateAgency(ag.id, { isActive: !ag.isActive })
                    }
                  >
                    {ag.isActive ? "Nonaktifkan" : "Aktifkan"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Tambah Instansi Baru</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            <div>
              <label className="mb-1 block text-xs font-medium">
                Nama Instansi
              </label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Dinas Pemadam Kebakaran"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Kode</label>
                <Input
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="DAMKAR"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">
                  Nama Singkat
                </label>
                <Input
                  value={shortName}
                  onChange={(e) => setShortName(e.target.value)}
                  placeholder="Damkar"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">
                Deskripsi
              </label>
              <Input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Tugas pokok instansi..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Batal
            </Button>
            <Button onClick={handleAdd} disabled={!name.trim() || !code.trim()}>
              Simpan Instansi
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
