"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  MY_REPORTS_EVENT,
  clearMyReports,
  getMyReports,
} from "@/lib/my-reports";
import { TRACKING_CODE_REGEX } from "@/lib/validations/report";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  AlertCircle,
  CheckCircle2,
  FilePlus2,
  Info,
  Loader2,
  Search,
  ShieldCheck,
} from "lucide-react";

const subscribeMyReports = (onStoreChange: () => void) => {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(MY_REPORTS_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(MY_REPORTS_EVENT, onStoreChange);
  };
};

export function TrackSearch({
  supabaseConfigured,
}: {
  supabaseConfigured: boolean;
}) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const storedMyReports = useSyncExternalStore(
    subscribeMyReports,
    () => getMyReports().join(","),
    () => "",
  );
  const myReports = storedMyReports ? storedMyReports.split(",") : [];

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    const clean = code.trim().toUpperCase();
    if (!clean) {
      setSearchError("Masukkan kode tracking terlebih dahulu.");
      return;
    }

    if (!TRACKING_CODE_REGEX.test(clean)) {
      setSearchError(
        "Format kode tracking tidak valid. Gunakan format seperti CIV-2026-ABC234.",
      );
      return;
    }

    if (!supabaseConfigured) {
      setSearchError("Layanan pelacakan belum aktif di lingkungan ini.");
      return;
    }

    setLoading(true);
    setSearchError(null);

    try {
      const res = await fetch(`/api/reports/${encodeURIComponent(clean)}`, {
        cache: "no-store",
      });
      if (res.ok) {
        router.push(`/track/${encodeURIComponent(clean)}`);
        return;
      }

      const body = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;

      if (res.status === 404) {
        setSearchError(`Laporan dengan kode "${clean}" tidak ditemukan.`);
      } else {
        setSearchError(
          body?.error ?? "Gagal memeriksa kode tracking. Coba lagi.",
        );
      }
    } catch {
      setSearchError("Terjadi gangguan koneksi saat mencari laporan.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 space-y-6">
      <div>
        <Badge variant="outline">FR-03 • Pelacakan Publik</Badge>
        <h1 className="mt-2 text-2xl font-bold text-primary sm:text-3xl">
          Lacak Status Laporan
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Pantau perkembangan penanganan, target SLA, catatan publik, dan bukti
          penyelesaian tanpa perlu login.
        </p>
      </div>

      {!supabaseConfigured && (
        <div className="flex items-start gap-2.5 rounded-lg border border-sla-warning/40 bg-sla-warning/10 p-3.5 text-xs text-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-sla-warning" />
          <span>
            Layanan pelacakan database belum aktif di lingkungan ini. Anda tetap
            dapat melihat riwayat kode yang tersimpan di perangkat ini atau
            mencoba simulasi di portal Demo.
          </span>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Cari Berdasarkan Kode Tracking</CardTitle>
          <CardDescription>
            Format kode tracking:{" "}
            <span className="font-mono">CIV-2026-ABC234</span>
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form
            onSubmit={handleSearch}
            className="flex flex-col gap-2 sm:flex-row"
          >
            <Input
              value={code}
              onChange={(e) => {
                setCode(e.target.value);
                if (searchError) setSearchError(null);
              }}
              placeholder="Masukkan kode, mis. CIV-2026-ABC234"
              className="font-mono uppercase"
              aria-label="Kode tracking"
              aria-invalid={Boolean(searchError)}
              aria-describedby={searchError ? "track-search-error" : undefined}
            />
            <Button type="submit" disabled={loading}>
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Search className="h-4 w-4" />
              )}
              Cari Laporan
            </Button>
          </form>

          {searchError && (
            <div
              id="track-search-error"
              role="alert"
              className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{searchError}</span>
            </div>
          )}

          {myReports.length > 0 && (
            <div className="rounded-md border bg-muted/30 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-primary">
                  Laporan yang Pernah Saya Kirim (Perangkat Ini)
                </p>
                <button
                  type="button"
                  onClick={clearMyReports}
                  className="text-xs font-medium text-muted-foreground hover:text-destructive underline cursor-pointer"
                >
                  Hapus Riwayat
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {myReports.map((rc) => (
                  <Link
                    key={rc}
                    href={`/track/${encodeURIComponent(rc)}`}
                    className="rounded-md border bg-card px-2.5 py-1 font-mono text-xs font-semibold text-primary hover:bg-primary/10"
                  >
                    {rc}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="h-4 w-4 text-accent-strong" />
            Informasi Pelacakan Publik
          </CardTitle>
          <CardDescription>
            Setiap laporan memiliki penanggung jawab instansi, batas waktu SLA,
            dan catatan publik yang terbuka untuk warga.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-xs text-muted-foreground">
          <p className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sla-safe" />
            Identitas pelapor dan catatan internal petugas tidak pernah
            ditampilkan pada halaman pelacakan publik.
          </p>
          <p className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sla-safe" />
            Anda dapat mendukung laporan serupa yang masih aktif agar tingkat
            urgensinya meningkat.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <Button size="sm" asChild>
              <Link href="/report">
                <FilePlus2 className="h-4 w-4" />
                Buat Laporan Baru
              </Link>
            </Button>
            <Button size="sm" variant="outline" asChild>
              <Link href="/demo">Lihat Simulasi Demo</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
