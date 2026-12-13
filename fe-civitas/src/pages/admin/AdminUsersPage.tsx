import React, { useMemo, useState } from "react";
import { Plus, Search, Shield, UserCheck, UserX, X } from "lucide-react";
import { useCivitas } from "../../context/CivitasContext";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function AdminUsersPage() {
  const { users, agencies, addUser, toggleUserActive } = useCivitas();

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"ALL" | "ADMIN" | "OFFICER">("ALL");
  const [agencyFilter, setAgencyFilter] = useState<string>("ALL");
  const [modalOpen, setModalOpen] = useState(false);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"ADMIN" | "OFFICER">("OFFICER");
  const [agencyId, setAgencyId] = useState<string>(agencies[0]?.id || "dishub");
  const [title, setTitle] = useState("");
  const [initialPassword, setInitialPassword] = useState("civitas123");

  const filtered = useMemo(() => {
    return users.filter((u) => {
      if (roleFilter !== "ALL" && u.role !== roleFilter) return false;
      if (agencyFilter !== "ALL") {
        if (agencyFilter === "NONE" && u.agencyId) return false;
        if (agencyFilter !== "NONE" && u.agencyId !== agencyFilter) return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        const match =
          u.name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.title.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [users, roleFilter, agencyFilter, search]);

  const activeCount = users.filter((u) => u.isActive).length;
  const adminCount = users.filter((u) => u.role === "ADMIN").length;
  const officerCount = users.filter((u) => u.role === "OFFICER").length;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    const ok = addUser({
      name,
      email,
      role,
      agencyId: role === "OFFICER" ? agencyId : undefined,
      title:
        title.trim() ||
        (role === "ADMIN" ? "Administrator Sistem" : "Petugas Operasional"),
      initialPassword: initialPassword.trim() || "civitas123",
    });
    if (!ok) return;
    setName("");
    setEmail("");
    setTitle("");
    setInitialPassword("civitas123");
    setRole("OFFICER");
    setAgencyId(agencies[0]?.id || "dishub");
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#14213D]/70">
            Akses &amp; Kewenangan Staf
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-[#14213D]">
            Pengguna &amp; Petugas ({users.length})
          </h1>
          <p className="mt-1 text-xs text-[#14213D]/70 tabular-nums">
            {adminCount} Admin • {officerCount} Petugas Instansi • {activeCount}{" "}
            Aktif
          </p>
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#FCA311] px-4 py-2 text-xs font-bold text-[#14213D] hover:bg-[#FCA311]/90 cursor-pointer"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Tambah Pengguna / Petugas
        </button>
      </div>

      {/* Filters */}
      <div className="grid gap-3 rounded-2xl border border-[#E5E5E5] bg-white p-4 md:grid-cols-4">
        <div className="relative md:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#14213D]/70" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, email, atau jabatan..."
            className="h-10 w-full rounded-lg border border-[#E5E5E5] bg-white pl-9 pr-3 text-xs text-[#14213D] placeholder:text-[#14213D]/50 focus:border-[#14213D] focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter peran pengguna"
          value={roleFilter}
          onChange={(e) =>
            setRoleFilter(e.target.value as "ALL" | "ADMIN" | "OFFICER")
          }
          className="h-10 rounded-lg border border-[#E5E5E5] bg-white px-3 text-xs font-semibold text-[#14213D]"
        >
          <option value="ALL">Semua Peran</option>
          <option value="ADMIN">Admin Sistem</option>
          <option value="OFFICER">Petugas (Officer)</option>
        </select>

        <select
          aria-label="Filter instansi pengguna"
          value={agencyFilter}
          onChange={(e) => setAgencyFilter(e.target.value)}
          className="h-10 rounded-lg border border-[#E5E5E5] bg-white px-3 text-xs font-semibold text-[#14213D]"
        >
          <option value="ALL">Semua Instansi</option>
          <option value="NONE">Lintas Instansi (Admin)</option>
          {agencies.map((ag) => (
            <option key={ag.id} value={ag.id}>
              {ag.name}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-[#E5E5E5] bg-white">
        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="font-display text-sm font-bold text-[#14213D]">
              Tidak ada pengguna yang sesuai filter
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setRoleFilter("ALL");
                setAgencyFilter("ALL");
              }}
              className="text-xs font-semibold text-[#14213D] underline cursor-pointer"
            >
              Reset Filter
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#E5E5E5] bg-white text-xs font-semibold text-[#14213D]">
                  <th className="py-3.5 pl-6 pr-3">Nama &amp; Jabatan</th>
                  <th className="px-3 py-3.5">Email</th>
                  <th className="px-3 py-3.5">Peran</th>
                  <th className="px-3 py-3.5">Instansi</th>
                  <th className="px-3 py-3.5">Status</th>
                  <th className="py-3.5 pl-3 pr-6 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5E5]">
                {filtered.map((user) => {
                  const ag = agencies.find((a) => a.id === user.agencyId);
                  const initials = getInitials(user.name);

                  const avatarClasses = !user.isActive
                    ? "bg-[#E5E5E5] text-[#14213D]/70"
                    : user.role === "ADMIN"
                      ? "bg-[#14213D] text-white"
                      : "bg-[#FCA311] text-[#14213D]";

                  const rolePillClasses = !user.isActive
                    ? "bg-[#E5E5E5] text-[#14213D]/70"
                    : user.role === "ADMIN"
                      ? "bg-[#14213D] text-white"
                      : "bg-[#FCA311]/20 text-[#14213D]";

                  return (
                    <tr
                      key={user.id}
                      className="transition-colors hover:bg-[#14213D]/5"
                    >
                      {/* Avatar + Nama & Jabatan */}
                      <td className="py-4.5 pl-6 pr-3">
                        <div className="flex items-center gap-3.5">
                          <span
                            aria-hidden="true"
                            className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-display text-xs font-bold tracking-tight ${avatarClasses}`}
                          >
                            {initials}
                          </span>
                          <div className="min-w-0">
                            <p
                              className={`text-sm font-bold leading-snug ${
                                user.isActive
                                  ? "text-[#14213D]"
                                  : "text-[#14213D]/70"
                              }`}
                            >
                              {user.name}
                            </p>
                            <p className="mt-0.5 text-xs text-[#14213D]/70">
                              {user.title}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Email */}
                      <td className="px-3 py-4.5 font-mono text-xs text-[#14213D] whitespace-nowrap">
                        {user.email}
                      </td>

                      {/* Role Pill */}
                      <td className="px-3 py-4.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold leading-none ${rolePillClasses}`}
                        >
                          {user.role === "ADMIN" && (
                            <Shield
                              className="h-3.5 w-3.5 shrink-0"
                              aria-hidden="true"
                            />
                          )}
                          {user.role === "ADMIN" ? "Admin" : "Petugas"}
                        </span>
                      </td>

                      {/* Instansi Mist Chip */}
                      <td className="px-3 py-4.5 whitespace-nowrap">
                        {ag ? (
                          <div className="inline-flex items-center gap-2">
                            <span className="inline-flex items-center rounded bg-[#E5E5E5] px-2 py-0.5 font-mono text-xs font-bold text-[#14213D]">
                              {ag.code}
                            </span>
                            <span className="text-xs text-[#14213D]/70">
                              {ag.shortName}
                            </span>
                          </div>
                        ) : (
                          <span className="inline-flex items-center rounded bg-[#E5E5E5] px-2 py-0.5 text-xs font-medium text-[#14213D]/70">
                            Pusat / Lintas Instansi
                          </span>
                        )}
                      </td>

                      {/* Status */}
                      <td className="px-3 py-4.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-2 text-xs font-semibold ${
                            user.isActive
                              ? "text-[#2E7D5B]"
                              : "text-[#C0392B]"
                          }`}
                        >
                          <span
                            className={`h-2 w-2 rounded-full ${
                              user.isActive ? "bg-[#2E7D5B]" : "bg-[#C0392B]"
                            }`}
                          />
                          {user.isActive ? "Aktif" : "Nonaktif"}
                        </span>
                      </td>

                      {/* Aksi */}
                      <td className="py-4.5 pl-3 pr-6 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => toggleUserActive(user.id)}
                          className={`inline-flex h-8.5 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors cursor-pointer ${
                            user.isActive
                              ? "border-[#E5E5E5] bg-white text-[#14213D] hover:border-[#C0392B] hover:text-[#C0392B]"
                              : "border-[#2E7D5B] bg-white text-[#2E7D5B] hover:bg-[#2E7D5B]/10"
                          }`}
                        >
                          {user.isActive ? (
                            <>
                              <UserX className="h-3.5 w-3.5" aria-hidden="true" />
                              Nonaktifkan
                            </>
                          ) : (
                            <>
                              <UserCheck
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                              Aktifkan
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add User Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-user-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#14213D]/60 p-4 backdrop-blur-xs"
        >
          <form
            onSubmit={handleAdd}
            className="w-full max-w-md rounded-2xl border border-[#E5E5E5] bg-white p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2
                id="add-user-title"
                className="font-display text-lg font-bold text-[#14213D]"
              >
                Tambah Pengguna / Petugas
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Tutup modal"
                className="p-1 text-[#14213D]/70 hover:text-[#14213D] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[#14213D]">
                  Nama Lengkap *
                </label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Bima Sakti"
                  className="mt-1 h-10 w-full rounded-lg border border-[#E5E5E5] bg-white px-3 text-xs text-[#14213D] focus:border-[#14213D] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#14213D]">
                  Email Dinas *
                </label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@civitas.go.id"
                  className="mt-1 h-10 w-full rounded-lg border border-[#E5E5E5] bg-white px-3 font-mono text-xs text-[#14213D] focus:border-[#14213D] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#14213D]">
                    Peran *
                  </label>
                  <select
                    value={role}
                    onChange={(e) =>
                      setRole(e.target.value as "ADMIN" | "OFFICER")
                    }
                    className="mt-1 h-10 w-full rounded-lg border border-[#E5E5E5] bg-white px-2.5 text-xs font-semibold text-[#14213D]"
                  >
                    <option value="OFFICER">Petugas (Officer)</option>
                    <option value="ADMIN">Admin Sistem</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#14213D]">
                    Jabatan
                  </label>
                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Petugas Lapangan"
                    className="mt-1 h-10 w-full rounded-lg border border-[#E5E5E5] bg-white px-3 text-xs text-[#14213D] focus:border-[#14213D] focus:outline-none"
                  />
                </div>
              </div>

              {role === "OFFICER" && (
                <div>
                  <label className="block text-xs font-semibold text-[#14213D]">
                    Instansi Penugasan *
                  </label>
                  <select
                    value={agencyId}
                    onChange={(e) => setAgencyId(e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-[#E5E5E5] bg-white px-3 text-xs font-semibold text-[#14213D]"
                  >
                    {agencies.map((ag) => (
                      <option key={ag.id} value={ag.id}>
                        {ag.name} ({ag.code})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#14213D]">
                  Password Awal *
                </label>
                <input
                  required
                  minLength={6}
                  type="text"
                  value={initialPassword}
                  onChange={(e) => setInitialPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="mt-1 h-10 w-full rounded-lg border border-[#E5E5E5] bg-white px-3 font-mono text-xs text-[#14213D] focus:border-[#14213D] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="h-9 rounded-lg border border-[#E5E5E5] px-4 text-xs font-semibold text-[#14213D] hover:bg-[#14213D]/5 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="h-9 rounded-lg bg-[#14213D] px-4 text-xs font-semibold text-white hover:bg-[#000000] cursor-pointer"
              >
                Simpan Pengguna
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
