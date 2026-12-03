import { z } from "zod";
import type { TicketStatus } from "../../types/database";

export const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const ALLOWED_OFFICER_TRANSITIONS: Record<TicketStatus, TicketStatus[]> = {
  NEW: ["ACCEPTED", "IN_PROGRESS", "COMPLETED", "REJECTED"],
  ACCEPTED: ["IN_PROGRESS", "COMPLETED", "REJECTED"],
  IN_PROGRESS: ["COMPLETED", "REJECTED"],
  COMPLETED: [],
  REJECTED: [],
};

export function canTransitionStatus(
  from: TicketStatus,
  to: TicketStatus,
): boolean {
  return ALLOWED_OFFICER_TRANSITIONS[from].includes(to);
}

export function resolveStatusEventType(
  from: TicketStatus,
  to: TicketStatus,
): string {
  if (from === "NEW" && to === "ACCEPTED") return "TICKET_RECEIVED";
  if (to === "COMPLETED") return "COMPLETED";
  if (to === "REJECTED") return "REJECTED";
  return "STATUS_CHANGED";
}

const cleanText = (label: string, max: number) =>
  z
    .string()
    .trim()
    .refine((v) => !v.includes("\0"), `${label} mengandung karakter tidak valid.`)
    .pipe(z.string().max(max, `${label} maksimal ${max} karakter.`));

export const officerStatusUpdateSchema = z
  .object({
    status: z.enum(["ACCEPTED", "IN_PROGRESS", "COMPLETED", "REJECTED"]),
    publicNote: cleanText("Catatan publik", 2000).optional().default(""),
    internalNote: cleanText("Catatan internal", 2000).optional().default(""),
  })
  .superRefine((val, ctx) => {
    if (
      (val.status === "COMPLETED" || val.status === "REJECTED") &&
      val.publicNote.trim().length < 5
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["publicNote"],
        message:
          val.status === "COMPLETED"
            ? "Catatan penyelesaian publik minimal 5 karakter."
            : "Alasan penolakan publik minimal 5 karakter.",
      });
    }
  });

export const officerNoteSchema = z
  .object({
    publicNote: cleanText("Catatan publik", 2000).optional().default(""),
    internalNote: cleanText("Catatan internal", 2000).optional().default(""),
  })
  .refine(
    (v) => v.publicNote.trim().length > 0 || v.internalNote.trim().length > 0,
    {
      message: "Isi minimal salah satu catatan publik atau internal.",
    },
  );

export const officerTransferSchema = z.object({
  toAgencyId: z.string().regex(UUID_REGEX, "Instansi tujuan tidak valid."),
  reason: cleanText("Alasan pengalihan", 500).pipe(
    z.string().min(5, "Alasan pengalihan minimal 5 karakter."),
  ),
  publicNote: cleanText("Catatan publik", 1000).optional().default(""),
  internalNote: cleanText("Catatan internal", 1000).optional().default(""),
});
