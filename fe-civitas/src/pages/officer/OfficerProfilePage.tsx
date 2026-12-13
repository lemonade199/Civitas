import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  KeyRound,
  LogOut,
  Mail,
  Save,
  ShieldCheck,
  UserCircle,
} from "lucide-react";
import { useCivitas } from "../../context/CivitasContext";

export function OfficerProfilePage({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  const {
    currentUser,
    activeOfficerAgencyId,
    getAgencyById,
    tickets,
    updateOwnProfile,
    changeOwnPassword,
    logout,
  } = useCivitas();

  const agency = getAgencyById(activeOfficerAgencyId);
  const agencyTickets = tickets.filter(
    (t) => t.agencyId === activeOfficerAgencyId,
  );
  const completed = agencyTickets.filter((t) => t.status === "COMPLETED").length;

  const [name, setName] = useState(currentUser?.name || "");
  const [title, setTitle] = useState(currentUser?.title || "");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwdError, setPwdError] = useState<string | null>(null);

  useEffect(() => {
    if (currentUser) {
      setName(currentUser.name);
      setTitle(currentUser.title);
    }
  }, [currentUser]);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateOwnProfile({ name, title });
  };

  const handleChangePassword = (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError(null);
    if (newPassword !== confirmPassword) {
      setPwdError("Konfirmasi password baru tidak cocok.");
      return;
    }
    const res = changeOwnPassword(currentPassword, newPassword);
    if (!res.ok) {
      setPwdError(res.error || "Gagal mengubah password.");
      return;
    }
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
  };

  const handleLogout = () => {
    logout();
    onNavigate("/login");
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#14213D]/70">
            Akun Staf Instansi
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-[#14213D]">
            Profil Petugas
          </h1>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#C0392B]/35 bg-white px-4 text-xs font-bold text-[#C0392B] hover:bg-[#FEF3F2] cursor-pointer"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Keluar dari Sesi
        </button>
      </div>

      {/* Account Overview */}
      <div className="rounded-2xl border border-[#DCE3F1] bg-white p-7 space-y-6">
        <div className="flex flex-wrap items-center gap-4 border-b border-[#EDF1F8] pb-5">
          <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-[#14213D] text-[#FCA311]">
            <UserCircle className="h-8 w-8" />
          </div>
          <div>
            <h2 className="font-display text-xl font-bold text-[#14213D]">
              {currentUser?.name || "Petugas CIVITAS"}
            </h2>
            <p className="text-xs text-[#4C5775]">{currentUser?.title}</p>
          </div>
        </div>

        <dl className="grid gap-5 text-sm sm:grid-cols-2">
          <div>
            <dt className="flex items-center gap-1.5 text-xs text-[#4C5775]">
              <Mail className="h-3.5 w-3.5 text-[#14213D]" /> Email Kedinasan
            </dt>
            <dd className="mt-1 font-mono text-xs font-semibold text-[#14213D]">
              {currentUser?.email}
            </dd>
          </div>

          <div>
            <dt className="flex items-center gap-1.5 text-xs text-[#4C5775]">
              <Building2 className="h-3.5 w-3.5 text-[#14213D]" /> Instansi Penugasan
            </dt>
            <dd className="mt-1 font-semibold text-[#14213D]">
              {agency?.name} ({agency?.code})
            </dd>
          </div>

          <div>
            <dt className="flex items-center gap-1.5 text-xs text-[#4C5775]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#14213D]" /> Peran Sistem
            </dt>
            <dd className="mt-1 font-semibold text-[#14213D]">
              Petugas Instansi (OFFICER)
            </dd>
          </div>

          <div>
            <dt className="flex items-center gap-1.5 text-xs text-[#4C5775]">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#2E7D5B]" /> Status Akun
            </dt>
            <dd className="mt-1 font-semibold text-[#2E7D5B]">
              {currentUser?.isActive ? "Aktif & Terverifikasi" : "Nonaktif"}
            </dd>
          </div>
        </dl>

        <div className="grid grid-cols-2 gap-4 rounded-xl border border-[#DCE3F1] bg-[#F6F8FC] p-4">
          <div>
            <p className="text-xs text-[#4C5775]">Total Tiket Instansi</p>
            <p className="mt-1 font-display text-2xl font-bold text-[#14213D] tabular-nums">
              {agencyTickets.length}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#4C5775]">Tiket Diselesaikan</p>
            <p className="mt-1 font-display text-2xl font-bold text-[#2E7D5B] tabular-nums">
              {completed}
            </p>
          </div>
        </div>
      </div>

      {/* Edit Profile Form */}
      <form
        onSubmit={handleSaveProfile}
        className="rounded-2xl border border-[#DCE3F1] bg-white p-6 space-y-4"
      >
        <h2 className="font-display text-base font-bold text-[#14213D]">
          Perbarui Informasi Profil
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="p-name" className="block text-xs font-semibold text-[#14213D]">
              Nama Lengkap
            </label>
            <input
              id="p-name"
              required
              minLength={3}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-lg border border-[#DCE3F1] bg-[#F6F8FC] px-3 text-xs text-[#14213D] focus:border-[#14213D] focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="p-title" className="block text-xs font-semibold text-[#14213D]">
              Jabatan
            </label>
            <input
              id="p-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-lg border border-[#DCE3F1] bg-[#F6F8FC] px-3 text-xs text-[#14213D] focus:border-[#14213D] focus:bg-white focus:outline-none"
            />
          </div>
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#14213D] px-4 text-xs font-bold text-white hover:bg-[#000000] cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            Simpan Perubahan
          </button>
        </div>
      </form>

      {/* Change Password Form */}
      <form
        onSubmit={handleChangePassword}
        className="rounded-2xl border border-[#DCE3F1] bg-white p-6 space-y-4"
      >
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-[#14213D]" aria-hidden="true" />
          <h2 className="font-display text-base font-bold text-[#14213D]">
            Ubah Password Akun
          </h2>
        </div>

        {pwdError && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-lg bg-[#FEF3F2] px-3 py-2 text-xs font-medium text-[#C0392B]"
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            {pwdError}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="pwd-curr" className="block text-xs font-semibold text-[#14213D]">
              Password Saat Ini
            </label>
            <input
              id="pwd-curr"
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-lg border border-[#DCE3F1] bg-[#F6F8FC] px-3 text-xs text-[#14213D] focus:border-[#14213D] focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="pwd-new" className="block text-xs font-semibold text-[#14213D]">
              Password Baru
            </label>
            <input
              id="pwd-new"
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Min. 6 karakter"
              className="mt-1.5 h-10 w-full rounded-lg border border-[#DCE3F1] bg-[#F6F8FC] px-3 text-xs text-[#14213D] focus:border-[#14213D] focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="pwd-conf" className="block text-xs font-semibold text-[#14213D]">
              Konfirmasi Password
            </label>
            <input
              id="pwd-conf"
              type="password"
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Ulangi password baru"
              className="mt-1.5 h-10 w-full rounded-lg border border-[#DCE3F1] bg-[#F6F8FC] px-3 text-xs text-[#14213D] focus:border-[#14213D] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#FCA311] px-4 text-xs font-bold text-[#14213D] hover:bg-[#FCA311]/90 cursor-pointer"
          >
            Perbarui Password
          </button>
        </div>
      </form>
    </div>
  );
}
