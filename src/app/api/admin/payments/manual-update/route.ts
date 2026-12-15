import { NextResponse } from "next/server";
import {
  applyVerifiedPaymentTransition,
  getPaymentAttemptByMerchantRef,
  writeAdminAuditLog,
} from "@/lib/data/repository";
import { requireAdminSession } from "@/lib/security/admin-guard";
import { getClientIp } from "@/lib/security/rate-limit";
import { triggerRacePassForMerchantRef } from "@/lib/race-pass/service";
import { manualPaymentUpdateSchema } from "@/lib/validation/admin";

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

  const parsed = manualPaymentUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid status correction request.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const existing = await getPaymentAttemptByMerchantRef(parsed.data.merchantReferenceId);
  if (!existing) {
    return NextResponse.json(
      { error: "Payment attempt not found for this merchant reference ID." },
      { status: 404 }
    );
  }

  const result = await applyVerifiedPaymentTransition({
    merchantReferenceId: parsed.data.merchantReferenceId,
    newStatus: parsed.data.newStatus,
    transactionId: parsed.data.transactionId || null,
    providerOrderId: parsed.data.providerOrderId || null,
    paymentLink: parsed.data.paymentLink || null,
    metadata: {
      manualCorrectionBy: admin.email,
      manualCorrectionAt: new Date().toISOString(),
      manualReason: parsed.data.reason,
    },
  });

  await writeAdminAuditLog({
    adminUserId: admin.userId,
    adminEmail: admin.email,
    action: "MANUAL_PAYMENT_STATUS_UPDATE",
    targetTable: "payment_attempts",
    targetId: existing.payment_id,
    previousState: {
      payment_status: existing.payment_status,
      transaction_id: existing.transaction_id,
      payment_link: existing.payment_link,
    },
    newState: {
      payment_status: result.attempt?.payment_status ?? parsed.data.newStatus,
      transaction_id: result.attempt?.transaction_id ?? parsed.data.transactionId,
      payment_link: result.attempt?.payment_link ?? parsed.data.paymentLink,
    },
    reason: parsed.data.reason,
    ipAddress: getClientIp(request.headers),
  });

  let racePassGenerated = false;
  if ((result.attempt?.payment_status ?? parsed.data.newStatus) === "paid") {
    racePassGenerated = await triggerRacePassForMerchantRef(
      parsed.data.merchantReferenceId
    );
  }

  return NextResponse.json({
    ok: true,
    attempt: result.attempt,
    racePassGenerated,
  });
}
