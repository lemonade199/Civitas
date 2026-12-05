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

export default function OfficerError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto max-w-2xl py-8">
      <Card className="border-destructive/40">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="h-5 w-5" />
            Gagal Memuat Halaman Petugas
          </CardTitle>
          <CardDescription>
            Terjadi gangguan saat memuat data portal petugas dari server.
            Silakan coba muat ulang.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button onClick={reset}>
            <RotateCcw className="h-4 w-4" />
            Muat Ulang
          </Button>
          <Button variant="outline" asChild>
            <Link href="/officer">Kembali ke Dashboard Petugas</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
