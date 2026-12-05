"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { staffFetch } from "@/lib/client/fetch-with-timeout";
import type { SlaMode } from "@/lib/sla";
import { formatWibDateTime } from "@/lib/public-tracking";
import type { AdminSettingsData } from "@/lib/server/admin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { AlertCircle, CheckCircle2, Info, Loader2 } from "lucide-react";

export function AdminSettingsView({ data }: { data: AdminSettingsData }) {
  const router = useRouter();
  const [slaMode, setSlaMode] = useState<SlaMode>(data.slaMode);
  const [rateLimitPerMin, setRateLimitPerMin] = useState(
    data.publicRateLimitPerMin,
  );
  const [saving, setSaving] = useState(false);
  const busyRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busyRef.current || saving) return;
    busyRef.current = true;
    setSaving(true);
    setError(null);
    setSavedNotice(null);

    try {
      const res = await staffFetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slaMode,
          publicRateLimitPerMin: Number(rateLimitPerMin),
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!res.ok) {
        setError(json?.error ?? "Gagal menyimpan pengaturan sistem.");
        return;
      }
      setSavedNotice(
        `Pengaturan disimpan (Mode SLA: ${slaMode}, Rate Limit: ${rateLimitPerMin}/menit).`,
      );
      router.refresh();
    } catch {
      setError("Terjadi gangguan koneksi saat menyimpan pengaturan.");
    } finally {
      busyRef.current = false;
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-primary">Pengaturan Sistem</h1>
        <p className="text-sm text-muted-foreground">
          Konfigurasi parameter SLA, perlindungan spam form publik, dan status
          scheduler eskalasi.
        </p>
      </div>

      {!data.configured && (
        <div className="flex items-start gap-2.5 rounded-lg border border-sla-warning/40 bg-sla-warning/10 p-3.5 text-xs text-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-sla-warning" />
          <span>
            Layanan database belum aktif. Pengaturan sistem membutuhkan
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
          <span>Gagal memuat pengaturan sistem dari database.</span>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Konfigurasi SLA & Keamanan</CardTitle>
          <CardDescription>
            Disimpan di tabel <code>system_settings</code> dan diterapkan
            konsisten untuk tiket baru serta monitoring SLA.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {savedNotice && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-md border border-sla-safe/40 bg-sla-safe/10 p-3 text-xs text-sla-safe"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{savedNotice}</span>
            </div>
          )}

          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label
                htmlFor="settings-sla-mode"
                className="mb-1.5 block font-medium"
              >
                Metode Perhitungan SLA
              </label>
              <select
                id="settings-sla-mode"
                value={slaMode}
                onChange={(e) => setSlaMode(e.target.value as SlaMode)}
                className="h-10 w-full rounded-md border bg-card px-3 text-sm"
              >
                <option value="CALENDAR">
                  Calendar Time (24/7 — Direkomendasikan untuk layanan darurat)
                </option>
                <option value="BUSINESS">
                  Business Hours (Senin–Jumat 08:00–17:00 WIB)
                </option>
              </select>
            </div>
            <div>
              <label
                htmlFor="settings-rate-limit"
                className="mb-1.5 block font-medium"
              >
                Batas Rate Limiting Form Publik (laporan / menit / IP)
              </label>
              <Input
                id="settings-rate-limit"
                type="number"
                min={1}
                max={60}
                value={rateLimitPerMin}
                onChange={(e) => setRateLimitPerMin(Number(e.target.value))}
              />
            </div>

            {data.updatedAt && (
              <p className="text-xs text-muted-foreground">
                Terakhir diperbarui:{" "}
                {formatWibDateTime(data.updatedAt) ?? data.updatedAt}
                {data.updatedByName ? ` oleh ${data.updatedByName}` : ""}
              </p>
            )}

            <div className="pt-2">
              <Button type="submit" disabled={!data.configured || saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                {saving ? "Menyimpan..." : "Simpan Pengaturan"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Status Scheduler Eskalasi</CardTitle>
          <CardDescription>
            Endpoint cron otomatis:{" "}
            <code className="font-mono">/api/cron/escalate</code> (jadwal
            setiap 15 menit pada <code>vercel.json</code>).
          </CardDescription>
        </CardHeader>
        <CardContent className="text-xs text-muted-foreground">
          {data.cronConfigured
            ? "CRON_SECRET terkonfigurasi. Scheduler otomatis siap menerima request terautentikasi."
            : "CRON_SECRET belum diset di environment variables. Atur CRON_SECRET minimal 32 karakter untuk mengaktifkan cron otomatis."}
        </CardContent>
      </Card>
    </div>
  );
}
