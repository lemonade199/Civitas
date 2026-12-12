"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default function TransparencyError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <Card className="border-destructive/40">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="h-5 w-5" />
            Gagal Memuat Dashboard Transparansi
          </CardTitle>
          <CardDescription>
            Terjadi gangguan saat memuat statistik publik dari server. Silakan
            coba muat ulang halaman.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button onClick={reset}>
            <RotateCcw className="h-4 w-4" />
            Muat Ulang
          </Button>
          <Button variant="outline" asChild>
            <Link href="/track">Lacak Laporan</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
