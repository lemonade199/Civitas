"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { staffFetch } from "@/lib/client/fetch-with-timeout";
import { PRIORITY_SLA_MINUTES, formatSlaMinutesLabel } from "@/lib/sla";
import type {
  AdminTriageRuleRow,
  AdminTriageRulesData,
} from "@/lib/server/admin";
import { ADMIN_REPORT_CATEGORIES } from "@/lib/validations/admin";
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
import type { TicketPriority } from "@/types/database";
import { AlertCircle, Info, Loader2, Pencil, Plus, Sparkles, Trash2 } from "lucide-react";

interface SimResult {
  category: string;
  agencyName: string;
  priority: TicketPriority;
  urgencyScore: number;
  slaMinutes: number;
  matchedKeywords: string[];
  reason: string;
}

export function AdminTriageRulesView({
  data,
}: {
  data: AdminTriageRulesData;
}) {
  const router = useRouter();
  const activeAgencies = useMemo(
    () => data.agencies.filter((a) => a.isActive),
    [data.agencies],
  );

  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [deletingRule, setDeletingRule] = useState<AdminTriageRuleRow | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Simulator
  const [testTitle, setTestTitle] = useState("Ada kabel putus di simpang jalan");
  const [testCategory, setTestCategory] = useState<string>("");
  const [simulating, setSimulating] = useState(false);
  const [simResult, setSimResult] = useState<SimResult | null>(null);

  // Create/Edit modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<AdminTriageRuleRow | null>(
    null,
  );
  const [keyword, setKeyword] = useState("");
  const [category, setCategory] = useState<string>(ADMIN_REPORT_CATEGORIES[0]);
  const [agencyId, setAgencyId] = useState(activeAgencies[0]?.id ?? "");
  const [priority, setPriority] = useState<TicketPriority>("HIGH");
  const [urgencyScore, setUrgencyScore] = useState(80);
  const [slaMinutes, setSlaMinutes] = useState(PRIORITY_SLA_MINUTES.HIGH);

  const openCreateModal = () => {
    setError(null);
    setFeedback(null);
    setEditingRule(null);
    setKeyword("");
    setCategory(ADMIN_REPORT_CATEGORIES[0]);
    setAgencyId(activeAgencies[0]?.id ?? "");
    setPriority("HIGH");
    setUrgencyScore(80);
    setSlaMinutes(PRIORITY_SLA_MINUTES.HIGH);
    setModalOpen(true);
  };

  const openEditModal = (rule: AdminTriageRuleRow) => {
    setError(null);
    setFeedback(null);
    setEditingRule(rule);
    setKeyword(rule.keyword);
    setCategory(
      ADMIN_REPORT_CATEGORIES.includes(
        rule.category as (typeof ADMIN_REPORT_CATEGORIES)[number],
      )
        ? rule.category
        : ADMIN_REPORT_CATEGORIES[0],
    );
    setAgencyId(rule.agencyId);
    setPriority(rule.priority);
    setUrgencyScore(rule.urgencyScore);
    setSlaMinutes(rule.slaMinutes);
    setModalOpen(true);
  };

  const inactiveSelectedAgency = useMemo(
    () =>
      agencyId
        ? (data.agencies.find((a) => a.id === agencyId && !a.isActive) ?? null)
        : null,
    [agencyId, data.agencies],
  );

  const handleSave = async () => {
    if (busyRef.current || busy || !keyword.trim() || !agencyId) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const url = editingRule
        ? `/api/admin/triage-rules/${editingRule.id}`
        : "/api/admin/triage-rules";
      const method = editingRule ? "PATCH" : "POST";

      const res = await staffFetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          keyword: keyword.trim().toLowerCase(),
          category,
          agencyId,
          priority,
          urgencyScore: Number(urgencyScore),
          slaMinutes: Number(slaMinutes),
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!res.ok) {
        setError(json?.error ?? "Gagal menyimpan aturan klasifikasi.");
        return;
      }
      setFeedback(
        editingRule
          ? `Aturan "${keyword.trim().toLowerCase()}" diperbarui.`
          : `Aturan "${keyword.trim().toLowerCase()}" ditambahkan.`,
      );
      setModalOpen(false);
      router.refresh();
    } catch {
      setError("Terjadi gangguan koneksi ke server.");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const handleToggleActive = async (rule: AdminTriageRuleRow) => {
    if (busyRef.current || busy) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await staffFetch(`/api/admin/triage-rules/${rule.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !rule.isActive }),
      });
      const json = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!res.ok) {
        setError(json?.error ?? "Gagal mengubah status aturan.");
        return;
      }
      setFeedback(
        `Aturan "${rule.keyword}" kini ${!rule.isActive ? "Aktif" : "Nonaktif"}.`,
      );
      router.refresh();
    } catch {
      setError("Terjadi gangguan koneksi ke server.");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const handleDelete = async (rule: AdminTriageRuleRow) => {
    if (busyRef.current || busy) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await staffFetch(`/api/admin/triage-rules/${rule.id}`, {
        method: "DELETE",
      });
      const json = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!res.ok) {
        setError(json?.error ?? "Gagal menghapus aturan.");
        return;
      }
      setFeedback(`Aturan "${rule.keyword}" telah dihapus.`);
      setDeletingRule(null);
      router.refresh();
    } catch {
      setError("Terjadi gangguan koneksi ke server.");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const handleSimulate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (simulating || !testTitle.trim()) return;
    setSimulating(true);
    setError(null);
    try {
      const res = await staffFetch("/api/admin/triage-rules/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: testTitle.trim(),
          description: "",
          category: testCategory,
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        triage?: SimResult;
        error?: string;
      } | null;
      if (!res.ok || !json?.triage) {
        setError(json?.error ?? "Gagal menjalankan simulasi klasifikasi.");
        return;
      }
      setSimResult(json.triage);
    } catch {
      setError("Terjadi gangguan koneksi saat menjalankan simulasi.");
    } finally {
      setSimulating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Badge variant="outline">Smart Triage Engine</Badge>
          <h1 className="mt-1 text-2xl font-bold text-primary">
            Manajemen Aturan Klasifikasi (Triage Rules)
          </h1>
          <p className="text-sm text-muted-foreground">
            Kelola aturan keyword berbasis aturan untuk menentukan kategori,
            instansi, prioritas, dan SLA otomatis.
          </p>
        </div>
        <Button disabled={!data.configured} onClick={openCreateModal}>
          <Plus className="h-4 w-4" />
          Tambah Rule Baru
        </Button>
      </div>

      {!data.configured && (
        <div className="flex items-start gap-2.5 rounded-lg border border-sla-warning/40 bg-sla-warning/10 p-3.5 text-xs text-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-sla-warning" />
          <span>
            Layanan database belum aktif. Manajemen aturan klasifikasi
            membutuhkan konfigurasi backend aktif.
          </span>
        </div>
      )}

      {data.loadError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-destructive/40 bg-destructive/10 p-3.5 text-xs text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>Gagal memuat daftar aturan klasifikasi dari server.</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className="rounded-lg border border-sla-safe/40 bg-sla-safe/10 p-3 text-xs font-medium text-sla-safe"
        >
          {feedback}
        </div>
      )}

      {/* Live Preview Tester */}
      <Card className="border-accent/30">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-accent-strong" />
            Uji Simulasi Klasifikasi Rule (Server Engine)
          </CardTitle>
          <CardDescription>
            Uji teks laporan terhadap aturan aktif di database secara langsung.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <form onSubmit={handleSimulate} className="flex flex-col gap-2 sm:flex-row">
            <Input
              value={testTitle}
              onChange={(e) => setTestTitle(e.target.value)}
              placeholder="Ketik judul laporan uji..."
              aria-label="Judul laporan uji"
              className="flex-1"
            />
            <select
              value={testCategory}
              onChange={(e) => setTestCategory(e.target.value)}
              className="h-10 rounded-md border bg-card px-2.5 text-xs"
              aria-label="Kategori uji opsional"
            >
              <option value="">Kategori Default</option>
              {ADMIN_REPORT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <Button
              type="submit"
              disabled={!data.configured || simulating || !testTitle.trim()}
            >
              {simulating && <Loader2 className="h-4 w-4 animate-spin" />}
              Uji Klasifikasi
            </Button>
          </form>

          {simResult && (
            <div className="space-y-2 rounded-md border bg-muted/40 p-3 text-xs">
              <div className="grid gap-3 sm:grid-cols-4">
                <div>
                  <span className="text-muted-foreground">Kategori</span>
                  <p className="font-semibold">{simResult.category}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Instansi</span>
                  <p className="font-semibold">{simResult.agencyName}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">
                    Prioritas & Skor
                  </span>
                  <p className="font-semibold">
                    {simResult.priority} ({simResult.urgencyScore})
                  </p>
                </div>
                <div>
                  <span className="text-muted-foreground">SLA</span>
                  <p className="font-mono font-semibold">
                    {formatSlaMinutesLabel(simResult.slaMinutes)}
                  </p>
                </div>
              </div>
              <p className="text-muted-foreground">{simResult.reason}</p>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Daftar Aturan Aktif & Nonaktif ({data.rules.length})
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
              {data.rules.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={8}
                    className="py-8 text-center text-muted-foreground"
                  >
                    Belum ada aturan triage tersimpan.
                  </TableCell>
                </TableRow>
              ) : (
                data.rules.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-mono font-semibold text-primary">
                      {r.keyword}
                    </TableCell>
                    <TableCell className="text-xs">{r.category}</TableCell>
                    <TableCell className="text-xs">{r.agencyCode}</TableCell>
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
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busy}
                          onClick={() => openEditModal(r)}
                          aria-label={`Ubah ${r.keyword}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={() => handleToggleActive(r)}
                        >
                          {r.isActive ? "Matikan" : "Aktifkan"}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busy}
                          onClick={() => setDeletingRule(r)}
                          aria-label={`Hapus ${r.keyword}`}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog
        open={modalOpen}
        onOpenChange={(open) => !busy && setModalOpen(open)}
      >
        <DialogContent hideCloseButton={busy}>
          <DialogHeader>
            <DialogTitle>
              {editingRule ? "Ubah Aturan Triage" : "Tambah Aturan Triage"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            {error && (
              <div
                role="alert"
                className="rounded-md border border-destructive/40 bg-destructive/10 p-2.5 text-xs text-destructive"
              >
                {error}
              </div>
            )}
            <div>
              <label
                htmlFor="tr-keyword"
                className="mb-1 block text-xs font-medium"
              >
                Keyword
              </label>
              <Input
                id="tr-keyword"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="Contoh: banjir bandang"
                maxLength={80}
              />
            </div>
            <div>
              <label
                htmlFor="tr-category"
                className="mb-1 block text-xs font-medium"
              >
                Kategori
              </label>
              <select
                id="tr-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="h-10 w-full rounded-md border bg-card px-2.5 text-sm"
              >
                {ADMIN_REPORT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="tr-agency"
                  className="mb-1 block text-xs font-medium"
                >
                  Instansi
                </label>
                <select
                  id="tr-agency"
                  value={agencyId}
                  onChange={(e) => setAgencyId(e.target.value)}
                  className="h-10 w-full rounded-md border bg-card px-2 text-xs"
                >
                  {inactiveSelectedAgency && (
                    <option value={inactiveSelectedAgency.id}>
                      {inactiveSelectedAgency.name} (
                      {inactiveSelectedAgency.code}) (Nonaktif)
                    </option>
                  )}
                  {activeAgencies.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.code})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="tr-priority"
                  className="mb-1 block text-xs font-medium"
                >
                  Prioritas
                </label>
                <select
                  id="tr-priority"
                  value={priority}
                  onChange={(e) => {
                    const p = e.target.value as TicketPriority;
                    setPriority(p);
                    if (!editingRule) setSlaMinutes(PRIORITY_SLA_MINUTES[p]);
                  }}
                  className="h-10 w-full rounded-md border bg-card px-2 text-xs"
                >
                  <option value="EMERGENCY">EMERGENCY</option>
                  <option value="HIGH">HIGH</option>
                  <option value="MEDIUM">MEDIUM</option>
                  <option value="LOW">LOW</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="tr-score"
                  className="mb-1 block text-xs font-medium"
                >
                  Skor Urgensi (0–100)
                </label>
                <Input
                  id="tr-score"
                  type="number"
                  min={0}
                  max={100}
                  value={urgencyScore}
                  onChange={(e) => setUrgencyScore(Number(e.target.value))}
                />
              </div>
              <div>
                <label
                  htmlFor="tr-sla"
                  className="mb-1 block text-xs font-medium"
                >
                  SLA (Menit)
                </label>
                <Input
                  id="tr-sla"
                  type="number"
                  min={15}
                  max={60 * 24 * 90}
                  value={slaMinutes}
                  onChange={(e) => setSlaMinutes(Number(e.target.value))}
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => setModalOpen(false)}
            >
              Batal
            </Button>
            <Button
              onClick={handleSave}
              disabled={busy || keyword.trim().length < 2 || !agencyId}
            >
              {busy ? "Menyimpan..." : "Simpan Rule"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(deletingRule)}
        onOpenChange={(open) => !busy && !open && setDeletingRule(null)}
      >
        <DialogContent hideCloseButton={busy}>
          <DialogHeader>
            <DialogTitle>Hapus Aturan Triage</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Yakin ingin menghapus aturan kata kunci{" "}
            <span className="font-semibold text-foreground">
              &ldquo;{deletingRule?.keyword}&rdquo;
            </span>
            ? Tindakan ini tidak dapat dibatalkan.
          </p>
          <DialogFooter>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => setDeletingRule(null)}
            >
              Batal
            </Button>
            <Button
              variant="destructive"
              disabled={busy || !deletingRule}
              onClick={() => deletingRule && handleDelete(deletingRule)}
            >
              {busy ? "Menghapus..." : "Hapus Aturan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
