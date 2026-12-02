"use client";

import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useCivitas } from "@/context/civitas-context";
import { findSimilarTickets, runSmartTriage } from "@/lib/triage";
import { PRIORITY_LABELS, formatSlaMinutesLabel } from "@/lib/sla";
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
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertCircle,
  CheckCircle2,
  EyeOff,
  FileImage,
  Info,
  Loader2,
  Sparkles,
  ThumbsUp,
  Trash2,
  Upload,
} from "lucide-react";

const CATEGORIES = [
  "Jalan & Infrastruktur",
  "Lalu Lintas & Penerangan",
  "Lingkungan & Kebersihan",
  "Ketertiban Umum",
  "Layanan Sosial",
  "Lainnya",
];

function ReportForm() {
  const searchParams = useSearchParams();
  const kategoriParam = searchParams.get("kategori");
  const router = useRouter();
  const {
    agencies,
    triageRules,
    tickets,
    submitReport,
    supportTicket,
    supportedTicketIds,
  } = useCivitas();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  // Quick-pick links from the landing page pass the category in the URL.
  const [category, setCategory] = useState(
    () => CATEGORIES.find((c) => c === kategoriParam) ?? CATEGORIES[0],
  );
  const [location, setLocation] = useState("");
  const [kelurahan, setKelurahan] = useState("");
  const [rtRw, setRtRw] = useState("");
  const [reporterName, setReporterName] = useState("");
  const [reporterContact, setReporterContact] = useState("");
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [files, setFiles] = useState<
    Array<{ name: string; sizeKb: number; type: string }>
  >([]);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const triagePreview = useMemo(() => {
    if (!title.trim() && !description.trim()) return null;
    return runSmartTriage(title, description, category, triageRules);
  }, [title, description, category, triageRules]);

  const similarTickets = useMemo(() => {
    if (title.trim().length < 5) return [];
    return findSimilarTickets(title, description, category, tickets);
  }, [title, description, category, tickets]);

  const previewAgency = agencies.find(
    (a) => a.id === triagePreview?.agencyId,
  );

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files ?? []);
    if (picked.length === 0) return;

    const mapped = picked.slice(0, 3 - files.length).map((f) => ({
      name: f.name,
      sizeKb: Math.max(1, Math.round(f.size / 1024)),
      type: f.type || "image/jpeg",
    }));
    setFiles((prev) => [...prev, ...mapped]);
    e.target.value = "";
  };

  const addSampleFile = () => {
    if (files.length >= 3) return;
    setFiles((prev) => [
      ...prev,
      {
        name: `foto-bukti-${prev.length + 1}.jpg`,
        sizeKb: 485,
        type: "image/jpeg",
      },
    ]);
  };

  const validate = () => {
    const next: Record<string, string> = {};
    if (title.trim().length < 8) {
      next.title = "Judul laporan minimal 8 karakter agar mudah ditindaklanjuti.";
    }
    if (description.trim().length < 15) {
      next.description = "Deskripsi minimal 15 karakter.";
    }
    if (!location.trim()) {
      next.location = "Lokasi kejadian wajib diisi.";
    }
    if (!kelurahan.trim()) {
      next.kelurahan = "Kelurahan wajib diisi.";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handlePreSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (!validate()) return;
    setConfirmOpen(true);
  };

  const handleConfirmSubmit = () => {
    setSubmitting(true);
    setSubmitError(null);
    setTimeout(() => {
      try {
        submitReport({
          title: title.trim(),
          description: description.trim(),
          category,
          location: location.trim(),
          kelurahan: kelurahan.trim(),
          rtRw: rtRw.trim() || "-",
          reporterName: reporterName.trim(),
          reporterContact: reporterContact.trim(),
          isAnonymous,
          files,
        });
        setConfirmOpen(false);
        setSubmitting(false);
        router.push("/report/success");
      } catch {
        setSubmitting(false);
        setSubmitError("Terjadi kesalahan saat mengirim laporan simulasi.");
      }
    }, 650);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-6">
        <Badge variant="outline">FR-01 & FR-02 • Pelaporan Publik</Badge>
        <h1 className="mt-2 text-2xl font-bold text-primary sm:text-3xl">
          Buat Laporan Permasalahan Publik
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Kirim aduan tanpa perlu login. Sistem akan menjalankan Smart Triage
          untuk menentukan kategori, instansi tujuan, dan target SLA.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Form */}
        <form
          onSubmit={handlePreSubmit}
          className="lg:col-span-8 space-y-5"
          noValidate
        >
          {submitError && (
            <div className="flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {submitError}
            </div>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Detail Kejadian</CardTitle>
              <CardDescription>
                Field bertanda <span className="text-destructive">*</span> wajib
                diisi.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium">
                  Judul Laporan <span className="text-destructive">*</span>
                </label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Kabel putus menjuntai di Jl. Pemuda"
                />
                {errors.title && (
                  <p className="mt-1 text-xs text-destructive">{errors.title}</p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium">
                  Deskripsi Laporan <span className="text-destructive">*</span>
                </label>
                <textarea
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Jelaskan kondisi di lapangan, dampak bagi warga, dan patokan lokasi..."
                  className="w-full rounded-md border border-input bg-card px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
                {errors.description && (
                  <p className="mt-1 text-xs text-destructive">
                    {errors.description}
                  </p>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium">
                    Kategori <span className="text-destructive">*</span>
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="h-10 w-full rounded-md border border-input bg-card px-3 text-sm"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium">
                    Lokasi / Nama Jalan{" "}
                    <span className="text-destructive">*</span>
                  </label>
                  <Input
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Contoh: Jl. Pandanaran No. 18"
                  />
                  {errors.location && (
                    <p className="mt-1 text-xs text-destructive">
                      {errors.location}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium">
                    Kelurahan <span className="text-destructive">*</span>
                  </label>
                  <Input
                    value={kelurahan}
                    onChange={(e) => setKelurahan(e.target.value)}
                    placeholder="Contoh: Mugassari"
                  />
                  {errors.kelurahan && (
                    <p className="mt-1 text-xs text-destructive">
                      {errors.kelurahan}
                    </p>
                  )}
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium">
                    RT / RW (Opsional)
                  </label>
                  <Input
                    value={rtRw}
                    onChange={(e) => setRtRw(e.target.value)}
                    placeholder="Contoh: 03/01"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Duplicate Detection */}
          {similarTickets.length > 0 && (
            <Card className="border-sla-warning/40 bg-sla-warning/5">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-sm text-sla-warning">
                  <Info className="h-4 w-4" />
                  Laporan Serupa Terdeteksi (FR-09)
                </CardTitle>
                <CardDescription>
                  Jika laporan di bawah sesuai dengan masalah yang Anda temui,
                  Anda dapat mendukung laporan yang sudah ada tanpa membuat
                  duplikat.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {similarTickets.map((st) => {
                  const alreadySupported = supportedTicketIds.includes(st.id);
                  return (
                    <div
                      key={st.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-card p-3 text-xs"
                    >
                      <div>
                        <Link
                          href={`/track/${st.trackingCode}`}
                          className="font-mono font-semibold text-primary hover:underline"
                        >
                          {st.trackingCode}
                        </Link>
                        <p className="font-medium text-foreground">
                          {st.title}
                        </p>
                        <p className="text-muted-foreground">{st.location}</p>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant={alreadySupported ? "secondary" : "outline"}
                        onClick={() => supportTicket(st.id)}
                      >
                        <ThumbsUp className="h-3.5 w-3.5" />
                        Dukung ({st.supportCount})
                      </Button>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          )}

          {/* Evidence Upload */}
          <Card>
            <CardHeader>
              <CardTitle>Foto atau Bukti Pendukung (Opsional)</CardTitle>
              <CardDescription>
                Maksimal 3 file (JPG/PNG/PDF). Preview file langsung tersedia.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-dashed border-primary/40 bg-muted/40 px-4 py-2.5 text-sm font-medium text-primary hover:bg-muted">
                  <Upload className="h-4 w-4" />
                  Pilih File Bukti
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    multiple
                    onChange={handleFilePick}
                    className="hidden"
                  />
                </label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addSampleFile}
                  disabled={files.length >= 3}
                >
                  + Simulasi Lampirkan Foto
                </Button>
              </div>

              {files.length > 0 && (
                <div className="grid gap-2 sm:grid-cols-2">
                  {files.map((f, idx) => (
                    <div
                      key={`${f.name}-${idx}`}
                      className="flex items-center justify-between rounded-md border bg-muted/30 p-2.5 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <FileImage className="h-4 w-4 shrink-0 text-accent-strong" />
                        <div className="truncate">
                          <p className="font-medium truncate">{f.name}</p>
                          <p className="text-muted-foreground">{f.sizeKb} KB</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setFiles((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="rounded p-1 text-destructive hover:bg-destructive/10 cursor-pointer"
                        aria-label={`Hapus ${f.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Reporter Identity & Privacy */}
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle>Identitas Pelapor (Opsional)</CardTitle>
                  <CardDescription>
                    Aktifkan mode anonim jika tidak ingin menyertakan nama dan
                    kontak.
                  </CardDescription>
                </div>
                <button
                  type="button"
                  onClick={() => setIsAnonymous((v) => !v)}
                  className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    isAnonymous
                      ? "border-primary bg-primary text-primary-foreground"
                      : "bg-card text-foreground"
                  }`}
                >
                  <EyeOff className="h-3.5 w-3.5" />
                  {isAnonymous ? "Mode Anonim: AKTIF" : "Lapor Sebagai Anonim"}
                </button>
              </div>
            </CardHeader>
            {!isAnonymous && (
              <CardContent className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium">
                    Nama Pelapor
                  </label>
                  <Input
                    value={reporterName}
                    onChange={(e) => setReporterName(e.target.value)}
                    placeholder="Opsional"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium">
                    Kontak (HP / Email)
                  </label>
                  <Input
                    value={reporterContact}
                    onChange={(e) => setReporterContact(e.target.value)}
                    placeholder="Opsional (tidak dipublikasikan)"
                  />
                </div>
              </CardContent>
            )}
          </Card>

          <div className="flex items-center justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setTitle("Kabel putus dan lampu jalan mati di Jl. Pemuda");
                setDescription(
                  "Terdapat kabel putus menjuntai di dekat tiang lampu jalan mati depan perkantoran Jl. Pemuda.",
                );
                setCategory("Lalu Lintas & Penerangan");
                setLocation("Jl. Pemuda No. 55");
                setKelurahan("Sekayu");
                setRtRw("02/04");
              }}
            >
              Isi Contoh Darurat
            </Button>
            <Button type="submit" size="lg">
              Kirim Laporan
            </Button>
          </div>
        </form>

        {/* Right Info & Live Smart Triage Panel */}
        <aside className="lg:col-span-4 space-y-4">
          <Card className="border-accent/30">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Sparkles className="h-4 w-4 text-accent-strong" />
                Simulasi Smart Triage
              </CardTitle>
              <CardDescription>
                Pratinjau klasifikasi otomatis saat Anda mengetik laporan.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              {!triagePreview ? (
                <p className="text-xs text-muted-foreground">
                  Mulai ketik judul/deskripsi (mis. &ldquo;kabel putus&rdquo;,
                  &ldquo;jalan amblas&rdquo;, &ldquo;pohon tumbang&rdquo;) untuk
                  melihat hasil triage otomatis.
                </p>
              ) : (
                <>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Kategori</span>
                    <span className="font-semibold">
                      {triagePreview.category}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Instansi Tujuan</span>
                    <span className="font-semibold">
                      {previewAgency?.name ?? "-"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Prioritas</span>
                    <Badge variant="warning">
                      {PRIORITY_LABELS[triagePreview.priority]}
                    </Badge>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Estimasi SLA</span>
                    <span className="font-mono font-semibold">
                      {formatSlaMinutesLabel(triagePreview.slaMinutes)}
                    </span>
                  </div>
                  {triagePreview.matchedKeywords.length > 0 && (
                    <div>
                      <span className="text-xs text-muted-foreground">
                        Keyword terdeteksi:
                      </span>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {triagePreview.matchedKeywords.map((kw) => (
                          <Badge key={kw} variant="accent" className="text-[10px]">
                            {kw}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                  <p className="rounded bg-muted p-2.5 text-xs text-muted-foreground">
                    {triagePreview.reason}
                  </p>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Panduan Laporan yang Baik
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs text-muted-foreground">
              <p className="flex items-start gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-sla-safe mt-0.5" />
                Sebutkan kondisi spesifik (mis. ukuran lubang, kabel putus).
              </p>
              <p className="flex items-start gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-sla-safe mt-0.5" />
                Sertakan patokan lokasi yang jelas agar petugas cepat menemukan titik.
              </p>
              <p className="flex items-start gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-sla-safe mt-0.5" />
                Informasi kontak pelapor tidak pernah ditampilkan pada tracking publik.
              </p>
            </CardContent>
          </Card>
        </aside>
      </div>

      {/* Confirmation Dialog */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Konfirmasi Pengiriman Laporan</DialogTitle>
            <DialogDescription>
              Pastikan detail laporan sudah benar. Sistem akan langsung membuat
              kode tracking dan mencatat event awal ke audit trail.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 rounded-md border bg-muted/40 p-3 text-xs">
            <p>
              <strong>Judul:</strong> {title}
            </p>
            <p>
              <strong>Lokasi:</strong> {location}, Kel. {kelurahan}
            </p>
            <p>
              <strong>Instansi Hasil Triage:</strong>{" "}
              {previewAgency?.name ?? "-"}
            </p>
            <p>
              <strong>Mode Privasi:</strong>{" "}
              {isAnonymous ? "Anonim" : reporterName || "Tanpa Nama"}
            </p>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmOpen(false)}
              disabled={submitting}
            >
              Periksa Lagi
            </Button>
            <Button
              type="button"
              onClick={handleConfirmSubmit}
              disabled={submitting}
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Ya, Kirim Laporan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function ReportPage() {
  return (
    <Suspense fallback={null}>
      <ReportForm />
    </Suspense>
  );
}
