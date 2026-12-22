import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import {
  verifyCashfreeOrderStatus,
  verifyCashfreeWebhookSignature,
} from "@/lib/cashfree/client";
import type { PaymentStatus } from "@/lib/constants";
import {
  applyVerifiedPaymentTransition,
  recordWebhookEventIdempotent,
} from "@/lib/data/repository";
import { getPhonePeMode } from "@/lib/env";
import { triggerRacePassForMerchantRef } from "@/lib/race-pass/service";
import { safeJsonParse } from "@/lib/security/prototype-guard";

interface CashfreeWebhookPayload {
  type?: string;
  event_time?: string;
  data?: {
    order?: {
      order_id?: string;
      cf_order_id?: string | number;
      order_amount?: number;
      order_status?: string;
    };
    payment?: {
      cf_payment_id?: string | number;
      payment_status?: string;
      bank_reference?: string | null;
      payment_amount?: number;
      payment_message?: string | null;
    };
  };
}

function mapCashfreeWebhookStatus(
  eventType: string | undefined,
  paymentStatus: string | undefined
): PaymentStatus | null {
  const evt = (eventType || "").toUpperCase();
  const pay = (paymentStatus || "").toUpperCase();

  if (evt === "PAYMENT_SUCCESS_WEBHOOK" || pay === "SUCCESS") {
    return "paid";
  }
  if (evt === "PAYMENT_USER_DROPPED_WEBHOOK" || pay === "USER_DROPPED") {
    return "failed";
  }
  if (evt === "PAYMENT_FAILED_WEBHOOK" || pay === "FAILED" || pay === "CANCELLED") {
    return "failed";
  }
  if (pay === "PENDING") {
    return "processing";
  }
  return null;
}

export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-webhook-signature");
  const timestamp = request.headers.get("x-webhook-timestamp");

  const verification = verifyCashfreeWebhookSignature({
    rawBody,
    signature,
    timestamp,
  });

  let payload: CashfreeWebhookPayload;
  try {
    payload = safeJsonParse<CashfreeWebhookPayload>(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON webhook payload." }, { status: 400 });
  }

  const orderId = payload.data?.order?.order_id?.trim() || null;
  const cfOrderId = payload.data?.order?.cf_order_id
    ? String(payload.data.order.cf_order_id)
    : orderId;
  const cfPaymentId = payload.data?.payment?.cf_payment_id
    ? String(payload.data.payment.cf_payment_id)
    : null;
  const eventType = payload.type || "CASHFREE_WEBHOOK";

  const bodyDigest = createHash("sha256").update(rawBody).digest("hex").slice(0, 16);
  const idempotencyKey = `cf:${orderId || "unknown"}:${eventType}:${cfPaymentId || bodyDigest}:${
    verification.verified ? "v" : "u"
  }`;

  const eventLog = await recordWebhookEventIdempotent({
    idempotencyKey,
    providerOrderId: cfOrderId,
    merchantReferenceId: orderId,
    eventType,
    signatureVerified: verification.verified,
    payload: {
      gateway: "cashfree",
      verified: verification.verified,
      body: payload as unknown as Record<string, unknown>,
    },
  });

  if (!verification.verified) {
    return NextResponse.json(
      { error: verification.reason || "Invalid Cashfree webhook signature." },
      { status: 401 }
    );
  }

  if (eventLog.duplicate) {
    return NextResponse.json({ ok: true, duplicate: true });
  }

  const mappedStatus = mapCashfreeWebhookStatus(
    payload.type,
    payload.data?.payment?.payment_status
  );

  if (!orderId || !mappedStatus) {
    return NextResponse.json({ ok: true, ignored: true });
  }

  let finalStatus: PaymentStatus = mappedStatus;
  let finalTxnId: string | null = cfPaymentId || payload.data?.payment?.bank_reference || null;
  let finalOrderId: string | null = cfOrderId;

  if (getPhonePeMode() === "cashfree" && finalStatus === "paid") {
    const serverCheck = await verifyCashfreeOrderStatus(orderId);
    if (!serverCheck || !serverCheck.verified) {
      return NextResponse.json(
        { error: "Cashfree server-side order verification failed for paid transition." },
        { status: 409 }
      );
    }
    finalStatus = serverCheck.paymentStatus;
    finalTxnId = serverCheck.transactionId || finalTxnId;
    finalOrderId = serverCheck.providerOrderId || finalOrderId;
  }

  if (finalStatus === "paid" && !finalTxnId) {
    return NextResponse.json(
      { error: "Cannot mark Paid without a verified Cashfree payment ID." },
      { status: 422 }
    );
  }

  await applyVerifiedPaymentTransition({
    merchantReferenceId: orderId,
    newStatus: finalStatus,
    providerOrderId: finalOrderId,
    transactionId: finalStatus === "paid" ? finalTxnId : null,
    metadata: {
      gateway: "cashfree",
      lastWebhookEventId: eventLog.eventId,
      lastWebhookType: eventType,
      bankReference: payload.data?.payment?.bank_reference ?? null,
      webhookSyncedAt: new Date().toISOString(),
    },
  });

  if (finalStatus === "paid") {
    await triggerRacePassForMerchantRef(orderId);
  }

  return NextResponse.json({ ok: true, status: finalStatus });
}
