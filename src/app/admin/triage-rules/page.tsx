"use client";

import { useMemo, useState } from "react";
import { useCivitas } from "@/context/civitas-context";
import { PRIORITY_SLA_MINUTES, formatSlaMinutesLabel } from "@/lib/sla";
import { runSmartTriage } from "@/lib/triage";
import { PriorityBadge } from "@/components/shared/status-badges";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { TicketPriority } from "@/types/civitas";
import { Plus, Sparkles, Trash2 } from "lucide-react";

export default function AdminTriageRulesPage() {
  const {
    triageRules,
    agencies,
    addTriageRule,
    updateTriageRule,
    deleteTriageRule,
  } = useCivitas();

  const [testText, setTestText] = useState("Ada kabel putus di simpang jalan");
  const [modalOpen, setModalOpen] = useState(false);
  const [keyword, setKeyword] = useState("");
  const [category, setCategory] = useState("Lalu Lintas & Penerangan");
  const [agencyId, setAgencyId] = useState("ag-dishub");
  const [priority, setPriority] = useState<TicketPriority>("HIGH");
  const [urgencyScore, setUrgencyScore] = useState(80);

  const preview = useMemo(
    () => runSmartTriage(testText, "", category, triageRules),
    [testText, category, triageRules],
  );
  const previewAgency = agencies.find((a) => a.id === preview.agencyId);

  const handleAdd = () => {
    if (!keyword.trim()) return;
    addTriageRule({
      keyword: keyword.trim().toLowerCase(),
      category,
      agencyId,
      priority,
      urgencyScore: Number(urgencyScore) || 70,
      slaMinutes: PRIORITY_SLA_MINUTES[priority],
      isActive: true,
    });
    setModalOpen(false);
    setKeyword("");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Badge variant="outline">FR-02 • Smart Triage Engine</Badge>
          <h1 className="mt-1 text-2xl font-bold text-primary">
            Manajemen Aturan Klasifikasi (Triage Rules)
          </h1>
          <p className="text-sm text-muted-foreground">
            Kelola aturan keyword untuk menentukan kategori, instansi,
            prioritas, dan SLA otomatis.
          </p>
        </div>
        <Button onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" />
          Tambah Rule Baru
        </Button>
      </div>

      {/* Live Preview Tester */}
      <Card className="border-accent/30">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-accent-strong" />
            Uji Simulasi Klasifikasi Rule
          </CardTitle>
          <CardDescription>
            Ketik contoh judul laporan untuk melihat rule mana yang cocok.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Input
            value={testText}
            onChange={(e) => setTestText(e.target.value)}
            placeholder="Ketik judul laporan uji..."
          />
          <div className="grid gap-3 rounded-md border bg-muted/40 p-3 text-xs sm:grid-cols-4">
            <div>
              <span className="text-muted-foreground">Kategori</span>
              <p className="font-semibold">{preview.category}</p>
            </div>
            <div>
              <span className="text-muted-foreground">Instansi</span>
              <p className="font-semibold">{previewAgency?.name}</p>
            </div>
            <div>
              <span className="text-muted-foreground">Prioritas & Skor</span>
              <p className="font-semibold">
                {preview.priority} ({preview.urgencyScore})
              </p>
            </div>
            <div>
              <span className="text-muted-foreground">SLA</span>
              <p className="font-mono font-semibold">
                {formatSlaMinutesLabel(preview.slaMinutes)}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Daftar Aturan Aktif & Nonaktif ({triageRules.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Keyword</TableHead>
                <TableHead>Kategori</TableHead>
                <TableHead>Instansi</TableHead>
                <TableHead>Prioritas</TableHead>
                <TableHead>Skor</TableHead>
                <TableHead>SLA</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {triageRules.map((r) => {
                const ag = agencies.find((a) => a.id === r.agencyId);
                return (
                  <TableRow key={r.id}>
                    <TableCell className="font-mono font-semibold text-primary">
                      {r.keyword}
                    </TableCell>
                    <TableCell className="text-xs">{r.category}</TableCell>
                    <TableCell className="text-xs">{ag?.shortName}</TableCell>
                    <TableCell>
                      <PriorityBadge priority={r.priority} />
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {r.urgencyScore}
                    </TableCell>
                    <TableCell className="text-xs">
                      {formatSlaMinutesLabel(r.slaMinutes)}
                    </TableCell>
                    <TableCell>
                      <Badge variant={r.isActive ? "safe" : "secondary"}>
                        {r.isActive ? "Aktif" : "Nonaktif"}
                      </Badge>
                    </TableCell>
                    <TableCell className="flex gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          updateTriageRule(r.id, { isActive: !r.isActive })
                        }
                      >
                        {r.isActive ? "Matikan" : "Aktifkan"}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => deleteTriageRule(r.id)}
                        aria-label={`Hapus ${r.keyword}`}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Tambah Aturan Triage</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            <div>
              <label className="mb-1 block text-xs font-medium">Keyword</label>
              <Input
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="Contoh: banjir bandang"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Kategori</label>
              <Input
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="mb-1 block text-xs font-medium">
                  Instansi
                </label>
                <select
                  value={agencyId}
                  onChange={(e) => setAgencyId(e.target.value)}
                  className="h-10 w-full rounded-md border bg-card px-2 text-xs"
                >
                  {agencies.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.shortName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">
                  Prioritas
                </label>
                <select
                  value={priority}
                  onChange={(e) =>
                    setPriority(e.target.value as TicketPriority)
                  }
                  className="h-10 w-full rounded-md border bg-card px-2 text-xs"
                >
                  <option value="EMERGENCY">EMERGENCY</option>
                  <option value="HIGH">HIGH</option>
                  <option value="MEDIUM">MEDIUM</option>
                  <option value="LOW">LOW</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Skor</label>
                <Input
                  type="number"
                  min={1}
                  max={100}
                  value={urgencyScore}
                  onChange={(e) => setUrgencyScore(Number(e.target.value))}
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Batal
            </Button>
            <Button onClick={handleAdd} disabled={!keyword.trim()}>
              Simpan Rule
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
