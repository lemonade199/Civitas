import { z } from "zod";

export const REPORT_CATEGORIES = [
  "Jalan & Infrastruktur",
  "Lalu Lintas & Penerangan",
  "Lingkungan & Kebersihan",
  "Ketertiban Umum",
  "Layanan Sosial",
  "Lainnya",
] as const;

export const MAX_EVIDENCE_FILES = 3;
export const MAX_EVIDENCE_FILE_SIZE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_EVIDENCE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
] as const;

export const reportFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(8, "Judul laporan minimal 8 karakter agar mudah ditindaklanjuti.")
    .max(160, "Judul laporan maksimal 160 karakter."),
  description: z
    .string()
    .trim()
    .min(15, "Deskripsi minimal 15 karakter.")
    .max(3000, "Deskripsi maksimal 3000 karakter."),
  category: z.enum(REPORT_CATEGORIES),
  location: z
    .string()
    .trim()
    .min(3, "Lokasi kejadian wajib diisi.")
    .max(200, "Lokasi maksimal 200 karakter."),
  kelurahan: z
    .string()
    .trim()
    .min(2, "Kelurahan wajib diisi.")
    .max(100, "Kelurahan maksimal 100 karakter."),
  rtRw: z.string().trim().max(20, "RT/RW maksimal 20 karakter."),
  isAnonymous: z.boolean(),
  reporterName: z.string().trim().max(120, "Nama maksimal 120 karakter."),
  reporterContact: z.string().trim().max(120, "Kontak maksimal 120 karakter."),
});

export type ReportFormValues = z.infer<typeof reportFormSchema>;

export const similarQuerySchema = z.object({
  title: z.string().trim().max(160).optional(),
  description: z.string().trim().max(3000).optional(),
  category: z.string().trim().max(80).optional(),
  location: z.string().trim().max(200).optional(),
});

export function validateEvidenceFile(file: {
  name: string;
  type: string;
  size: number;
}): string | null {
  if (
    !ALLOWED_EVIDENCE_MIME_TYPES.includes(
      file.type as (typeof ALLOWED_EVIDENCE_MIME_TYPES)[number],
    )
  ) {
    return `Tipe file "${file.name}" tidak didukung. Gunakan JPG, PNG, WebP, atau PDF.`;
  }
  if (file.size <= 0) {
    return `File "${file.name}" kosong.`;
  }
  if (file.size > MAX_EVIDENCE_FILE_SIZE_BYTES) {
    return `Ukuran file "${file.name}" melebihi batas 5 MB.`;
  }
  return null;
}

export function composeLocationText(
  location: string,
  kelurahan: string,
  rtRw?: string,
): string {
  const base = `${location.trim()}, Kel. ${kelurahan.trim()}`;
  const cleanRtRw = rtRw?.trim();
  return cleanRtRw && cleanRtRw !== "-" ? `${base}, RT/RW ${cleanRtRw}` : base;
}

export function sanitizeFileName(name: string): string {
  const base = name.split(/[/\\]/).pop() ?? "evidence";
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/_+/g, "_");
  return cleaned.slice(0, 80) || "evidence";
}
