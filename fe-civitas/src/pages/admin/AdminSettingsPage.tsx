import React, { useEffect, useState } from "react";
import {
  Clock,
  Download,
  RotateCcw,
  Save,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { useCivitas } from "../../context/CivitasContext";
import { SystemSettings } from "../../types/civitas";

export function AdminSettingsPage() {
  const {
    settings,
    updateSettings,
    exportDataJson,
    importDataJson,
    resetAllData,
    pushToast,
  } = useCivitas();

  const [slaMethod, setSlaMethod] = useState<SystemSettings["slaMethod"]>(
    settings.slaMethod,
  );
  const [rateLimitPerMinute, setRateLimitPerMinute] = useState<number>(
    settings.rateLimitPerMinute,
  );
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    setSlaMethod(settings.slaMethod);
    setRateLimitPerMinute(settings.rateLimitPerMinute);
  }, [settings]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const clamped = Math.max(1, Math.min(60, Math.round(rateLimitPerMinute)));
    setRateLimitPerMinute(clamped);
    updateSettings({
      slaMethod,
      rateLimitPerMinute: clamped,
    });
  };

  const handleExportBackup = () => {
    const json = exportDataJson();
    const blob = new Blob([json], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `civitas-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast({
      title: "Cadangan data JSON berhasil diunduh",
      variant: "success",
    });
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        const res = importDataJson(reader.result);
        if (!res.ok) {
          pushToast({
            title: "Gagal memuat cadangan",
            description: res.error,
            variant: "error",
          });
        }
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <p className="text-xs font-semibold text-[#14213D]/70">
          Konfigurasi Global Portal
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold text-[#14213D]">
          Pengaturan Sistem CIVITAS
        </h1>
        <p className="mt-1 text-xs text-[#4C5775]">
          Sesuaikan metode perhitungan tenggat SLA dan batas pengajuan form
          publik untuk seluruh instansi.
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* SLA Method */}
        <section className="rounded-2xl border border-[#DCE3F1] bg-white p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-[#14213D]" aria-hidden="true" />
            <h2 className="font-display text-base font-bold text-[#14213D]">
              Metode Perhitungan SLA
            </h2>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label
              className={`flex cursor-pointer flex-col gap-1.5 rounded-xl border p-4 transition-colors ${
                slaMethod === "CALENDAR_24_7"
                  ? "border-[#14213D] bg-[#F6F8FC]"
                  : "border-[#DCE3F1] bg-white hover:bg-[#F6F8FC]"
              }`}
            >
              <div className="flex items-center gap-2">
                <input
                  type="radio"
                  name="slaMethod"
                  checked={slaMethod === "CALENDAR_24_7"}
                  onChange={() => setSlaMethod("CALENDAR_24_7")}
                  className="accent-[#14213D]"
                />
                <span className="font-display text-sm font-bold text-[#14213D]">
                  Calendar 24/7
                </span>
              </div>
              <p className="text-xs leading-relaxed text-[#4C5775]">
                Jam SLA berjalan penuh 24 jam termasuk akhir pekan. Ideal untuk
                layanan kedaruratan dan fasilitas publik kritis.
              </p>
            </label>

            <label
              className={`flex cursor-pointer flex-col gap-1.5 rounded-xl border p-4 transition-colors ${
                slaMethod === "BUSINESS_HOURS"
                  ? "border-[#14213D] bg-[#F6F8FC]"
                  : "border-[#DCE3F1] bg-white hover:bg-[#F6F8FC]"
              }`}
            >
              <div className="flex items-center gap-2">
                <input
                  type="radio"
                  name="slaMethod"
                  checked={slaMethod === "BUSINESS_HOURS"}
                  onChange={() => setSlaMethod("BUSINESS_HOURS")}
                  className="accent-[#14213D]"
                />
                <span className="font-display text-sm font-bold text-[#14213D]">
                  Jam Kerja (Business Hours)
                </span>
              </div>
              <p className="text-xs leading-relaxed text-[#4C5775]">
                Menghitung waktu berjalan hanya pada hari kerja Senin–Jumat
                pukul 08:00–17:00 WIB sesuai operasional instansi.
              </p>
            </label>
          </div>
        </section>

        {/* Rate Limiting */}
        <section className="rounded-2xl border border-[#DCE3F1] bg-white p-6 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#14213D]" aria-hidden="true" />
            <h2 className="font-display text-base font-bold text-[#14213D]">
              Batas Rate Limiting Form Publik
            </h2>
          </div>

          <p className="text-xs text-[#4C5775]">
            Membatasi jumlah pengiriman laporan baru per menit secara aktif
            untuk mencegah spam sekaligus menjaga aksesibilitas warga.
          </p>

          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <input
              type="range"
              min={1}
              max={60}
              value={rateLimitPerMinute}
              onChange={(e) => setRateLimitPerMinute(Number(e.target.value))}
              aria-label="Slider batas rate limiting"
              className="flex-1 accent-[#14213D]"
            />
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={1}
                max={60}
                value={rateLimitPerMinute}
                onChange={(e) => setRateLimitPerMinute(Number(e.target.value))}
                aria-label="Input angka batas rate limiting"
                className="h-10 w-20 rounded-lg border border-[#DCE3F1] bg-[#F6F8FC] px-3 text-center font-mono text-sm font-bold text-[#14213D] tabular-nums"
              />
              <span className="text-xs font-medium text-[#4C5775] whitespace-nowrap">
                / menit (1–60)
              </span>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#14213D] px-5 text-xs font-bold text-white hover:bg-[#000000] cursor-pointer"
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              Simpan Pengaturan
            </button>
          </div>
        </section>
      </form>

      {/* Local Repository Backup & Restore */}
      <section className="rounded-2xl border border-[#DCE3F1] bg-white p-6 space-y-4">
        <div>
          <h2 className="font-display text-base font-bold text-[#14213D]">
            Manajemen Data &amp; Cadangan
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#4C5775]">
            Seluruh perubahan laporan, instansi, akun staf, aturan triage, dan
            rantai audit SHA-256 tersimpan otomatis di penyimpanan lokal browser
            dan siap dihubungkan ke REST API backend melalui{" "}
            <code className="font-mono font-semibold text-[#14213D]">
              VITE_API_BASE_URL
            </code>
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExportBackup}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#DCE3F1] bg-white px-4 text-xs font-semibold text-[#14213D] hover:border-[#14213D] cursor-pointer"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Unduh Cadangan JSON
          </button>

          <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-[#DCE3F1] bg-white px-4 text-xs font-semibold text-[#14213D] hover:border-[#14213D]">
            <Upload className="h-4 w-4" aria-hidden="true" />
            Pulihkan dari JSON
            <input
              type="file"
              accept="application/json,.json"
              onChange={handleImportBackup}
              className="sr-only"
            />
          </label>
        </div>

        <div className="border-t border-[#EDF1F8] pt-4">
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#C0392B] bg-[#FEF3F2] px-4 text-xs font-bold text-[#C0392B] hover:bg-[#fee4e2] cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Reset Penyimpanan Lokal ke Data Awal
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#F3B4AF] bg-[#FEF3F2] p-3">
              <span className="text-xs font-semibold text-[#C0392B]">
                Yakin mengembalikan seluruh data lokal ke kondisi awal?
              </span>
              <div className="ml-auto flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="h-8 rounded-lg border border-[#DCE3F1] bg-white px-3 text-xs font-semibold text-[#4C5775] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    resetAllData();
                    setConfirmReset(false);
                  }}
                  className="h-8 rounded-lg bg-[#C0392B] px-3 text-xs font-bold text-white hover:bg-[#912018] cursor-pointer"
                >
                  Ya, Reset Sekarang
                </button>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
