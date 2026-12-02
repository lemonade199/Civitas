"use client";

import { useState } from "react";
import { useCivitas } from "@/context/civitas-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function AdminSettingsPage() {
  const { pushToast, resetDemoData } = useCivitas();
  const [slaMode, setSlaMode] = useState<"CALENDAR" | "BUSINESS">("CALENDAR");
  const [rateLimitPerMin, setRateLimitPerMin] = useState(5);

  const handleSave = () => {
    pushToast({
      title: "Pengaturan sistem disimpan (Simulasi)",
      description: `Mode SLA: ${slaMode}, Rate Limit: ${rateLimitPerMin}/menit`,
      variant: "success",
    });
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-primary">Pengaturan Sistem</h1>
        <p className="text-sm text-muted-foreground">
          Konfigurasi parameter SLA, perlindungan spam, dan lingkungan demo.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Konfigurasi SLA & Keamanan</CardTitle>
          <CardDescription>
            Berlaku konsisten untuk seluruh tiket baru pada simulasi.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div>
            <label className="mb-1.5 block font-medium">
              Metode Perhitungan SLA
            </label>
            <select
              value={slaMode}
              onChange={(e) =>
                setSlaMode(e.target.value as "CALENDAR" | "BUSINESS")
              }
              className="h-10 w-full rounded-md border bg-card px-3 text-sm"
            >
              <option value="CALENDAR">
                Calendar Time (24/7 — Direkomendasikan untuk layanan darurat)
              </option>
              <option value="BUSINESS">Business Hours (Senin–Jumat 08:00–17:00)</option>
            </select>
          </div>
          <div>
            <label className="mb-1.5 block font-medium">
              Batas Rate Limiting Form Publik (laporan / menit / IP)
            </label>
            <Input
              type="number"
              min={1}
              max={60}
              value={rateLimitPerMin}
              onChange={(e) => setRateLimitPerMin(Number(e.target.value))}
            />
          </div>
          <div className="flex flex-wrap gap-3 pt-2">
            <Button onClick={handleSave}>Simpan Pengaturan</Button>
            <Button variant="outline" onClick={resetDemoData}>
              Reset Dataset Simulasi
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
