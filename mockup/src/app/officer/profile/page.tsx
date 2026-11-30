"use client";

import { useCivitas } from "@/context/civitas-context";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default function OfficerProfilePage() {
  const { users, agencies, activeOfficerAgencyId } = useCivitas();
  const agency = agencies.find((a) => a.id === activeOfficerAgencyId);
  const officer =
    users.find(
      (u) => u.role === "OFFICER" && u.agencyId === activeOfficerAgencyId,
    ) ?? users.find((u) => u.role === "OFFICER");

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-primary">Profil Petugas</h1>
        <p className="text-sm text-muted-foreground">
          Informasi akun petugas dan instansi yang sedang aktif pada simulasi.
        </p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground font-bold">
              {officer?.avatarInitials ?? "PT"}
            </div>
            <div>
              <CardTitle>{officer?.name ?? "Petugas Instansi"}</CardTitle>
              <CardDescription>{officer?.email}</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="flex justify-between border-b pb-2">
            <span className="text-muted-foreground">Role</span>
            <Badge>OFFICER</Badge>
          </div>
          <div className="flex justify-between border-b pb-2">
            <span className="text-muted-foreground">Instansi Terdaftar</span>
            <span className="font-semibold text-primary">
              {agency?.name ?? "-"}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Status Akun</span>
            <Badge variant="safe">Aktif</Badge>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
