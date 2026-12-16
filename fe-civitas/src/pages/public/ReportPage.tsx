import React, { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  EyeOff,
  FileImage,
  Info,
  Loader2,
  Lock,
  Sparkles,
  ThumbsUp,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useCivitas } from "../../context/CivitasContext";
import { API_BASE_URL } from "../../services/apiClient";
import { RecaptchaWidget } from "../../components/RecaptchaWidget";
import {
  CATEGORIES,
  findSimilarTickets,
  formatSlaMinutesLabel,
  PRIORITY_LABELS,
  runSmartTriage,
} from "../../lib/sla";
import {
  ProcessedUploadFile,
  processUploadFiles,
} from "../../services/fileService";

export function ReportPage({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  const {
    agencies,
    triageRules,
    tickets,
    submitReport,
    supportTicket,
    supportedTicketIds,
  } = useCivitas();

  const [title, setTitle] = useState("");
  const [recaptchaSiteKey, setRecaptchaSiteKey] = useState<string>(
    () => (import.meta.env.VITE_RECAPTCHA_SITE_KEY as string | undefined)?.trim() || "",
  );
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaResetKey, setCaptchaResetKey] = useState(0);

  useEffect(() => {
    let active = true;
    const endpoint = `${API_BASE_URL || "/api/fe"}/auth/captcha-config`;
    fetch(endpoint)
      .then((res) => (res.ok ? res.json() : null))
      .then((cfg: { enabled?: boolean; siteKey?: string } | null) => {
        if (active && cfg?.enabled && cfg.siteKey) {
          setRecaptchaSiteKey(cfg.siteKey);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [location, setLocation] = useState("");
  const [kelurahan, setKelurahan] = useState("");
  const [rtRw, setRtRw] = useState("");
  const [reporterName, setReporterName] = useState("");
  const [reporterContact, setReporterContact] = useState("");
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [files, setFiles] = useState<ProcessedUploadFile[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [uploadingFiles, setUploadingFiles] = useState(false);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const triagePreview = useMemo(() => {
    if (!title.trim() && !description.trim()) return null;
    const activeAgencyIds = new Set(
      agencies.filter((a) => a.isActive).map((a) => a.id),
    );
    const activeRules = triageRules.filter(
      (r) => r.isActive && activeAgencyIds.has(r.agencyId),
    );
    return runSmartTriage(title, description, category, activeRules);
  }, [title, description, category, triageRules, agencies]);

  const similarTickets = useMemo(() => {
    if (title.trim().length < 5) return [];
    return findSimilarTickets(title, description, category, tickets);
  }, [title, description, category, tickets]);

  const previewAgency = agencies.find((a) => a.id === triagePreview?.agencyId);

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files;
    if (!picked || picked.length === 0) return;

    setFileError(null);
    setUploadingFiles(true);
    const result = await processUploadFiles(picked, files.length, 3);
    setUploadingFiles(false);

    if (result.accepted.length > 0) {
      setFiles((prev) => [...prev, ...result.accepted].slice(0, 3));
    }
    if (result.errors.length > 0) {
      setFileError(result.errors.join(" "));
    }
    e.target.value = "";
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
    if (recaptchaSiteKey && !captchaToken) {
      setSubmitError("Harap selesaikan verifikasi reCAPTCHA terlebih dahulu.");
      return;
    }

    setSubmitting(true);
    setSubmitError(null);

    const res = submitReport({
      title: title.trim(),
      description: description.trim(),
      category,
      location: location.trim(),
      kelurahan: kelurahan.trim(),
      rtRw: rtRw.trim() || "-",
      reporterName: reporterName.trim(),
      reporterContact: reporterContact.trim(),
      isAnonymous,
      captchaToken: captchaToken || undefined,
      files,
    });

    setConfirmOpen(false);
    setSubmitting(false);

    if (!res.ok) {
      setSubmitError(res.error);
      if (recaptchaSiteKey) {
        setCaptchaToken("");
        setCaptchaResetKey((k) => k + 1);
      }
      return;
    }

    onNavigate("/report/success");
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8">
        <button
          type="button"
          onClick={() => onNavigate("/")}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#293A80] hover:underline cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Kembali ke Beranda
        </button>
        <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-[#010038]">
          Buat Laporan Permasalahan Publik
        </h1>
        <p className="mt-1.5 text-sm text-[#4C5775]">
          Tanpa login. Sistem menjalankan Smart Triage secara otomatis untuk
          menentukan instansi tujuan, prioritas, dan target SLA.
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
        <form onSubmit={handlePreSubmit} className="lg:col-span-8 space-y-6" noValidate>
          {submitError && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-xl border border-[#C0392B]/30 bg-[#FEF3F2] p-3.5 text-sm text-[#C0392B]"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              {submitError}
            </div>
          )}

          {/* 1. Detail Kejadian */}
          <section className="rounded-2xl border border-[#DCE3F1] bg-white p-6 sm:p-8 space-y-5">
            <div className="flex items-baseline justify-between border-b border-[#EDF1F8] pb-4">
              <h2 className="font-display text-lg font-bold text-[#010038]">
                1. Detail Kejadian
              </h2>
              <span className="text-xs text-[#4C5775]">
                <span className="text-[#C0392B]">*</span> wajib diisi
              </span>
            </div>

            <div className="space-y-4">
              <div>
                <label htmlFor="r-title" className="block text-sm font-semibold text-[#010038]">
                  Judul Laporan <span className="text-[#C0392B]">*</span>
                </label>
                <input
                  id="r-title"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (errors.title) setErrors((p) => ({ ...p, title: "" }));
                  }}
                  placeholder="Contoh: Kabel putus menjuntai di Jl. Pemuda"
                  className="mt-1.5 h-11 w-full rounded-lg border border-[#DCE3F1] bg-[#F6F8FC] px-3.5 text-sm text-[#010038] focus:border-[#14213D] focus:bg-white focus:outline-none"
                />
                {errors.title && (
                  <p className="mt-1 text-xs font-medium text-[#C0392B]">{errors.title}</p>
                )}
              </div>

              <div>
                <label htmlFor="r-desc" className="block text-sm font-semibold text-[#010038]">
                  Deskripsi Laporan <span className="text-[#C0392B]">*</span>
                </label>
                <textarea
                  id="r-desc"
                  rows={4}
                  value={description}
                  onChange={(e) => {
                    setDescription(e.target.value);
                    if (errors.description) setErrors((p) => ({ ...p, description: "" }));
                  }}
                  placeholder="Jelaskan kondisi di lapangan, dampak bagi warga, dan patokan lokasi..."
                  className="mt-1.5 w-full rounded-lg border border-[#DCE3F1] bg-[#F6F8FC] p-3.5 text-sm text-[#010038] focus:border-[#14213D] focus:bg-white focus:outline-none"
                />
                {errors.description && (
                  <p className="mt-1 text-xs font-medium text-[#C0392B]">{errors.description}</p>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="r-cat" className="block text-sm font-semibold text-[#010038]">
                    Kategori <span className="text-[#C0392B]">*</span>
                  </label>
                  <select
                    id="r-cat"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="mt-1.5 h-11 w-full rounded-lg border border-[#DCE3F1] bg-[#F6F8FC] px-3 text-sm text-[#010038] focus:border-[#14213D] focus:bg-white focus:outline-none"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="r-loc" className="block text-sm font-semibold text-[#010038]">
                    Lokasi / Nama Jalan <span className="text-[#C0392B]">*</span>
                  </label>
                  <input
                    id="r-loc"
                    value={location}
                    onChange={(e) => {
                      setLocation(e.target.value);
                      if (errors.location) setErrors((p) => ({ ...p, location: "" }));
                    }}
                    placeholder="Contoh: Jl. Pandanaran No. 18"
                    className="mt-1.5 h-11 w-full rounded-lg border border-[#DCE3F1] bg-[#F6F8FC] px-3.5 text-sm text-[#010038] focus:border-[#14213D] focus:bg-white focus:outline-none"
                  />
                  {errors.location && (
                    <p className="mt-1 text-xs font-medium text-[#C0392B]">{errors.location}</p>
                  )}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="r-kel" className="block text-sm font-semibold text-[#010038]">
                    Kelurahan <span className="text-[#C0392B]">*</span>
                  </label>
                  <input
                    id="r-kel"
                    value={kelurahan}
                    onChange={(e) => {
                      setKelurahan(e.target.value);
                      if (errors.kelurahan) setErrors((p) => ({ ...p, kelurahan: "" }));
                    }}
                    placeholder="Contoh: Mugassari"
                    className="mt-1.5 h-11 w-full rounded-lg border border-[#DCE3F1] bg-[#F6F8FC] px-3.5 text-sm text-[#010038] focus:border-[#14213D] focus:bg-white focus:outline-none"
                  />
                  {errors.kelurahan && (
                    <p className="mt-1 text-xs font-medium text-[#C0392B]">{errors.kelurahan}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="r-rtrw" className="block text-sm font-semibold text-[#010038]">
                    RT / RW <span className="font-normal text-[#7A86A3]">(Opsional)</span>
                  </label>
                  <input
                    id="r-rtrw"
                    value={rtRw}
                    onChange={(e) => setRtRw(e.target.value)}
                    placeholder="Contoh: 03/01"
                    className="mt-1.5 h-11 w-full rounded-lg border border-[#DCE3F1] bg-[#F6F8FC] px-3.5 text-sm text-[#010038] focus:border-[#14213D] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Duplicate Detection */}
          {similarTickets.length > 0 && (
            <section className="rounded-2xl border border-[#FCA311]/55 bg-[#FFF9F0] p-6 space-y-4">
              <div className="flex items-start gap-2.5">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#14213D]" aria-hidden="true" />
                <div>
                  <h2 className="font-display text-sm font-bold text-[#010038]">
                    Laporan Serupa Terdeteksi
                  </h2>
                  <p className="mt-0.5 text-xs text-[#4C5775]">
                    Dukung laporan yang sudah aktif agar tidak terjadi duplikasi
                    (+1 dukungan, +2 skor urgensi).
                  </p>
                </div>
              </div>
              <div className="space-y-2.5">
                {similarTickets.map((st) => {
                  const supported = supportedTicketIds.includes(st.id);
                  return (
                    <div
                      key={st.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DCE3F1] bg-white px-4 py-3 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 text-[#4C5775]">
                          <button
                            type="button"
                            onClick={() => onNavigate(`/track/${st.trackingCode}`)}
                            className="font-mono font-semibold text-[#14213D] hover:underline cursor-pointer"
                          >
                            {st.trackingCode}
                          </button>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{st.location}</span>
                        </div>
                        <p className="mt-0.5 truncate font-semibold text-[#010038]">
                          {st.title}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => supportTicket(st.id)}
                        className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                          supported
                            ? "border-[#14213D] bg-[#14213D] text-white"
                            : "border-[#DCE3F1] bg-[#F6F8FC] text-[#010038] hover:border-[#14213D]"
                        }`}
                      >
                        <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />
                        {supported ? "Didukung" : "Dukung"} ({st.supportCount})
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* 2. Foto Bukti */}
          <section className="rounded-2xl border border-[#DCE3F1] bg-white p-6 sm:p-8 space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#EDF1F8] pb-4">
              <h2 className="font-display text-lg font-bold text-[#010038]">
                2. Foto / Bukti Pendukung{" "}
                <span className="text-sm font-normal text-[#7A86A3]">(Opsional)</span>
              </h2>
              <span className="text-xs text-[#4C5775] tabular-nums">
                {files.length}/3 file · JPG/PNG/WEBP/PDF (maks. 5 MB)
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label
                className={`inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-dashed border-[#14213D]/40 bg-[#F6F8FC] px-4 py-2 text-xs font-semibold text-[#14213D] transition-colors ${
                  files.length >= 3 || uploadingFiles
                    ? "cursor-not-allowed opacity-50"
                    : "cursor-pointer hover:border-[#14213D] hover:bg-[#EDF3FC]"
                }`}
              >
                {uploadingFiles ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Upload className="h-4 w-4" aria-hidden="true" />
                )}
                {uploadingFiles ? "Memproses berkas..." : "Unggah Foto / Dokumen Bukti"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,.pdf"
                  multiple
                  disabled={files.length >= 3 || uploadingFiles}
                  onChange={handleFilePick}
                  className="sr-only"
                />
              </label>
            </div>

            {fileError && (
              <p className="flex items-center gap-1.5 text-xs font-medium text-[#C0392B]">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                {fileError}
              </p>
            )}

            {files.length > 0 && (
              <div className="grid gap-3 pt-1 sm:grid-cols-2">
                {files.map((f, idx) => (
                  <div
                    key={`${f.name}-${idx}`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#DCE3F1] bg-[#F6F8FC] px-3 py-2.5 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      {f.previewUrl ? (
                        <img
                          src={f.previewUrl}
                          alt={f.name}
                          className="h-10 w-12 shrink-0 rounded-md object-cover border border-[#DCE3F1]"
                        />
                      ) : (
                        <FileImage className="h-5 w-5 shrink-0 text-[#14213D]" aria-hidden="true" />
                      )}
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-[#010038]">{f.name}</p>
                        <p className="text-[#4C5775] tabular-nums">{f.sizeKb} KB</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label={`Hapus ${f.name}`}
                      className="rounded-md p-1.5 text-[#C0392B] hover:bg-[#FEF3F2] cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 3. Identitas Pelapor */}
          <section className="rounded-2xl border border-[#DCE3F1] bg-white p-6 sm:p-8 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EDF1F8] pb-4">
              <div>
                <h2 className="font-display text-lg font-bold text-[#010038]">
                  3. Identitas Pelapor{" "}
                  <span className="text-sm font-normal text-[#7A86A3]">(Opsional)</span>
                </h2>
                <p className="mt-0.5 text-xs text-[#4C5775]">
                  Aktifkan mode anonim bila tidak ingin menyertakan nama &amp; kontak.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsAnonymous((v) => !v)}
                aria-pressed={isAnonymous}
                className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  isAnonymous
                    ? "border-[#14213D] bg-[#14213D] text-white"
                    : "border-[#DCE3F1] bg-[#F6F8FC] text-[#010038] hover:border-[#14213D]"
                }`}
              >
                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                {isAnonymous ? "Mode Anonim: AKTIF" : "Lapor Sebagai Anonim"}
              </button>
            </div>

            {!isAnonymous ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="r-name" className="block text-sm font-semibold text-[#010038]">
                    Nama Pelapor
                  </label>
                  <input
                    id="r-name"
                    value={reporterName}
                    onChange={(e) => setReporterName(e.target.value)}
                    placeholder="Opsional"
                    className="mt-1.5 h-11 w-full rounded-lg border border-[#DCE3F1] bg-[#F6F8FC] px-3.5 text-sm text-[#010038] focus:border-[#14213D] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="r-contact" className="block text-sm font-semibold text-[#010038]">
                    Kontak (HP / Email)
                  </label>
                  <input
                    id="r-contact"
                    value={reporterContact}
                    onChange={(e) => setReporterContact(e.target.value)}
                    placeholder="Opsional (tidak dipublikasikan)"
                    className="mt-1.5 h-11 w-full rounded-lg border border-[#DCE3F1] bg-[#F6F8FC] px-3.5 text-sm text-[#010038] focus:border-[#14213D] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
            ) : (
              <p className="flex items-center gap-2 text-xs text-[#4C5775]">
                <Lock className="h-3.5 w-3.5 text-[#14213D]" aria-hidden="true" />
                Identitas pelapor tidak disimpan dan tidak tampil pada sistem.
              </p>
            )}
          </section>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
            <p className="inline-flex items-center gap-1.5 text-xs text-[#4C5775]">
              <Lock className="h-3.5 w-3.5 text-[#14213D]" aria-hidden="true" />
              Kontak pribadi tidak pernah tampil di halaman publik.
            </p>
            <button
              type="submit"
              className="inline-flex min-h-[46px] items-center gap-2 rounded-lg bg-[#FCA311] px-7 py-3 text-sm font-bold text-[#14213D] hover:bg-[#FCA311]/90 whitespace-nowrap cursor-pointer"
            >
              Kirim Laporan
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </form>

        {/* Live Smart Triage Analysis */}
        <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-24">
          <div className="rounded-2xl border border-[#14213D]/20 bg-[#14213D] p-6 text-white space-y-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#FCA311]">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>Analisis Smart Triage</span>
            </div>

            {!triagePreview ? (
              <p className="text-sm leading-relaxed text-[#C6D4F0]">
                Mulai ketik judul atau deskripsi (mis.{" "}
                <span className="font-medium text-white">kabel putus</span>,{" "}
                <span className="font-medium text-white">jalan amblas</span>,{" "}
                <span className="font-medium text-white">pohon tumbang</span>)
                untuk melihat penetapan instansi dan target SLA otomatis.
              </p>
            ) : (
              <dl className="space-y-3.5 border-t border-white/15 pt-4 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-xs text-[#9FB3DC]">Kategori</dt>
                  <dd className="text-right font-semibold text-white">
                    {triagePreview.category}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-xs text-[#9FB3DC]">Instansi Tujuan</dt>
                  <dd className="text-right font-semibold text-white">
                    {previewAgency?.name ?? "-"}
                  </dd>
                </div>
                <div className="grid grid-cols-3 gap-2 border-t border-white/15 pt-3.5">
                  <div>
                    <dt className="text-[11px] text-[#9FB3DC]">Prioritas</dt>
                    <dd className="mt-0.5 font-display text-sm font-bold text-[#FCA311]">
                      {PRIORITY_LABELS[triagePreview.priority]}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[#9FB3DC]">Urgensi</dt>
                    <dd className="mt-0.5 font-mono text-sm font-semibold tabular-nums">
                      {triagePreview.urgencyScore}/100
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[#9FB3DC]">Target SLA</dt>
                    <dd className="mt-0.5 font-mono text-sm font-semibold tabular-nums">
                      {formatSlaMinutesLabel(triagePreview.slaMinutes)}
                    </dd>
                  </div>
                </div>
                {triagePreview.matchedKeywords.length > 0 && (
                  <div className="border-t border-white/15 pt-3">
                    <dt className="text-[11px] text-[#9FB3DC]">Keyword terdeteksi</dt>
                    <dd className="mt-1 font-mono text-xs text-[#D8E2F6]">
                      {triagePreview.matchedKeywords.join(" · ")}
                    </dd>
                  </div>
                )}
                <p className="border-t border-white/15 pt-3 text-xs leading-relaxed text-[#C6D4F0]">
                  {triagePreview.reason}
                </p>
              </dl>
            )}
          </div>

          <div className="rounded-2xl border border-[#DCE3F1] bg-white p-6 space-y-3">
            <h2 className="font-display text-sm font-bold text-[#010038]">
              Panduan Laporan yang Baik
            </h2>
            <ul className="space-y-2.5 text-xs text-[#4C5775]">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2E7D5B]" />
                <span>Sebutkan kondisi spesifik (mis. kabel putus, lubang jalan).</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2E7D5B]" />
                <span>Sertakan patokan lokasi yang jelas agar petugas cepat tiba.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2E7D5B]" />
                <span>Kontak pelapor tidak pernah ditampilkan ke publik.</span>
              </li>
            </ul>
          </div>
        </aside>
      </div>

      {/* Confirmation Modal */}
      {confirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#14213D]/55 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-lg rounded-2xl border border-[#DCE3F1] bg-white p-6 sm:p-7 shadow-xl space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="confirm-title" className="font-display text-lg font-bold text-[#010038]">
                  Konfirmasi Pengiriman Laporan
                </h2>
                <p className="mt-1 text-xs text-[#4C5775]">
                  Sistem akan membuat kode pelacakan unik dan menyegel blok awal SHA-256.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!submitting) {
                    setConfirmOpen(false);
                    if (recaptchaSiteKey) {
                      setCaptchaToken("");
                      setCaptchaResetKey((k) => k + 1);
                    }
                  }
                }}
                aria-label="Tutup dialog"
                className="rounded-lg p-1.5 text-[#7A86A3] hover:bg-[#F6F8FC] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <dl className="space-y-2.5 rounded-xl border border-[#DCE3F1] bg-[#F6F8FC] p-4 text-xs">
              <div className="flex justify-between gap-3">
                <dt className="text-[#4C5775]">Judul</dt>
                <dd className="text-right font-semibold text-[#010038]">{title}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[#4C5775]">Lokasi</dt>
                <dd className="text-right font-medium text-[#010038]">
                  {location}, Kel. {kelurahan}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[#4C5775]">Instansi Triage</dt>
                <dd className="text-right font-semibold text-[#14213D]">
                  {previewAgency?.name ?? "-"}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[#4C5775]">Mode Privasi</dt>
                <dd className="text-right font-medium text-[#010038]">
                  {isAnonymous ? "Anonim" : reporterName || "Tanpa Nama"}
                </dd>
              </div>
            </dl>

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

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setConfirmOpen(false);
                  if (recaptchaSiteKey) {
                    setCaptchaToken("");
                    setCaptchaResetKey((k) => k + 1);
                  }
                }}
                disabled={submitting}
                className="min-h-[42px] rounded-lg border border-[#DCE3F1] bg-white px-4 py-2 text-xs font-semibold text-[#010038] hover:border-[#14213D] cursor-pointer"
              >
                Periksa Lagi
              </button>
              <button
                type="button"
                onClick={handleConfirmSubmit}
                disabled={
                  submitting || (Boolean(recaptchaSiteKey) && !captchaToken)
                }
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#FCA311] px-5 py-2 text-xs font-bold text-[#14213D] hover:bg-[#FCA311]/90 disabled:opacity-60 cursor-pointer"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Ya, Kirim Laporan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
