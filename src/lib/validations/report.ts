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
// shortcut: 4 MB combined cap for Vercel serverless proxy; upgrade to Supabase createSignedUploadUrl for larger files
export const MAX_EVIDENCE_FILE_SIZE_BYTES = 4 * 1024 * 1024;
export const MAX_EVIDENCE_TOTAL_BYTES = 4 * 1024 * 1024;
export const ALLOWED_EVIDENCE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
] as const;

export const TRACKING_CODE_REGEX = /^CIV-\d{4}-[A-HJ-NP-Z2-9]{6}$/;

const noNullBytes = (label: string) =>
  z
    .string()
    .trim()
    .refine((v) => !v.includes("\0"), `${label} mengandung karakter tidak valid.`);

export const reportFormSchema = z.object({
  title: noNullBytes("Judul laporan")
    .pipe(
      z
        .string()
        .min(8, "Judul laporan minimal 8 karakter agar mudah ditindaklanjuti.")
        .max(160, "Judul laporan maksimal 160 karakter."),
    ),
  description: noNullBytes("Deskripsi laporan")
    .pipe(
      z
        .string()
        .min(15, "Deskripsi minimal 15 karakter.")
        .max(3000, "Deskripsi maksimal 3000 karakter."),
    ),
  category: z.enum(REPORT_CATEGORIES, {
    error: "Pilih kategori laporan yang valid.",
  }),
  location: noNullBytes("Lokasi")
    .pipe(
      z
        .string()
        .min(3, "Lokasi kejadian wajib diisi.")
        .max(200, "Lokasi maksimal 200 karakter."),
    ),
  kelurahan: noNullBytes("Kelurahan")
    .pipe(
      z
        .string()
        .min(2, "Kelurahan wajib diisi.")
        .max(100, "Kelurahan maksimal 100 karakter."),
    ),
  rtRw: noNullBytes("RT/RW").pipe(
    z.string().max(20, "RT/RW maksimal 20 karakter."),
  ),
  isAnonymous: z.boolean(),
  reporterName: noNullBytes("Nama pelapor").pipe(
    z.string().max(120, "Nama maksimal 120 karakter."),
  ),
  reporterContact: noNullBytes("Kontak pelapor").pipe(
    z.string().max(120, "Kontak maksimal 120 karakter."),
  ),
});

export type ReportFormValues = z.infer<typeof reportFormSchema>;

export const similarQuerySchema = z.object({
  title: z.string().trim().max(160).optional(),
  description: z.string().trim().max(3000).optional(),
  category: z.union([z.literal(""), z.enum(REPORT_CATEGORIES)]).optional(),
  location: z.string().trim().max(320).optional(),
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
    return `Ukuran file "${file.name}" melebihi batas 4 MB.`;
  }
  return null;
}

export function detectEvidenceMimeFromBytes(bytes: Uint8Array): {
  mime: (typeof ALLOWED_EVIDENCE_MIME_TYPES)[number];
  ext: string;
} | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mime: "image/jpeg", ext: ".jpg" };
  }

  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { mime: "image/png", ext: ".png" };
  }

  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { mime: "image/webp", ext: ".webp" };
  }

  if (
    bytes.length >= 5 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  ) {
    // Reject PDFs containing active JavaScript, launch/form actions, or hex-escaped names
    const text = Buffer.from(bytes).toString("latin1");
    if (
      /\/(JavaScript|JS|OpenAction|Launch|AA|SubmitForm|ImportData|GoToR|RichMedia|EmbeddedFile|XFA|AcroForm|ObjStm|ASCIIHexDecode|ASCII85Decode|LZWDecode|RunLengthDecode|Crypt)\b/i.test(
        text,
      ) ||
      /\/[A-Za-z0-9]*#[0-9a-f]{2}/i.test(text)
    ) {
      return null;
    }
    return { mime: "application/pdf", ext: ".pdf" };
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
  const withoutLeadingDots = base.replace(/^\.+/, "");
  const cleaned = withoutLeadingDots
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+/, "");
  if (!cleaned || cleaned === "." || cleaned === "..") {
    return "evidence";
  }
  return cleaned.slice(0, 80);
}

export function buildSafeStoredFileName(
  originalName: string,
  canonicalExt: string,
): string {
  const sanitized = sanitizeFileName(originalName);
  const dotIdx = sanitized.lastIndexOf(".");
  const rawStem = dotIdx > 0 ? sanitized.slice(0, dotIdx) : sanitized;
  const stem = rawStem.slice(0, 64) || "evidence";
  return `${stem}${canonicalExt}`;
}
