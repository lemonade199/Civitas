"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useCivitas } from "@/context/civitas-context";
import {
  MY_REPORTS_EVENT,
  clearMyReports,
  getMyReports,
} from "@/lib/my-reports";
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
import { AlertCircle, Clock, Loader2, Search } from "lucide-react";

const subscribeMyReports = (onStoreChange: () => void) => {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(MY_REPORTS_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(MY_REPORTS_EVENT, onStoreChange);
  };
};

export default function TrackSearchPage() {
  const router = useRouter();
  const { tickets, recentSearches, addRecentSearch } = useCivitas();
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [notFoundError, setNotFoundError] = useState<string | null>(null);
  const storedMyReports = useSyncExternalStore(
    subscribeMyReports,
    () => getMyReports().join(","),
    () => "",
  );
  const myReports = storedMyReports ? storedMyReports.split(",") : [];

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = code.trim().toUpperCase();
    if (!clean) {
      setNotFoundError("Masukkan kode tracking terlebih dahulu.");
      return;
    }

    setLoading(true);
    setNotFoundError(null);

    setTimeout(() => {
      const found = tickets.find(
        (t) => t.trackingCode.toUpperCase() === clean,
      );
      setLoading(false);
      if (!found) {
        setNotFoundError(
          `Laporan dengan kode "${clean}" tidak ditemukan. Periksa kembali format kode (contoh: CIV-2026-001).`,
        );
        return;
      }
      addRecentSearch(clean);
      router.push(`/track/${encodeURIComponent(clean)}`);
    }, 350);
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

      <Card>
        <CardHeader>
          <CardTitle>Cari Berdasarkan Kode Tracking</CardTitle>
          <CardDescription>
            Format kode tracking: <span className="font-mono">CIV-2026-XXX</span>
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleSearch} className="flex flex-col gap-2 sm:flex-row">
            <Input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Masukkan kode, mis. CIV-2026-001"
              className="font-mono"
              aria-label="Kode tracking"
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

          {notFoundError && (
            <div className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{notFoundError}</span>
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

          <div>
            <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
              <Clock className="h-3.5 w-3.5" />
              Pencarian Terakhir (Simulasi)
            </p>
            <div className="flex flex-wrap gap-2">
              {recentSearches.map((rc) => (
                <Link
                  key={rc}
                  href={`/track/${rc}`}
                  className="rounded-md border bg-muted/50 px-2.5 py-1 font-mono text-xs text-primary hover:bg-primary/10"
                >
                  {rc}
                </Link>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Daftar Contoh Tiket untuk Pengujian Cepat
          </CardTitle>
          <CardDescription>
            Klik salah satu tiket untuk melihat berbagai skenario (darurat,
            terlambat, selesai, atau ditolak).
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-2 sm:grid-cols-2 text-xs">
          {[
            { code: "CIV-2026-001", note: "Darurat • Mendekati SLA (85%)" },
            { code: "CIV-2026-002", note: "Darurat • Terlambat & Escalated" },
            { code: "CIV-2026-006", note: "Selesai Tepat Waktu + Bukti" },
            { code: "CIV-2026-008", note: "Dialihkan Antarinstansi (Transfer)" },
            { code: "CIV-2026-011", note: "Selesai Terlambat" },
            { code: "CIV-2026-015", note: "Ditolak dengan Alasan Publik" },
          ].map((item) => (
            <Link
              key={item.code}
              href={`/track/${item.code}`}
              className="flex items-center justify-between rounded-md border p-3 hover:bg-muted/50"
            >
              <span className="font-mono font-semibold text-primary">
                {item.code}
              </span>
              <span className="text-muted-foreground">{item.note}</span>
            </Link>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
