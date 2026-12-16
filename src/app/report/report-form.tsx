"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { addMyReport } from "@/lib/my-reports";
import { fetchWithTimeout } from "@/lib/client/fetch-with-timeout";
import { formatSlaMinutesLabel } from "@/lib/sla";
import { PriorityBadge } from "@/components/shared/status-badges";
import {
  MAX_EVIDENCE_FILES,
  MAX_EVIDENCE_TOTAL_BYTES,
  REPORT_CATEGORIES,
  reportFormSchema,
  validateEvidenceFile,
  type ReportFormValues,
} from "@/lib/validations/report";
import type { TicketPriority, TicketStatus } from "@/types/database";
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
import { RecaptchaWidget } from "@/components/shared/recaptcha-widget";

interface PreviewItem {
  id: string;
  file: File;
  objectUrl: string | null;
}

export interface PublicTriagePreview {
  category: string;
  agencyName: string;
  priority: TicketPriority;
  urgencyScore: number;
  slaMinutes: number;
  matchedKeywords: string[];
  reason: string;
}

export interface PublicSimilarTicket {
  trackingCode: string;
  title: string;
  category: string;
  locationText: string;
  status: TicketStatus;
  priority: TicketPriority;
  supportCount: number;
  createdAt: string;
}

export interface SubmittedReportSummary {
  trackingCode: string;
  category: string;
  priority: TicketPriority;
  agencyName: string;
  slaDurationMinutes: number;
  slaDeadline: string;
  matchedKeywords: string[];
  triageReason: string | null;
}

export function ReportForm({
  supabaseConfigured,
  recaptchaSiteKey = "",
}: {
  supabaseConfigured: boolean;
  recaptchaSiteKey?: string;
}) {
  const router = useRouter();
  const {
    register,
    control,
    handleSubmit,
    setValue,
    clearErrors,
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
  const evidenceRef = useRef<PreviewItem[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaResetKey, setCaptchaResetKey] = useState(0);
  const [triagePreview, setTriagePreview] =
    useState<PublicTriagePreview | null>(null);
  const [triageLoading, setTriageLoading] = useState(false);
  const [triageError, setTriageError] = useState<string | null>(null);
  const [similarTickets, setSimilarTickets] = useState<PublicSimilarTicket[]>(
    [],
  );
  const [supportedCodes, setSupportedCodes] = useState<string[]>([]);
  const [supportingCode, setSupportingCode] = useState<string | null>(null);
  const [supportError, setSupportError] = useState<string | null>(null);

  const [pendingValues, setPendingValues] = useState<ReportFormValues | null>(
    null,
  );
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const idempotencyKeyRef = useRef<{ fingerprint: string; key: string } | null>(
    null,
  );
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    evidenceRef.current = evidenceItems;
  }, [evidenceItems]);

  // Revoke all created blob URLs on unmount
  useEffect(() => {
    return () => {
      evidenceRef.current.forEach((item) => {
        if (item.objectUrl) URL.revokeObjectURL(item.objectUrl);
      });
    };
  }, []);

  const hasPreviewQuery = Boolean(
    watchedTitle.trim() || watchedDescription.trim(),
  );

  useEffect(() => {
    if (!supabaseConfigured || !hasPreviewQuery) {
      return;
    }

    let cancelled = false;
    const controller = new AbortController();
    const composedPreviewLocation = [watchedLocation, watchedKelurahan]
      .map((s) => s.trim())
      .filter(Boolean)
      .join(" ");

    const timer = setTimeout(async () => {
      if (cancelled) return;
      setTriageLoading(true);
      setTriageError(null);
      try {
        const res = await fetchWithTimeout("/api/reports/triage-preview", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: watchedTitle,
            description: watchedDescription,
            category: watchedCategory,
            location: composedPreviewLocation,
          }),
          signal: controller.signal,
        });
        if (cancelled || controller.signal.aborted) return;
        if (!res.ok) {
          setTriageError("Pratinjau klasifikasi sementara tidak tersedia.");
          setSimilarTickets([]);
          return;
        }
        const json = (await res.json()) as {
          triage: PublicTriagePreview | null;
          similar: PublicSimilarTicket[];
        };
        if (cancelled || controller.signal.aborted) return;
        setTriagePreview(json.triage ?? null);
        setSimilarTickets(json.similar ?? []);
      } catch {
        if (!cancelled && !controller.signal.aborted) {
          setTriageError("Gagal memuat pratinjau klasifikasi.");
          setSimilarTickets([]);
        }
      } finally {
        if (!cancelled) {
          setTriageLoading(false);
        }
      }
    }, 400);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      controller.abort();
    };
  }, [
    supabaseConfigured,
    hasPreviewQuery,
    watchedTitle,
    watchedDescription,
    watchedCategory,
    watchedLocation,
    watchedKelurahan,
  ]);

  const activeTriagePreview =
    supabaseConfigured && hasPreviewQuery ? triagePreview : null;
  const activeTriageLoading =
    supabaseConfigured && hasPreviewQuery && triageLoading;
  const activeTriageError =
    supabaseConfigured && hasPreviewQuery ? triageError : null;
  const activeSimilarTickets =
    supabaseConfigured && hasPreviewQuery ? similarTickets : [];

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFileError(null);
    const picked = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (picked.length === 0) return;

    const remainingSlots = MAX_EVIDENCE_FILES - evidenceItems.length;
    if (remainingSlots <= 0 || picked.length > remainingSlots) {
      setFileError(
        `Maksimal ${MAX_EVIDENCE_FILES} file bukti (sisa slot: ${Math.max(0, remainingSlots)}).`,
      );
      return;
    }

    let runningTotalBytes = evidenceItems.reduce(
      (sum, item) => sum + item.file.size,
      0,
    );

    // Validate all files and combined size BEFORE allocating any object URLs
    for (const file of picked) {
      const err = validateEvidenceFile({
        name: file.name,
        type: file.type,
        size: file.size,
      });
      if (err) {
        setFileError(err);
        return;
      }
      runningTotalBytes += file.size;
      if (runningTotalBytes > MAX_EVIDENCE_TOTAL_BYTES) {
        setFileError("Total ukuran seluruh lampiran maksimal 4 MB.");
        return;
      }
    }

    const added: PreviewItem[] = picked.map((file) => ({
      id:
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `${file.name}-${Date.now()}-${Math.random()}`,
      file,
      objectUrl: file.type.startsWith("image/")
        ? URL.createObjectURL(file)
        : null,
    }));

    setEvidenceItems((prev) => [...prev, ...added]);
  };

  const removeFile = (id: string) => {
    const target = evidenceItems.find((item) => item.id === id);
    if (target?.objectUrl) {
      URL.revokeObjectURL(target.objectUrl);
    }
    setEvidenceItems((prev) => prev.filter((item) => item.id !== id));
    setFileError(null);
  };

  const handleToggleAnonymous = () => {
    const next = !watchedIsAnonymous;
    setValue("isAnonymous", next, { shouldValidate: false });
    if (next) {
      setValue("reporterName", "", { shouldValidate: false });
      setValue("reporterContact", "", { shouldValidate: false });
      clearErrors(["reporterName", "reporterContact"]);
    }
  };

  const handleSupportSimilar = async (trackingCode: string) => {
    if (supportedCodes.includes(trackingCode) || supportingCode) return;
    setSupportingCode(trackingCode);
    setSupportError(null);
    try {
      const res = await fetchWithTimeout(
        `/api/reports/${encodeURIComponent(trackingCode)}/support`,
        { method: "POST" },
      );
      const json = (await res.json().catch(() => null)) as {
        supportCount?: number;
        alreadySupported?: boolean;
        error?: string;
      } | null;

      if (res.ok && typeof json?.supportCount === "number") {
        setSupportedCodes((prev) => [...prev, trackingCode]);
        setSimilarTickets((prev) =>
          prev.map((item) =>
            item.trackingCode === trackingCode
              ? { ...item, supportCount: json.supportCount! }
              : item,
          ),
        );
      } else if (res.status === 409 && json?.alreadySupported) {
        setSupportedCodes((prev) => [...prev, trackingCode]);
      } else {
        setSupportError(json?.error ?? "Gagal mencatat dukungan.");
      }
    } catch {
      setSupportError("Gagal terhubung ke server saat mencatat dukungan.");
    } finally {
      setSupportingCode(null);
    }
  };

  const onValidSubmit = (values: ReportFormValues) => {
    setSubmitError(null);
    setPendingValues(values);
  };

  const handleConfirmSubmit = async () => {
    if (!pendingValues || submittingRef.current) return;
    submittingRef.current = true;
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
      body.set(
        "reporterName",
        pendingValues.isAnonymous ? "" : pendingValues.reporterName,
      );
      body.set(
        "reporterContact",
        pendingValues.isAnonymous ? "" : pendingValues.reporterContact,
      );
      for (const item of evidenceItems) {
        body.append("files", item.file);
      }
      if (captchaToken) {
        body.set("captchaToken", captchaToken);
      }

      const fingerprint = JSON.stringify({
        values: pendingValues,
        files: evidenceItems.map(
          (item) =>
            `${item.file.name}:${item.file.size}:${item.file.lastModified}`,
        ),
      });
      const idempotencyKey =
        idempotencyKeyRef.current?.fingerprint === fingerprint
          ? idempotencyKeyRef.current.key
          : typeof crypto !== "undefined" && "randomUUID" in crypto
            ? crypto.randomUUID()
            : `rpt-${Date.now()}-${Math.random().toString(36).slice(2, 14)}`;
      idempotencyKeyRef.current = { fingerprint, key: idempotencyKey };

      const res = await fetchWithTimeout("/api/reports", {
        method: "POST",
        headers: { "Idempotency-Key": idempotencyKey },
        body,
        timeoutMs: 30_000,
      });
      const json = (await res.json().catch(() => null)) as
        | (Partial<SubmittedReportSummary> & {
            error?: string;
            fieldErrors?: Record<string, string>;
          })
        | null;

      if (!res.ok || !json?.trackingCode) {
        if (res.status >= 400 && res.status < 500 && res.status !== 429) {
          idempotencyKeyRef.current = null;
        }
        if (json?.fieldErrors) {
          for (const [k, msg] of Object.entries(json.fieldErrors)) {
            if (
              k === "title" ||
              k === "description" ||
              k === "category" ||
              k === "location" ||
              k === "kelurahan" ||
              k === "rtRw" ||
              k === "reporterName" ||
              k === "reporterContact"
            ) {
              setFieldError(k, { message: msg });
            }
          }
        }
        setSubmitError(
          res.status === 413
            ? "Ukuran total lampiran terlalu besar untuk dikirim."
            : (json?.error ??
                "Gagal mengirim laporan. Periksa kembali isian Anda."),
        );
        setPendingValues(null);
        setSubmitting(false);
        submittingRef.current = false;
        if (recaptchaSiteKey) {
          setCaptchaToken("");
          setCaptchaResetKey((k) => k + 1);
        }
        return;
      }

      idempotencyKeyRef.current = null;

      if (!pendingValues.isAnonymous) {
        addMyReport(json.trackingCode);
        try {
          window.sessionStorage.setItem(
            `civitas-report-summary:${json.trackingCode}`,
            JSON.stringify(json),
          );
        } catch {
          // ignore storage restrictions
        }
      }

      router.push(
        `/report/success?code=${encodeURIComponent(json.trackingCode)}`,
      );
    } catch {
      setSubmitting(false);
      submittingRef.current = false;
      setPendingValues(null);
      setSubmitError("Terjadi gangguan koneksi saat mengirim laporan.");
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-6">
        <Badge variant="outline">Pelaporan Publik</Badge>
        <h1 className="mt-2 text-2xl font-bold text-primary sm:text-3xl">
          Buat Laporan Permasalahan Publik
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Kirim aduan tanpa perlu login. Sistem akan menjalankan Smart Triage
          untuk menentukan kategori, instansi tujuan, dan target SLA.
        </p>
      </div>

      {!supabaseConfigured && (
        <div className="mb-6 flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 p-3.5 text-xs text-sla-warning">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Database layanan pelaporan belum dikonfigurasi. Validasi form dan
            upload preview berjalan, tetapi pengiriman laporan membutuhkan
            konfigurasi backend aktif.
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
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label
                    htmlFor="report-title"
                    className="block text-sm font-medium"
                  >
                    Judul Laporan <span className="text-destructive">*</span>
                  </label>
                  <span className="text-[11px] text-muted-foreground tabular-nums">
                    {watchedTitle.length}/160
                  </span>
                </div>
                <Input
                  id="report-title"
                  maxLength={160}
                  aria-required="true"
                  aria-invalid={Boolean(errors.title)}
                  aria-describedby={
                    errors.title ? "report-title-error" : undefined
                  }
                  placeholder="Contoh: Kabel putus menjuntai di Jl. Pemuda"
                  {...register("title")}
                />
                {errors.title && (
                  <p
                    id="report-title-error"
                    className="mt-1 text-xs text-destructive"
                  >
                    {errors.title.message}
                  </p>
                )}
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label
                    htmlFor="report-description"
                    className="block text-sm font-medium"
                  >
                    Deskripsi Laporan <span className="text-destructive">*</span>
                  </label>
                  <span className="text-[11px] text-muted-foreground tabular-nums">
                    {watchedDescription.length}/3000
                  </span>
                </div>
                <textarea
                  id="report-description"
                  rows={4}
                  maxLength={3000}
                  aria-required="true"
                  aria-invalid={Boolean(errors.description)}
                  aria-describedby={
                    errors.description ? "report-description-error" : undefined
                  }
                  placeholder="Jelaskan kondisi di lapangan, dampak bagi warga, dan patokan lokasi..."
                  className="w-full rounded-md border border-input bg-card px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  {...register("description")}
                />
                {errors.description && (
                  <p
                    id="report-description-error"
                    className="mt-1 text-xs text-destructive"
                  >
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
                    aria-required="true"
                    aria-invalid={Boolean(errors.category)}
                    aria-describedby={
                      errors.category ? "report-category-error" : undefined
                    }
                    className="h-10 w-full rounded-md border border-input bg-card px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    {...register("category")}
                  >
                    {REPORT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  {errors.category && (
                    <p
                      id="report-category-error"
                      className="mt-1 text-xs text-destructive"
                    >
                      {errors.category.message}
                    </p>
                  )}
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
                    maxLength={200}
                    aria-required="true"
                    aria-invalid={Boolean(errors.location)}
                    aria-describedby={
                      errors.location ? "report-location-error" : undefined
                    }
                    placeholder="Contoh: Jl. Pandanaran No. 18"
                    {...register("location")}
                  />
                  {errors.location && (
                    <p
                      id="report-location-error"
                      className="mt-1 text-xs text-destructive"
                    >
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
                    maxLength={100}
                    aria-required="true"
                    aria-invalid={Boolean(errors.kelurahan)}
                    aria-describedby={
                      errors.kelurahan ? "report-kelurahan-error" : undefined
                    }
                    placeholder="Contoh: Mugassari"
                    {...register("kelurahan")}
                  />
                  {errors.kelurahan && (
                    <p
                      id="report-kelurahan-error"
                      className="mt-1 text-xs text-destructive"
                    >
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
                    maxLength={20}
                    aria-invalid={Boolean(errors.rtRw)}
                    aria-describedby={
                      errors.rtRw ? "report-rtrw-error" : undefined
                    }
                    placeholder="Contoh: 03/01"
                    {...register("rtRw")}
                  />
                  {errors.rtRw && (
                    <p
                      id="report-rtrw-error"
                      className="mt-1 text-xs text-destructive"
                    >
                      {errors.rtRw.message}
                    </p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {activeSimilarTickets.length > 0 && (
            <Card className="border-amber-300 bg-amber-50/70">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-sm text-sla-warning">
                  <Info className="h-4 w-4" />
                  Laporan Serupa Terdeteksi
                </CardTitle>
                <CardDescription>
                  Jika masalah sama dengan laporan aktif di bawah, Anda dapat
                  mendukung tiket yang sudah ada tanpa membuat duplikat.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {supportError && (
                  <p role="alert" className="text-xs text-destructive">
                    {supportError}
                  </p>
                )}
                {activeSimilarTickets.map((st) => {
                  const supported = supportedCodes.includes(st.trackingCode);
                  return (
                    <div
                      key={st.trackingCode}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-card p-3 text-xs"
                    >
                      <div>
                        <Link
                          href={`/track/${encodeURIComponent(st.trackingCode)}`}
                          target="_blank"
                          rel="noopener noreferrer"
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
                        disabled={supported || supportingCode !== null}
                        onClick={() => handleSupportSimilar(st.trackingCode)}
                      >
                        {supportingCode === st.trackingCode ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <ThumbsUp className="h-3.5 w-3.5" />
                        )}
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
                Maksimal 3 file (JPG, PNG, WebP, atau PDF, total maks 4 MB).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-dashed border-primary/40 bg-muted/40 px-4 py-2.5 text-sm font-medium text-primary hover:bg-muted focus-within:outline-none focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2">
                <Upload className="h-4 w-4" />
                Pilih File Bukti ({evidenceItems.length}/{MAX_EVIDENCE_FILES})
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  multiple
                  onChange={handleFilePick}
                  className="sr-only"
                />
              </label>

              {fileError && (
                <p role="alert" className="text-xs text-destructive">
                  {fileError}
                </p>
              )}

              {evidenceItems.length > 0 && (
                <div className="grid gap-3 sm:grid-cols-2">
                  {evidenceItems.map((item) => (
                    <div
                      key={item.id}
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
                        onClick={() => removeFile(item.id)}
                        className="rounded p-1 text-destructive hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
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
                  aria-pressed={watchedIsAnonymous}
                  onClick={handleToggleAnonymous}
                  className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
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
                    maxLength={120}
                    aria-invalid={Boolean(errors.reporterName)}
                    aria-describedby={
                      errors.reporterName ? "report-name-error" : undefined
                    }
                    placeholder="Opsional"
                    {...register("reporterName")}
                  />
                  {errors.reporterName && (
                    <p
                      id="report-name-error"
                      className="mt-1 text-xs text-destructive"
                    >
                      {errors.reporterName.message}
                    </p>
                  )}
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
                    maxLength={120}
                    aria-invalid={Boolean(errors.reporterContact)}
                    aria-describedby={
                      errors.reporterContact
                        ? "report-contact-error"
                        : undefined
                    }
                    placeholder="Opsional (tidak dipublikasikan)"
                    {...register("reporterContact")}
                  />
                  {errors.reporterContact && (
                    <p
                      id="report-contact-error"
                      className="mt-1 text-xs text-destructive"
                    >
                      {errors.reporterContact.message}
                    </p>
                  )}
                </div>
              </CardContent>
            )}
          </Card>

          <div className="flex items-center justify-end">
            <Button
              type="submit"
              size="lg"
              disabled={submitting || Boolean(pendingValues)}
            >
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
            <CardContent className="space-y-3 text-sm" aria-live="polite">
              {activeTriageLoading ? (
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Menganalisis klasifikasi laporan...</span>
                </div>
              ) : activeTriageError ? (
                <p className="text-xs text-destructive">{activeTriageError}</p>
              ) : !activeTriagePreview ? (
                <p className="text-xs text-muted-foreground">
                  {supabaseConfigured
                    ? "Mulai ketik judul atau deskripsi laporan untuk melihat pratinjau kategori, instansi tujuan, dan estimasi SLA."
                    : "Pratinjau otomatis aktif setelah konfigurasi backend tersedia."}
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
                    <PriorityBadge priority={activeTriagePreview.priority} />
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
        onOpenChange={(open) => {
          if (!open && !submitting) {
            setPendingValues(null);
            if (recaptchaSiteKey) {
              setCaptchaToken("");
              setCaptchaResetKey((k) => k + 1);
            }
          }
        }}
      >
        <DialogContent hideCloseButton={submitting}>
          <DialogHeader>
            <DialogTitle>Konfirmasi Pengiriman Laporan</DialogTitle>
            <DialogDescription>
              Pastikan detail laporan sudah benar. Sistem akan membuat kode
              tracking unik dan mencatat event awal ke audit trail.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 rounded-md border bg-muted/40 p-3 text-xs">
            <p>
              <strong>Judul:</strong> {pendingValues?.title ?? watchedTitle}
            </p>
            <p>
              <strong>Lokasi:</strong>{" "}
              {pendingValues?.location ?? watchedLocation}, Kel.{" "}
              {pendingValues?.kelurahan ?? watchedKelurahan}
            </p>
            <p>
              <strong>Lampiran:</strong> {evidenceItems.length} file
            </p>
            <p>
              <strong>Mode Privasi:</strong>{" "}
              {(pendingValues?.isAnonymous ?? watchedIsAnonymous)
                ? "Anonim"
                : (pendingValues?.reporterName ?? watchedReporterName) ||
                  "Tanpa Nama"}
            </p>
          </div>
          {recaptchaSiteKey && (
            <div className="pt-1">
              <RecaptchaWidget
                siteKey={recaptchaSiteKey}
                onVerify={(token) => setCaptchaToken(token)}
                onExpire={() => setCaptchaToken("")}
                resetKey={captchaResetKey}
              />
            </div>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setPendingValues(null);
                if (recaptchaSiteKey) {
                  setCaptchaToken("");
                  setCaptchaResetKey((k) => k + 1);
                }
              }}
              disabled={submitting}
            >
              Periksa Lagi
            </Button>
            <Button
              type="button"
              onClick={handleConfirmSubmit}
              disabled={
                submitting || (Boolean(recaptchaSiteKey) && !captchaToken)
              }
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
