import { z } from "zod";

export const adminAuditVerifySchema = z
  .object({
    mode: z.enum(["ticket", "all", "simulate_tamper"], {
      error: "Mode verifikasi audit tidak valid.",
    }),
    ticketId: z.string().uuid("ID tiket tidak valid.").optional(),
    targetSequence: z.number().int().min(1).max(10000).optional(),
  })
  .superRefine((val, ctx) => {
    if (
      (val.mode === "ticket" || val.mode === "simulate_tamper") &&
      !val.ticketId
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["ticketId"],
        message: "ID tiket wajib dipilih untuk mode verifikasi ini.",
      });
    }
  });

export type AdminAuditVerifyInput = z.infer<typeof adminAuditVerifySchema>;
