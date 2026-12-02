"use client";

import { useMemo, useState } from "react";
import { useCivitas } from "@/context/civitas-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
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
import { Plus, Search } from "lucide-react";

export default function AdminUsersPage() {
  const { users, agencies, addUser, updateUser } = useCivitas();
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [agencyFilter, setAgencyFilter] = useState("ALL");

  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"OFFICER" | "ADMIN">("OFFICER");
  const [agencyId, setAgencyId] = useState("ag-dishub");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (
        q &&
        !u.name.toLowerCase().includes(q) &&
        !u.email.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (roleFilter !== "ALL" && u.role !== roleFilter) return false;
      if (agencyFilter !== "ALL" && u.agencyId !== agencyFilter) return false;
      return true;
    });
  }, [users, search, roleFilter, agencyFilter]);

  const handleAdd = () => {
    if (!name.trim() || !email.trim()) return;
    addUser({
      name: name.trim(),
      email: email.trim(),
      role,
      agencyId: role === "ADMIN" ? null : agencyId,
      isActive: true,
    });
    setModalOpen(false);
    setName("");
    setEmail("");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-primary">
            Manajemen Pengguna & Petugas
          </h1>
          <p className="text-sm text-muted-foreground">
            Kelola akun Admin dan Petugas Instansi beserta penugasan
            instansinya.
          </p>
        </div>
        <Button onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" />
          Tambah Petugas
        </Button>
      </div>

      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-3">
          <div className="relative">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama atau email..."
              className="pl-9"
            />
          </div>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="h-10 rounded-md border bg-card px-3 text-sm"
          >
            <option value="ALL">Semua Role</option>
            <option value="ADMIN">ADMIN</option>
            <option value="OFFICER">OFFICER</option>
          </select>
          <select
            value={agencyFilter}
            onChange={(e) => setAgencyFilter(e.target.value)}
            className="h-10 rounded-md border bg-card px-3 text-sm"
          >
            <option value="ALL">Semua Instansi</option>
            {agencies.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Daftar Akun Staf ({filtered.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nama</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Instansi</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((u) => {
                const ag = agencies.find((a) => a.id === u.agencyId);
                return (
                  <TableRow key={u.id}>
                    <TableCell className="font-semibold">{u.name}</TableCell>
                    <TableCell className="text-xs font-mono">
                      {u.email}
                    </TableCell>
                    <TableCell>
                      <Badge variant={u.role === "ADMIN" ? "default" : "secondary"}>
                        {u.role}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs">
                      {u.role === "ADMIN" ? "Lintas Instansi" : ag?.name ?? "-"}
                    </TableCell>
                    <TableCell>
                      <Badge variant={u.isActive ? "safe" : "secondary"}>
                        {u.isActive ? "Aktif" : "Nonaktif"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          updateUser(u.id, { isActive: !u.isActive })
                        }
                      >
                        {u.isActive ? "Nonaktifkan" : "Aktifkan"}
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Tambah Pengguna / Petugas</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            <div>
              <label className="mb-1 block text-xs font-medium">Nama</label>
              <Input value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Email</label>
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Role</label>
                <select
                  value={role}
                  onChange={(e) =>
                    setRole(e.target.value as "OFFICER" | "ADMIN")
                  }
                  className="h-10 w-full rounded-md border bg-card px-2.5 text-sm"
                >
                  <option value="OFFICER">OFFICER</option>
                  <option value="ADMIN">ADMIN</option>
                </select>
              </div>
              {role === "OFFICER" && (
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    Instansi
                  </label>
                  <select
                    value={agencyId}
                    onChange={(e) => setAgencyId(e.target.value)}
                    className="h-10 w-full rounded-md border bg-card px-2.5 text-sm"
                  >
                    {agencies.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.shortName}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Batal
            </Button>
            <Button
              onClick={handleAdd}
              disabled={!name.trim() || !email.trim()}
            >
              Simpan Pengguna
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
