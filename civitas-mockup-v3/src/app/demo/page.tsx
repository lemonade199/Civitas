"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCivitas } from "@/context/civitas-context";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { MockRole } from "@/types/civitas";
import {
  AlertTriangle,
  Building2,
  RotateCcw,
  ShieldCheck,
  UserCheck,
  Users,
} from "lucide-react";

export default function DemoPortalPage() {
  const router = useRouter();
  const { role, setRole, tickets, agencies, users, resetDemoData } =
    useCivitas();

  const enterRole = (next: MockRole, path: string) => {
    setRole(next);
    router.push(path);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-sla-warning/40 bg-sla-warning/10 p-4">
        <div className="flex items-center gap-2.5">
          <AlertTriangle className="h-5 w-5 text-sla-warning shrink-0" />
          <div>
            <p className="text-sm font-bold text-foreground">
              DEMO ENVIRONMENT — DATA SIMULATION
            </p>
            <p className="text-xs text-muted-foreground">
              Seluruh data pada portal ini bersifat simulasi dan terisolasi dari
              lingkungan produksi.
            </p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={resetDemoData}>
          <RotateCcw className="h-4 w-4" />
          Reset Data Simulasi
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className={role === "CITIZEN" ? "border-primary" : ""}>
          <CardHeader>
            <Badge variant="secondary" className="w-fit">
              <Users className="h-3 w-3" /> Citizen Mode
            </Badge>
            <CardTitle className="pt-1">Warga / Pelapor</CardTitle>
            <CardDescription>
              Membuat laporan baru, menguji Smart Triage, melacak tiket, dan
              melihat transparansi publik.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => enterRole("CITIZEN", "/report")}>
              Buat Laporan
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => enterRole("CITIZEN", "/track/CIV-2026-001")}
            >
              Lacak Tiket
            </Button>
          </CardContent>
        </Card>

        <Card className={role === "OFFICER" ? "border-primary" : ""}>
          <CardHeader>
            <Badge variant="accent" className="w-fit">
              <UserCheck className="h-3 w-3" /> Officer Mode
            </Badge>
            <CardTitle className="pt-1">Petugas Instansi</CardTitle>
            <CardDescription>
              Mengelola inbox instansi, menerima laporan, memperbarui status,
              upload bukti, dan transfer antarinstansi.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => enterRole("OFFICER", "/officer")}>
              Buka Dashboard Officer
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => enterRole("OFFICER", "/officer/tickets")}
            >
              Inbox Tiket
            </Button>
          </CardContent>
        </Card>

        <Card className={role === "ADMIN" ? "border-primary" : ""}>
          <CardHeader>
            <Badge className="w-fit">
              <ShieldCheck className="h-3 w-3" /> Admin Mode
            </Badge>
            <CardTitle className="pt-1">Admin Platform</CardTitle>
            <CardDescription>
              Monitoring seluruh laporan, SLA, eskalasi, instansi, petugas,
              triage rules, dan verifikasi audit hash SHA-256.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => enterRole("ADMIN", "/admin")}>
              Buka Dashboard Admin
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => enterRole("ADMIN", "/admin/audit-logs")}
            >
              Uji Audit Chain
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Ringkasan Dataset Simulasi Aktif
          </CardTitle>
          <CardDescription>
            {tickets.length} tiket • {agencies.length} instansi • {users.length}{" "}
            staf (termasuk skenario darurat, terlambat, eskalasi, transfer,
            anonim, dan kasus audit tampered pada CIV-2026-014).
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2 text-xs">
          <Button variant="outline" size="sm" asChild>
            <Link href="/transparency">
              <Building2 className="h-3.5 w-3.5" />
              Dashboard Transparansi
            </Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href="/track/CIV-2026-002">Tiket Terlambat (CIV-2026-002)</Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href="/admin/audit-logs">
              Demo Audit Tampered (CIV-2026-014)
            </Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
