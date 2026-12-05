"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { staffFetch } from "@/lib/client/fetch-with-timeout";
import type { AdminUserRow, AdminUsersData } from "@/lib/server/admin";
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
import type { UserRole } from "@/types/database";
import { AlertCircle, Info, Pencil, Plus, Search } from "lucide-react";

export function AdminUsersView({ data }: { data: AdminUsersData }) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [agencyFilter, setAgencyFilter] = useState("ALL");
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const activeAgencies = useMemo(
    () => data.agencies.filter((a) => a.isActive),
    [data.agencies],
  );

  // Add modal
  const [addOpen, setAddOpen] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<UserRole>("OFFICER");
  const [agencyId, setAgencyId] = useState(activeAgencies[0]?.id ?? "");

  // Edit modal
  const [editTarget, setEditTarget] = useState<AdminUserRow | null>(null);
  const [editName, setEditName] = useState("");
  const [editRole, setEditRole] = useState<UserRole>("OFFICER");
  const [editAgencyId, setEditAgencyId] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.users.filter((u) => {
      if (
        q &&
        !u.fullName.toLowerCase().includes(q) &&
        !u.email.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (roleFilter !== "ALL" && u.role !== roleFilter) return false;
      if (agencyFilter !== "ALL" && u.agencyId !== agencyFilter) return false;
      return true;
    });
  }, [data.users, search, roleFilter, agencyFilter]);

  const inactiveSelectedAgency = useMemo(
    () =>
      editAgencyId
        ? (data.agencies.find((a) => a.id === editAgencyId && !a.isActive) ??
          null)
        : null,
    [editAgencyId, data.agencies],
  );

  const handleAdd = async () => {
    if (
      busyRef.current ||
      busy ||
      !fullName.trim() ||
      !email.trim() ||
      password.length < 8
    ) {
      return;
    }
    busyRef.current = true;
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await staffFetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim(),
          password,
          role,
          agencyId: role === "ADMIN" ? null : agencyId || null,
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!res.ok) {
        setError(json?.error ?? "Gagal menambahkan akun staf.");
        return;
      }
      setFeedback(`Akun "${fullName.trim()}" berhasil dibuat.`);
      setAddOpen(false);
      setFullName("");
      setEmail("");
      setPassword("");
      router.refresh();
    } catch {
      setError("Terjadi gangguan koneksi ke server.");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const openEdit = (u: AdminUserRow) => {
    setError(null);
    setFeedback(null);
    setEditTarget(u);
    setEditName(u.fullName);
    setEditRole(u.role);
    setEditAgencyId(u.agencyId ?? activeAgencies[0]?.id ?? "");
  };

  const handleEdit = async () => {
    if (busyRef.current || busy || !editTarget || !editName.trim()) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      const res = await staffFetch(`/api/admin/users/${editTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: editName.trim(),
          role: editRole,
          agencyId: editRole === "ADMIN" ? null : editAgencyId || null,
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!res.ok) {
        setError(json?.error ?? "Gagal memperbarui akun staf.");
        return;
      }
      setFeedback(`Profil "${editName.trim()}" berhasil diperbarui.`);
      setEditTarget(null);
      router.refresh();
    } catch {
      setError("Terjadi gangguan koneksi ke server.");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const handleToggleActive = async (u: AdminUserRow) => {
    if (busyRef.current || busy || u.id === data.currentAdminId) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await staffFetch(`/api/admin/users/${u.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !u.isActive }),
      });
      const json = (await res.json().catch(() => null)) as {
        error?: string;
        warning?: string;
      } | null;
      if (!res.ok) {
        setError(json?.error ?? "Gagal mengubah status akun.");
        router.refresh();
        return;
      }
      setFeedback(
        `Akun ${u.fullName} kini berstatus ${!u.isActive ? "Aktif" : "Nonaktif"}.`,
      );
      if (json?.warning) {
        setError(json.warning);
      }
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
            Manajemen Pengguna & Petugas
          </h1>
          <p className="text-sm text-muted-foreground">
            Kelola akun Admin dan Petugas Instansi beserta penugasan
            instansinya melalui Supabase Auth.
          </p>
        </div>
        <Button
          disabled={!data.configured}
          onClick={() => {
            setError(null);
            setAgencyId(activeAgencies[0]?.id ?? "");
            setAddOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          Tambah Petugas
        </Button>
      </div>

      {!data.configured && (
        <div className="flex items-start gap-2.5 rounded-lg border border-sla-warning/40 bg-sla-warning/10 p-3.5 text-xs text-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-sla-warning" />
          <span>
            Layanan database belum aktif. Manajemen pengguna membutuhkan
            konfigurasi Supabase Auth & backend aktif.
          </span>
        </div>
      )}

      {data.loadError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-destructive/40 bg-destructive/10 p-3.5 text-xs text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>Gagal memuat daftar pengguna dari server.</span>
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
        <CardContent className="grid gap-3 p-4 sm:grid-cols-3">
          <div className="relative">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama atau email..."
              className="pl-9"
              aria-label="Cari pengguna"
            />
          </div>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="h-10 rounded-md border bg-card px-3 text-sm"
            aria-label="Filter role"
          >
            <option value="ALL">Semua Role</option>
            <option value="ADMIN">ADMIN</option>
            <option value="OFFICER">OFFICER</option>
          </select>
          <select
            value={agencyFilter}
            onChange={(e) => setAgencyFilter(e.target.value)}
            className="h-10 rounded-md border bg-card px-3 text-sm"
            aria-label="Filter instansi pengguna"
          >
            <option value="ALL">Semua Instansi</option>
            {data.agencies.map((a) => (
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
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="py-8 text-center text-muted-foreground"
                  >
                    Belum ada data pengguna staf.
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((u) => {
                  const isSelf = u.id === data.currentAdminId;
                  return (
                    <TableRow key={u.id}>
                      <TableCell className="font-semibold">
                        {u.fullName}
                        {isSelf && (
                          <Badge variant="outline" className="ml-1.5 text-[10px]">
                            Anda
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-xs font-mono">
                        {u.email}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={u.role === "ADMIN" ? "default" : "secondary"}
                        >
                          {u.role}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs">
                        {u.role === "ADMIN"
                          ? "Lintas Instansi"
                          : u.agencyName ?? "-"}
                      </TableCell>
                      <TableCell>
                        <Badge variant={u.isActive ? "safe" : "secondary"}>
                          {u.isActive ? "Aktif" : "Nonaktif"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1.5">
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={busy}
                            onClick={() => openEdit(u)}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Ubah
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busy || isSelf}
                            title={
                              isSelf
                                ? "Akun sendiri tidak dapat dinonaktifkan"
                                : undefined
                            }
                            onClick={() => handleToggleActive(u)}
                          >
                            {u.isActive ? "Nonaktifkan" : "Aktifkan"}
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Add User Modal */}
      <Dialog
        open={addOpen}
        onOpenChange={(open) => !busy && setAddOpen(open)}
      >
        <DialogContent hideCloseButton={busy}>
          <DialogHeader>
            <DialogTitle>Tambah Pengguna / Petugas</DialogTitle>
            <DialogDescription>
              Membuat akun Supabase Auth terkonfirmasi dan profil staf.
            </DialogDescription>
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
                htmlFor="usr-add-name"
                className="mb-1 block text-xs font-medium"
              >
                Nama Lengkap
              </label>
              <Input
                id="usr-add-name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                maxLength={120}
              />
            </div>
            <div>
              <label
                htmlFor="usr-add-email"
                className="mb-1 block text-xs font-medium"
              >
                Email Instansi
              </label>
              <Input
                id="usr-add-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                maxLength={254}
              />
            </div>
            <div>
              <label
                htmlFor="usr-add-password"
                className="mb-1 block text-xs font-medium"
              >
                Password Awal (min. 8 karakter)
              </label>
              <Input
                id="usr-add-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                maxLength={128}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="usr-add-role"
                  className="mb-1 block text-xs font-medium"
                >
                  Role
                </label>
                <select
                  id="usr-add-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  className="h-10 w-full rounded-md border bg-card px-2.5 text-sm"
                >
                  <option value="OFFICER">OFFICER</option>
                  <option value="ADMIN">ADMIN</option>
                </select>
              </div>
              {role === "OFFICER" && (
                <div>
                  <label
                    htmlFor="usr-add-agency"
                    className="mb-1 block text-xs font-medium"
                  >
                    Instansi
                  </label>
                  <select
                    id="usr-add-agency"
                    value={agencyId}
                    onChange={(e) => setAgencyId(e.target.value)}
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
              )}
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
              disabled={
                busy ||
                fullName.trim().length < 2 ||
                !email.trim().includes("@") ||
                password.length < 8 ||
                (role === "OFFICER" && !agencyId)
              }
            >
              {busy ? "Menyimpan..." : "Simpan Pengguna"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit User Modal */}
      <Dialog
        open={Boolean(editTarget)}
        onOpenChange={(open) => !busy && !open && setEditTarget(null)}
      >
        <DialogContent hideCloseButton={busy}>
          <DialogHeader>
            <DialogTitle>Ubah Profil Staf — {editTarget?.email}</DialogTitle>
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
                htmlFor="usr-edit-name"
                className="mb-1 block text-xs font-medium"
              >
                Nama Lengkap
              </label>
              <Input
                id="usr-edit-name"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                maxLength={120}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="usr-edit-role"
                  className="mb-1 block text-xs font-medium"
                >
                  Role
                </label>
                <select
                  id="usr-edit-role"
                  value={editRole}
                  disabled={editTarget?.id === data.currentAdminId}
                  onChange={(e) => setEditRole(e.target.value as UserRole)}
                  className="h-10 w-full rounded-md border bg-card px-2.5 text-sm"
                >
                  <option value="OFFICER">OFFICER</option>
                  <option value="ADMIN">ADMIN</option>
                </select>
              </div>
              {editRole === "OFFICER" && (
                <div>
                  <label
                    htmlFor="usr-edit-agency"
                    className="mb-1 block text-xs font-medium"
                  >
                    Instansi
                  </label>
                  <select
                    id="usr-edit-agency"
                    value={editAgencyId}
                    onChange={(e) => setEditAgencyId(e.target.value)}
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
              )}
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
              disabled={
                busy ||
                editName.trim().length < 2 ||
                (editRole === "OFFICER" && !editAgencyId)
              }
            >
              {busy ? "Menyimpan..." : "Simpan Perubahan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
