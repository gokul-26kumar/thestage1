import { NextResponse } from "next/server";
import { z } from "zod";
import {
  buildEventReminderContent,
  buildMailtoUrl,
  buildWhatsAppUrl,
} from "@/lib/admin/communications";
import {
  CapacityExceededError,
  createManualCashRegistration,
  writeAdminAuditLog,
} from "@/lib/data/repository";
import { triggerRacePassOnVerifiedPayment } from "@/lib/race-pass/service";
import { requireAdminSession } from "@/lib/security/admin-guard";
import { stripDangerousKeys } from "@/lib/security/prototype-guard";
import { getClientIp } from "@/lib/security/rate-limit";
import { registrationSchema } from "@/lib/validation/registration";

const adminCashSchema = registrationSchema.extend({
  privacyConsent: z.literal(true).optional().default(true),
  turnstileToken: z.string().trim().optional().default(""),
  cashReceiptRef: z
    .string()
    .trim()
    .max(64, "Cash receipt reference must be 64 characters or fewer.")
    .optional()
    .default(""),
  notes: z.string().trim().max(240).optional().default(""),
});

export async function POST(request: Request) {
  const admin = await requireAdminSession();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const safeBody =
    typeof body === "object" && body !== null && !Array.isArray(body)
      ? stripDangerousKeys(body as Record<string, unknown>)
      : {};

  const parsed = adminCashSchema.safeParse({
    ...safeBody,
    privacyConsent: true,
    turnstileToken: "",
  });

  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Please check all required runner details.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  try {
    const created = await createManualCashRegistration(
      parsed.data,
      parsed.data.cashReceiptRef
    );

    const racePassGenerated = await triggerRacePassOnVerifiedPayment(
      created.participant.registration_id
    );

    await writeAdminAuditLog({
      adminUserId: admin.userId,
      adminEmail: admin.email,
      action: "ADMIN_ADD_CASH_PARTICIPANT",
      targetTable: "participants",
      targetId: created.participant.registration_id,
      previousState: null,
      newState: {
        registrationId: created.participant.registration_id,
        fullName: created.participant.full_name,
        package: created.participant.package,
        amountPaise: created.participant.amount,
        paymentStatus: created.participant.payment_status,
        receiptRef: created.receiptRef,
        racePassGenerated,
      },
      reason:
        parsed.data.notes ||
        `Offline cash registration entered by admin (Receipt ${created.receiptRef})`,
      ipAddress: getClientIp(request.headers),
    });

    const confirmation = buildEventReminderContent({
      stage: "confirmation",
      fullName: created.participant.full_name,
      registrationId: created.participant.registration_id,
      packageId: created.participant.package,
      tshirtSize: created.participant.tshirt_size,
      statusUrl: created.statusUrl,
      transactionId: created.receiptRef,
    });

    return NextResponse.json(
      {
        ok: true,
        participant: created.participant,
        paymentAttempt: created.paymentAttempt,
        receiptRef: created.receiptRef,
        statusUrl: created.statusUrl,
        racePassGenerated,
        racePassPngUrl: `/api/race-pass?ref=${encodeURIComponent(
          created.participant.registration_id
        )}&format=png`,
        whatsappConfirmUrl: buildWhatsAppUrl(
          created.participant.whatsapp,
          confirmation.whatsappText
        ),
        emailConfirmUrl: buildMailtoUrl(
          created.participant.email,
          confirmation.emailSubject,
          confirmation.emailBody
        ),
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof CapacityExceededError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to save manual cash participant.",
      },
      { status: 500 }
    );
  }
}
