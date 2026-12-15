import { NextResponse } from "next/server";
import { z } from "zod";
import type { PaymentStatus } from "@/lib/constants";
import {
  applyVerifiedPaymentTransition,
  getPaymentAttemptByMerchantRef,
  listPaymentAttempts,
  writeAdminAuditLog,
} from "@/lib/data/repository";
import { verifyPhonePeTransactionStatus } from "@/lib/phonepe/client";
import { triggerRacePassForMerchantRef } from "@/lib/race-pass/service";
import { requireAdminSession } from "@/lib/security/admin-guard";
import { getClientIp } from "@/lib/security/rate-limit";

const verifySchema = z.object({
  merchantReferenceId: z.string().trim().min(4),
});

export async function GET(request: Request) {
  const admin = await requireAdminSession();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const status = (searchParams.get("status") || "all") as PaymentStatus | "all";
  const search = searchParams.get("search") || "";
  const limit = Math.min(2000, Math.max(1, Number(searchParams.get("limit") || "150")));

  try {
    const items = await listPaymentAttempts({ status, search, limit });
    return NextResponse.json({ items });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load payment records." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const admin = await requireAdminSession();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = verifySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid merchantReferenceId." }, { status: 400 });
  }

  const attempt = await getPaymentAttemptByMerchantRef(parsed.data.merchantReferenceId);
  if (!attempt) {
    return NextResponse.json({ error: "Payment attempt not found." }, { status: 404 });
  }

  const result = await verifyPhonePeTransactionStatus(parsed.data.merchantReferenceId);
  if (!result) {
    return NextResponse.json(
      {
        error:
          "Live payment Status API check is only available when PayU, Cashfree, or PhonePe API credentials are configured.",
      },
      { status: 400 }
    );
  }

  if (result.paymentStatus === "paid" && (!result.verified || !result.transactionId)) {
    return NextResponse.json(
      { error: "Gateway Status API did not return a verified transaction ID." },
      { status: 409 }
    );
  }

  const transition = await applyVerifiedPaymentTransition({
    merchantReferenceId: parsed.data.merchantReferenceId,
    newStatus: result.paymentStatus,
    providerOrderId: result.providerOrderId,
    transactionId: result.transactionId,
    metadata: { verifiedByAdminViaStatusApi: admin.email, statusApiRaw: result.raw },
  });

  if (transition.attempt?.payment_status === "paid") {
    await triggerRacePassForMerchantRef(parsed.data.merchantReferenceId);
  }

  await writeAdminAuditLog({
    adminUserId: admin.userId,
    adminEmail: admin.email,
    action: "ADMIN_VERIFY_GATEWAY_STATUS",
    targetTable: "payment_attempts",
    targetId: attempt.payment_id,
    previousState: { payment_status: attempt.payment_status },
    newState: {
      payment_status: transition.attempt?.payment_status ?? result.paymentStatus,
      transaction_id: result.transactionId,
    },
    reason: "Administrator triggered live gateway Status API verification",
    ipAddress: getClientIp(request.headers),
  });

  return NextResponse.json({ ok: true, attempt: transition.attempt });
}
