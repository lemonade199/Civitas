"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";

export default function TrackDetailError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto max-w-2xl px-4 py-12">
      <Card>
        <CardHeader>
          <h1 className="text-xl font-semibold text-destructive">
            Gagal Memuat Detail Laporan
          </h1>
          <CardDescription>
            Terjadi gangguan sementara saat mengambil data laporan. Silakan coba
            muat ulang atau kembali ke halaman pencarian.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button onClick={() => reset()}>Coba Lagi</Button>
          <Button variant="outline" asChild>
            <Link href="/track">Kembali ke Pencarian</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
