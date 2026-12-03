"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { addMyReport } from "@/lib/my-reports";
import { PRIORITY_LABELS, formatSlaMinutesLabel } from "@/lib/sla";
import type {
  ServerTriageResult,
  SimilarTicketSummary,
} from "@/lib/server/triage";
import {
  MAX_EVIDENCE_FILES,
  REPORT_CATEGORIES,
  reportFormSchema,
  validateEvidenceFile,
  type ReportFormValues,
} from "@/lib/validations/report";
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
  FileText,
  Info,
  Loader2,
  Sparkles,
  ThumbsUp,
  Trash2,
  Upload,
} from "lucide-react";

interface PreviewItem {
  file: File;
  objectUrl: string | null;
}

export interface SubmittedReportSummary {
  trackingCode: string;
  category: string;
  priority: "LOW" | "MEDIUM" | "HIGH" | "EMERGENCY";
  agencyName: string;
  slaDurationMinutes: number;
  slaDeadline: string;
  matchedKeywords: string[];
  triageReason: string | null;
}

export function ReportForm({
  supabaseConfigured,
}: {
  supabaseConfigured: boolean;
}) {
  const router = useRouter();
  const {
    register,
    control,
    handleSubmit,
    setValue,
    setError: setFieldError,
    formState: { errors },
  } = useForm<ReportFormValues>({
    resolver: zodResolver(reportFormSchema),
    defaultValues: {
      title: "",
      description: "",
      category: REPORT_CATEGORIES[0],
      location: "",
      kelurahan: "",
      rtRw: "",
      isAnonymous: false,
      reporterName: "",
      reporterContact: "",
    },
  });

  const watchedTitle = useWatch({ control, name: "title" });
  const watchedDescription = useWatch({ control, name: "description" });
  const watchedCategory = useWatch({ control, name: "category" });
  const watchedLocation = useWatch({ control, name: "location" });
  const watchedKelurahan = useWatch({ control, name: "kelurahan" });
  const watchedIsAnonymous = useWatch({ control, name: "isAnonymous" });
  const watchedReporterName = useWatch({ control, name: "reporterName" });

  const [evidenceItems, setEvidenceItems] = useState<PreviewItem[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [triagePreview, setTriagePreview] = useState<ServerTriageResult | null>(
    null,
  );
  const [similarTickets, setSimilarTickets] = useState<SimilarTicketSummary[]>(
    [],
  );
  const [supportedCodes, setSupportedCodes] = useState<string[]>([]);
  const [supportingCode, setSupportingCode] = useState<string | null>(null);

  const [pendingValues, setPendingValues] = useState<ReportFormValues | null>(
    null,
  );
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Clean up object URLs on unmount
  useEffect(() => {
    return () => {
      evidenceItems.forEach((item) => {
        if (item.objectUrl) URL.revokeObjectURL(item.objectUrl);
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Debounced server triage & duplicate suggestion preview
  const hasPreviewQuery = Boolean(
    watchedTitle.trim() || watchedDescription.trim(),
  );

  useEffect(() => {
    if (!hasPreviewQuery) {
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch("/api/reports/triage-preview", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: watchedTitle,
            description: watchedDescription,
            category: watchedCategory,
            location: watchedLocation,
          }),
          signal: controller.signal,
        });
        if (!res.ok) return;
        const json = (await res.json()) as {
          triage: ServerTriageResult | null;
          similar: SimilarTicketSummary[];
        };
        setTriagePreview(json.triage ?? null);
        setSimilarTickets(json.similar ?? []);
      } catch {
        // ignore abort or transient preview failure
      }
    }, 400);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [hasPreviewQuery, watchedTitle, watchedDescription, watchedCategory, watchedLocation]);

  const activeTriagePreview = hasPreviewQuery ? triagePreview : null;
  const activeSimilarTickets = hasPreviewQuery ? similarTickets : [];

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFileError(null);
    const picked = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (picked.length === 0) return;

    const remainingSlots = MAX_EVIDENCE_FILES - evidenceItems.length;
    if (remainingSlots <= 0) {
      setFileError(`Maksimal ${MAX_EVIDENCE_FILES} file bukti.`);
      return;
    }

    const added: PreviewItem[] = [];
    for (const file of picked.slice(0, remainingSlots)) {
      const err = validateEvidenceFile({
        name: file.name,
        type: file.type,
        size: file.size,
      });
      if (err) {
        setFileError(err);
        return;
      }
      added.push({
        file,
        objectUrl: file.type.startsWith("image/")
          ? URL.createObjectURL(file)
          : null,
      });
    }

    setEvidenceItems((prev) => [...prev, ...added]);
  };

  const removeFile = (index: number) => {
    setEvidenceItems((prev) => {
      const target = prev[index];
      if (target?.objectUrl) URL.revokeObjectURL(target.objectUrl);
      return prev.filter((_, i) => i !== index);
    });
    setFileError(null);
  };

  const handleSupportSimilar = async (trackingCode: string) => {
    if (supportedCodes.includes(trackingCode) || supportingCode) return;
    setSupportingCode(trackingCode);
    try {
      const res = await fetch(
        `/api/reports/${encodeURIComponent(trackingCode)}/support`,
        { method: "POST" },
      );
      const json = (await res.json()) as {
        supportCount?: number;
        alreadySupported?: boolean;
      };
      if (res.ok && typeof json.supportCount === "number") {
        setSupportedCodes((prev) => [...prev, trackingCode]);
        setSimilarTickets((prev) =>
          prev.map((item) =>
            item.trackingCode === trackingCode
              ? { ...item, supportCount: json.supportCount! }
              : item,
          ),
        );
      } else if (res.status === 409 || json.alreadySupported) {
        setSupportedCodes((prev) => [...prev, trackingCode]);
      }
    } finally {
      setSupportingCode(null);
    }
  };

  const onValidSubmit = (values: ReportFormValues) => {
    setSubmitError(null);
    setPendingValues(values);
  };

  const handleConfirmSubmit = async () => {
    if (!pendingValues) return;
    setSubmitting(true);
    setSubmitError(null);

    try {
      const body = new FormData();
      body.set("title", pendingValues.title);
      body.set("description", pendingValues.description);
      body.set("category", pendingValues.category);
      body.set("location", pendingValues.location);
      body.set("kelurahan", pendingValues.kelurahan);
      body.set("rtRw", pendingValues.rtRw);
      body.set("isAnonymous", String(pendingValues.isAnonymous));
      body.set("reporterName", pendingValues.reporterName);
      body.set("reporterContact", pendingValues.reporterContact);
      for (const item of evidenceItems) {
        body.append("files", item.file);
      }

      const res = await fetch("/api/reports", { method: "POST", body });
      const json = (await res.json()) as Partial<SubmittedReportSummary> & {
        error?: string;
        fieldErrors?: Record<string, string>;
      };

      if (!res.ok || !json.trackingCode) {
        if (json.fieldErrors) {
          for (const [k, msg] of Object.entries(json.fieldErrors)) {
            setFieldError(k as keyof ReportFormValues, { message: msg });
          }
        }
        setSubmitError(
          json.error ?? "Gagal mengirim laporan. Periksa kembali isian Anda.",
        );
        setPendingValues(null);
        setSubmitting(false);
        return;
      }

      addMyReport(json.trackingCode);
      try {
        window.sessionStorage.setItem(
          `civitas-report-summary:${json.trackingCode}`,
          JSON.stringify(json),
        );
      } catch {
        // ignore storage restrictions
      }

      setSubmitting(false);
      setPendingValues(null);
      router.push(
        `/report/success?code=${encodeURIComponent(json.trackingCode)}`,
      );
    } catch {
      setSubmitting(false);
      setPendingValues(null);
      setSubmitError("Terjadi gangguan koneksi saat mengirim laporan.");
    }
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

      {!supabaseConfigured && (
        <div className="mb-6 flex items-start gap-2.5 rounded-lg border border-sla-warning/40 bg-sla-warning/10 p-3.5 text-xs text-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-sla-warning" />
          <span>
            Database Supabase belum dikonfigurasi di <code>.env.local</code>.
            Validasi form dan upload preview berjalan normal, tetapi pengiriman
            laporan ke server membutuhkan kredensial Supabase aktif.
          </span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSubmit(onValidSubmit)}
          className="lg:col-span-8 space-y-5"
          noValidate
        >
          {submitError && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{submitError}</span>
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
                <label
                  htmlFor="report-title"
                  className="mb-1.5 block text-sm font-medium"
                >
                  Judul Laporan <span className="text-destructive">*</span>
                </label>
                <Input
                  id="report-title"
                  placeholder="Contoh: Kabel putus menjuntai di Jl. Pemuda"
                  {...register("title")}
                />
                {errors.title && (
                  <p className="mt-1 text-xs text-destructive">
                    {errors.title.message}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="report-description"
                  className="mb-1.5 block text-sm font-medium"
                >
                  Deskripsi Laporan <span className="text-destructive">*</span>
                </label>
                <textarea
                  id="report-description"
                  rows={4}
                  placeholder="Jelaskan kondisi di lapangan, dampak bagi warga, dan patokan lokasi..."
                  className="w-full rounded-md border border-input bg-card px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  {...register("description")}
                />
                {errors.description && (
                  <p className="mt-1 text-xs text-destructive">
                    {errors.description.message}
                  </p>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="report-category"
                    className="mb-1.5 block text-sm font-medium"
                  >
                    Kategori <span className="text-destructive">*</span>
                  </label>
                  <select
                    id="report-category"
                    className="h-10 w-full rounded-md border border-input bg-card px-3 text-sm"
                    {...register("category")}
                  >
                    {REPORT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="report-location"
                    className="mb-1.5 block text-sm font-medium"
                  >
                    Lokasi / Nama Jalan{" "}
                    <span className="text-destructive">*</span>
                  </label>
                  <Input
                    id="report-location"
                    placeholder="Contoh: Jl. Pandanaran No. 18"
                    {...register("location")}
                  />
                  {errors.location && (
                    <p className="mt-1 text-xs text-destructive">
                      {errors.location.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="report-kelurahan"
                    className="mb-1.5 block text-sm font-medium"
                  >
                    Kelurahan <span className="text-destructive">*</span>
                  </label>
                  <Input
                    id="report-kelurahan"
                    placeholder="Contoh: Mugassari"
                    {...register("kelurahan")}
                  />
                  {errors.kelurahan && (
                    <p className="mt-1 text-xs text-destructive">
                      {errors.kelurahan.message}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="report-rtrw"
                    className="mb-1.5 block text-sm font-medium"
                  >
                    RT / RW (Opsional)
                  </label>
                  <Input
                    id="report-rtrw"
                    placeholder="Contoh: 03/01"
                    {...register("rtRw")}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {activeSimilarTickets.length > 0 && (
            <Card className="border-sla-warning/40 bg-sla-warning/5">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-sm text-sla-warning">
                  <Info className="h-4 w-4" />
                  Laporan Serupa Terdeteksi (FR-09)
                </CardTitle>
                <CardDescription>
                  Jika masalah sama dengan laporan aktif di bawah, Anda dapat
                  mendukung tiket yang sudah ada tanpa membuat duplikat.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {activeSimilarTickets.map((st) => {
                  const supported = supportedCodes.includes(st.trackingCode);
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
                        <p className="text-muted-foreground">
                          {st.locationText}
                        </p>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant={supported ? "secondary" : "outline"}
                        disabled={supported || supportingCode === st.trackingCode}
                        onClick={() => handleSupportSimilar(st.trackingCode)}
                      >
                        <ThumbsUp className="h-3.5 w-3.5" />
                        {supported ? "Didukung" : "Dukung"} ({st.supportCount})
                      </Button>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Foto atau Bukti Pendukung (Opsional)</CardTitle>
              <CardDescription>
                Maksimal 3 file (JPG, PNG, WebP, atau PDF, maks 5 MB per file).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-dashed border-primary/40 bg-muted/40 px-4 py-2.5 text-sm font-medium text-primary hover:bg-muted">
                <Upload className="h-4 w-4" />
                Pilih File Bukti ({evidenceItems.length}/{MAX_EVIDENCE_FILES})
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  multiple
                  onChange={handleFilePick}
                  className="hidden"
                />
              </label>

              {fileError && (
                <p className="text-xs text-destructive">{fileError}</p>
              )}

              {evidenceItems.length > 0 && (
                <div className="grid gap-3 sm:grid-cols-2">
                  {evidenceItems.map((item, idx) => (
                    <div
                      key={`${item.file.name}-${idx}`}
                      className="flex items-center justify-between gap-2 rounded-md border bg-muted/30 p-2.5 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {item.objectUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={item.objectUrl}
                            alt={item.file.name}
                            className="h-10 w-10 shrink-0 rounded object-cover border"
                          />
                        ) : item.file.type === "application/pdf" ? (
                          <FileText className="h-5 w-5 shrink-0 text-primary" />
                        ) : (
                          <FileImage className="h-5 w-5 shrink-0 text-accent" />
                        )}
                        <div className="truncate">
                          <p className="font-medium truncate">
                            {item.file.name}
                          </p>
                          <p className="text-muted-foreground">
                            {Math.max(1, Math.round(item.file.size / 1024))} KB
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFile(idx)}
                        className="rounded p-1 text-destructive hover:bg-destructive/10 cursor-pointer"
                        aria-label={`Hapus ${item.file.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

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
                  onClick={() => setValue("isAnonymous", !watchedIsAnonymous)}
                  className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    watchedIsAnonymous
                      ? "border-primary bg-primary text-primary-foreground"
                      : "bg-card text-foreground"
                  }`}
                >
                  <EyeOff className="h-3.5 w-3.5" />
                  {watchedIsAnonymous
                    ? "Mode Anonim: AKTIF"
                    : "Lapor Sebagai Anonim"}
                </button>
              </div>
            </CardHeader>
            {!watchedIsAnonymous && (
              <CardContent className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="report-name"
                    className="mb-1.5 block text-sm font-medium"
                  >
                    Nama Pelapor
                  </label>
                  <Input
                    id="report-name"
                    placeholder="Opsional"
                    {...register("reporterName")}
                  />
                </div>
                <div>
                  <label
                    htmlFor="report-contact"
                    className="mb-1.5 block text-sm font-medium"
                  >
                    Kontak (HP / Email)
                  </label>
                  <Input
                    id="report-contact"
                    placeholder="Opsional (tidak dipublikasikan)"
                    {...register("reporterContact")}
                  />
                </div>
              </CardContent>
            )}
          </Card>

          <div className="flex items-center justify-end">
            <Button type="submit" size="lg">
              Kirim Laporan
            </Button>
          </div>
        </form>

        <aside className="lg:col-span-4 space-y-4">
          <Card className="border-accent/30">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Sparkles className="h-4 w-4 text-accent-strong" />
                Pratinjau Smart Triage
              </CardTitle>
              <CardDescription>
                Klasifikasi otomatis dari aturan database saat Anda mengetik.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              {!activeTriagePreview ? (
                <p className="text-xs text-muted-foreground">
                  {supabaseConfigured
                    ? "Mulai ketik judul atau deskripsi laporan untuk melihat pratinjau kategori, instansi tujuan, dan estimasi SLA."
                    : "Pratinjau otomatis aktif setelah kredensial Supabase dikonfigurasi di .env.local."}
                </p>
              ) : (
                <>
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Kategori</span>
                    <span className="font-semibold text-right">
                      {activeTriagePreview.category}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">
                      Instansi Tujuan
                    </span>
                    <span className="font-semibold text-right">
                      {activeTriagePreview.agencyName}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Prioritas</span>
                    <Badge variant="warning">
                      {PRIORITY_LABELS[activeTriagePreview.priority]}
                    </Badge>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Estimasi SLA</span>
                    <span className="font-mono font-semibold">
                      {formatSlaMinutesLabel(activeTriagePreview.slaMinutes)}
                    </span>
                  </div>
                  {activeTriagePreview.matchedKeywords.length > 0 && (
                    <div>
                      <span className="text-xs text-muted-foreground">
                        Keyword terdeteksi:
                      </span>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {activeTriagePreview.matchedKeywords.map((kw) => (
                          <Badge
                            key={kw}
                            variant="accent"
                            className="text-[10px]"
                          >
                            {kw}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                  <p className="rounded bg-muted p-2.5 text-xs text-muted-foreground">
                    {activeTriagePreview.reason}
                  </p>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Panduan Laporan & Privasi
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs text-muted-foreground">
              <p className="flex items-start gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-sla-safe mt-0.5" />
                Sebutkan kondisi spesifik dan patokan lokasi yang jelas.
              </p>
              <p className="flex items-start gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-sla-safe mt-0.5" />
                Nama dan kontak pelapor disimpan terpisah dan tidak pernah
                ditampilkan di halaman tracking publik.
              </p>
            </CardContent>
          </Card>
        </aside>
      </div>

      <Dialog
        open={Boolean(pendingValues)}
        onOpenChange={(open) => !open && !submitting && setPendingValues(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Konfirmasi Pengiriman Laporan</DialogTitle>
            <DialogDescription>
              Pastikan detail laporan sudah benar. Sistem akan membuat kode
              tracking unik dan mencatat event awal ke audit trail.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 rounded-md border bg-muted/40 p-3 text-xs">
            <p>
              <strong>Judul:</strong> {watchedTitle}
            </p>
            <p>
              <strong>Lokasi:</strong> {watchedLocation}, Kel.{" "}
              {watchedKelurahan}
            </p>
            <p>
              <strong>Lampiran:</strong> {evidenceItems.length} file
            </p>
            <p>
              <strong>Mode Privasi:</strong>{" "}
              {watchedIsAnonymous
                ? "Anonim"
                : watchedReporterName || "Tanpa Nama"}
            </p>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setPendingValues(null)}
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
