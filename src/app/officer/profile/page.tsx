import { requireStaff } from "@/lib/auth/session";
import { getOfficerProfileSummary } from "@/lib/server/officer";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "PT";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default async function OfficerProfilePage() {
  const staff = await requireStaff(["OFFICER", "ADMIN"]);
  const summary = await getOfficerProfileSummary(staff);

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-primary">Profil Petugas</h1>
        <p className="text-sm text-muted-foreground">
          Informasi akun petugas dan instansi yang sedang aktif.
        </p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground font-bold">
              {getInitials(staff.fullName)}
            </div>
            <div>
              <CardTitle>{staff.fullName}</CardTitle>
              <CardDescription>{staff.email}</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="flex justify-between border-b pb-2">
            <span className="text-muted-foreground">Role</span>
            <Badge>{staff.role}</Badge>
          </div>
          <div className="flex justify-between border-b pb-2">
            <span className="text-muted-foreground">Instansi Terdaftar</span>
            <span className="font-semibold text-primary">
              {staff.agencyName ?? (staff.role === "ADMIN" ? "Semua Instansi" : "-")}
            </span>
          </div>
          <div className="flex justify-between border-b pb-2">
            <span className="text-muted-foreground">Status Akun</span>
            <Badge variant={staff.isActive ? "safe" : "destructive"}>
              {staff.isActive ? "Aktif" : "Nonaktif"}
            </Badge>
          </div>
          <div className="grid grid-cols-3 gap-2 pt-2 text-center">
            <div className="rounded-md border p-2.5">
              <p className="text-xs text-muted-foreground">Total Tiket</p>
              <p className="text-lg font-bold text-primary">{summary.total}</p>
            </div>
            <div className="rounded-md border p-2.5">
              <p className="text-xs text-muted-foreground">Tiket Aktif</p>
              <p className="text-lg font-bold text-sla-warning">
                {summary.active}
              </p>
            </div>
            <div className="rounded-md border p-2.5">
              <p className="text-xs text-muted-foreground">Selesai</p>
              <p className="text-lg font-bold text-sla-safe">
                {summary.completed}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
