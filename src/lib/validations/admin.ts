import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import type { TicketPriority } from "../../types/database";

export const ADMIN_UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const ADMIN_REPORT_CATEGORIES = [
  "Jalan & Infrastruktur",
  "Lalu Lintas & Penerangan",
  "Lingkungan & Kebersihan",
  "Ketertiban Umum",
  "Layanan Sosial",
  "Lainnya",
] as const;

const cleanText = (label: string, max: number) =>
  z
    .string()
    .trim()
    .refine((v) => !v.includes("\0"), `${label} mengandung karakter tidak valid.`)
    .pipe(z.string().max(max, `${label} maksimal ${max} karakter.`));

export const adminSlaUpdateSchema = z.object({
  slaDurationMinutes: z
    .number()
    .int("Durasi SLA harus bilangan bulat.")
    .min(15, "Durasi SLA minimal 15 menit.")
    .max(60 * 24 * 90, "Durasi SLA maksimal 90 hari."),
  reason: cleanText("Alasan perubahan SLA", 500).pipe(
    z.string().min(5, "Alasan perubahan SLA minimal 5 karakter."),
  ),
});

export const adminClassificationUpdateSchema = z.object({
  category: z.enum(ADMIN_REPORT_CATEGORIES, {
    error: "Kategori tidak valid.",
  }),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "EMERGENCY"] as [
    TicketPriority,
    ...TicketPriority[],
  ]),
  urgencyScore: z
    .number()
    .int("Skor urgensi harus bilangan bulat.")
    .min(0, "Skor urgensi minimal 0.")
    .max(100, "Skor urgensi maksimal 100."),
  agencyId: z.string().regex(ADMIN_UUID_REGEX, "Instansi tujuan tidak valid."),
  reason: cleanText("Alasan koreksi klasifikasi", 500).pipe(
    z.string().min(5, "Alasan koreksi klasifikasi minimal 5 karakter."),
  ),
});

export const adminAgencyCreateSchema = z.object({
  name: cleanText("Nama instansi", 120).pipe(
    z.string().min(3, "Nama instansi minimal 3 karakter."),
  ),
  code: cleanText("Kode instansi", 20)
    .pipe(z.string().min(2, "Kode instansi minimal 2 karakter."))
    .transform((v) => v.toUpperCase())
    .refine(
      (v) => /^[A-Z0-9_-]{2,20}$/.test(v),
      "Kode instansi hanya boleh huruf kapital, angka, tanda hubung, atau garis bawah.",
    ),
  description: cleanText("Deskripsi instansi", 500).optional().default(""),
});

export const adminAgencyUpdateSchema = z
  .object({
    name: cleanText("Nama instansi", 120)
      .pipe(z.string().min(3, "Nama instansi minimal 3 karakter."))
      .optional(),
    description: cleanText("Deskripsi instansi", 500).optional(),
    isActive: z.boolean().optional(),
  })
  .refine(
    (v) =>
      v.name !== undefined ||
      v.description !== undefined ||
      v.isActive !== undefined,
    { message: "Minimal satu field instansi harus diperbarui." },
  );

export const adminUserCreateSchema = z
  .object({
    fullName: cleanText("Nama lengkap", 120).pipe(
      z.string().min(2, "Nama lengkap minimal 2 karakter."),
    ),
    email: cleanText("Email", 254).pipe(
      z.string().email("Format email staf tidak valid."),
    ),
    password: z
      .string()
      .min(8, "Password awal minimal 8 karakter.")
      .max(128, "Password maksimal 128 karakter.")
      .refine((v) => !v.includes("\0"), "Password mengandung karakter tidak valid."),
    role: z.enum(["ADMIN", "OFFICER"]),
    agencyId: z
      .string()
      .regex(ADMIN_UUID_REGEX, "Instansi tidak valid.")
      .nullable()
      .optional()
      .default(null),
  })
  .superRefine((val, ctx) => {
    if (val.role === "OFFICER" && !val.agencyId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["agencyId"],
        message: "Petugas (OFFICER) wajib ditugaskan ke instansi aktif.",
      });
    }
    if (val.role === "ADMIN" && val.agencyId !== null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["agencyId"],
        message: "Administrator lintas instansi tidak terikat pada satu instansi.",
      });
    }
  });

export const adminUserUpdateSchema = z
  .object({
    fullName: cleanText("Nama lengkap", 120)
      .pipe(z.string().min(2, "Nama lengkap minimal 2 karakter."))
      .optional(),
    role: z.enum(["ADMIN", "OFFICER"]).optional(),
    agencyId: z
      .string()
      .regex(ADMIN_UUID_REGEX, "Instansi tidak valid.")
      .nullable()
      .optional(),
    isActive: z.boolean().optional(),
  })
  .refine(
    (v) =>
      v.fullName !== undefined ||
      v.role !== undefined ||
      v.agencyId !== undefined ||
      v.isActive !== undefined,
    { message: "Minimal satu field akun harus diperbarui." },
  );

export const adminTriageRuleCreateSchema = z.object({
  keyword: cleanText("Keyword", 80)
    .pipe(z.string().min(2, "Keyword minimal 2 karakter."))
    .transform((v) => v.toLowerCase()),
  category: z.enum(ADMIN_REPORT_CATEGORIES, {
    error: "Pilih kategori laporan yang valid.",
  }),
  agencyId: z.string().regex(ADMIN_UUID_REGEX, "Instansi tujuan tidak valid."),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "EMERGENCY"] as [
    TicketPriority,
    ...TicketPriority[],
  ]),
  urgencyScore: z
    .number()
    .int("Skor urgensi harus bilangan bulat.")
    .min(0, "Skor urgensi minimal 0.")
    .max(100, "Skor urgensi maksimal 100."),
  slaMinutes: z
    .number()
    .int("Durasi SLA harus bilangan bulat.")
    .min(15, "Durasi SLA minimal 15 menit.")
    .max(60 * 24 * 90, "Durasi SLA maksimal 90 hari."),
  isActive: z.boolean().optional().default(true),
});

export const adminTriageRuleUpdateSchema = z
  .object({
    keyword: cleanText("Keyword", 80)
      .pipe(z.string().min(2, "Keyword minimal 2 karakter."))
      .transform((v) => v.toLowerCase())
      .optional(),
    category: z
      .enum(ADMIN_REPORT_CATEGORIES, {
        error: "Pilih kategori laporan yang valid.",
      })
      .optional(),
    agencyId: z
      .string()
      .regex(ADMIN_UUID_REGEX, "Instansi tujuan tidak valid.")
      .optional(),
    priority: z
      .enum(["LOW", "MEDIUM", "HIGH", "EMERGENCY"] as [
        TicketPriority,
        ...TicketPriority[],
      ])
      .optional(),
    urgencyScore: z.number().int().min(0).max(100).optional(),
    slaMinutes: z
      .number()
      .int()
      .min(15)
      .max(60 * 24 * 90)
      .optional(),
    isActive: z.boolean().optional(),
  })
  .refine((v) => Object.values(v).some((val) => val !== undefined), {
    message: "Minimal satu field rule harus diperbarui.",
  });

export const adminTriageSimulateSchema = z.object({
  title: cleanText("Judul uji", 160).optional().default(""),
  description: cleanText("Deskripsi uji", 3000).optional().default(""),
  category: z
    .union([z.literal(""), z.enum(ADMIN_REPORT_CATEGORIES)])
    .optional()
    .default(""),
});

export const adminSettingsUpdateSchema = z.object({
  slaMode: z.enum(["CALENDAR", "BUSINESS"]),
  publicRateLimitPerMin: z
    .number()
    .int("Batas rate limit harus bilangan bulat.")
    .min(1, "Batas rate limit minimal 1 per menit.")
    .max(60, "Batas rate limit maksimal 60 per menit."),
});

export function verifyCronSecret(
  authHeader: string | null,
  expectedSecret: string | undefined,
): boolean {
  if (!expectedSecret || expectedSecret.trim().length < 32) {
    return false;
  }
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return false;
  }
  const token = authHeader.slice("Bearer ".length).trim();
  const a = Buffer.from(token, "utf8");
  const b = Buffer.from(expectedSecret.trim(), "utf8");
  if (a.byteLength !== b.byteLength) {
    return false;
  }
  return timingSafeEqual(a, b);
}
