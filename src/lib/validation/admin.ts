import { z } from "zod";
import { PACKAGES, PAYMENT_STATUSES, TSHIRT_SIZES } from "@/lib/constants";

export const participantFilterSchema = z.object({
  search: z.string().trim().max(100).optional().default(""),
  packageId: z
    .enum(["all", ...Object.keys(PACKAGES)] as ["all", "5k", "10k"])
    .optional()
    .default("all"),
  tshirtSize: z
    .enum(["all", ...TSHIRT_SIZES] as ["all", "S", "M", "L", "XL"])
    .optional()
    .default("all"),
  paymentStatus: z
    .enum(["all", ...PAYMENT_STATUSES] as ["all", ...(typeof PAYMENT_STATUSES)[number][]])
    .optional()
    .default("all"),
  dateFrom: z.string().trim().optional().default(""),
  dateTo: z.string().trim().optional().default(""),
  page: z.coerce.number().int().min(1).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).optional().default(25),
});

export type ParticipantFilterInput = z.output<typeof participantFilterSchema>;

export const manualPaymentUpdateSchema = z
  .object({
    merchantReferenceId: z.string().trim().min(4).max(100),
    newStatus: z.enum(PAYMENT_STATUSES),
    transactionId: z.string().trim().max(120).optional().default(""),
    providerOrderId: z.string().trim().max(120).optional().default(""),
    paymentLink: z
      .string()
      .trim()
      .url("Payment link must be a valid URL.")
      .optional()
      .or(z.literal("")),
    reason: z
      .string()
      .trim()
      .min(5, "Provide a clear verification/audit reason (at least 5 characters).")
      .max(500),
  })
  .refine(
    (data) => data.newStatus !== "paid" || data.transactionId.trim().length >= 4,
    {
      message: "A verified PhonePe Transaction ID is required before marking a payment as Paid.",
      path: ["transactionId"],
    }
  );

export const reconcileRowSchema = z.object({
  merchantReferenceId: z.string().trim().min(4).max(100),
  newStatus: z.enum(PAYMENT_STATUSES),
  transactionId: z.string().trim().max(120).optional().default(""),
  providerOrderId: z.string().trim().max(120).optional().default(""),
  paymentLink: z.string().trim().optional().default(""),
  note: z.string().trim().max(250).optional().default(""),
});

export const bulkReconcileSchema = z.object({
  rows: z.array(reconcileRowSchema).min(1).max(2000),
  reason: z.string().trim().min(3).max(500).default("Bulk CSV reconciliation"),
});
