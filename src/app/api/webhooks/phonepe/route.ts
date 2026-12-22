import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import type { PaymentStatus } from "@/lib/constants";
import {
  applyVerifiedPaymentTransition,
  recordWebhookEventIdempotent,
} from "@/lib/data/repository";
import { getPhonePeMode } from "@/lib/env";
import { verifyPhonePeTransactionStatus } from "@/lib/phonepe/client";
import { verifyIncomingPhonePeWebhook } from "@/lib/phonepe/crypto";
import { triggerRacePassForMerchantRef } from "@/lib/race-pass/service";
import { safeJsonParse, safePickOwnProperty } from "@/lib/security/prototype-guard";

interface ParsedPhonePeWebhook {
  eventType: string;
  merchantReferenceId: string | null;
  providerOrderId: string | null;
  transactionId: string | null;
  mappedStatus: PaymentStatus | null;
  idempotencyKey: string;
  rawObject: Record<string, unknown>;
}

function mapPhonePeState(rawState: string | undefined): PaymentStatus | null {
  const s = (rawState || "").toUpperCase();
  if (["COMPLETED", "PAYMENT_SUCCESS", "SUCCESS", "PAID"].includes(s)) return "paid";
  if (["FAILED", "PAYMENT_ERROR", "PAYMENT_DECLINED", "ERROR"].includes(s)) return "failed";
  if (["EXPIRED", "TIMED_OUT"].includes(s)) return "expired";
  if (["REFUNDED", "REVERSED"].includes(s)) return "refunded";
  if (["PENDING", "PAYMENT_PENDING", "INITIATED"].includes(s)) return "processing";
  return null;
}

function parseWebhookBody(rawBody: string): ParsedPhonePeWebhook | null {
  let json: Record<string, unknown>;
  try {
    json = safeJsonParse<Record<string, unknown>>(rawBody);
  } catch {
    return null;
  }

  let decodedData: Record<string, unknown> = json;
  const responseStr = safePickOwnProperty(json, "response");
  if (typeof responseStr === "string") {
    try {
      const decodedStr = Buffer.from(responseStr, "base64").toString("utf8");
      decodedData = safeJsonParse<Record<string, unknown>>(decodedStr);
    } catch {
      return null;
    }
  }

  const nested =
    (safePickOwnProperty(decodedData, "payload") as Record<string, unknown> | undefined) ||
    (safePickOwnProperty(decodedData, "data") as Record<string, unknown> | undefined) ||
    decodedData;

  const merchantReferenceId =
    (nested.merchantTransactionId as string | undefined) ||
    (nested.merchantOrderId as string | undefined) ||
    (nested.merchantReferenceId as string | undefined) ||
    null;

  const providerOrderId =
    (nested.orderId as string | undefined) ||
    (nested.providerOrderId as string | undefined) ||
    merchantReferenceId;

  const transactionId =
    (nested.transactionId as string | undefined) ||
    (nested.providerReferenceId as string | undefined) ||
    null;

  const rawState =
    (nested.state as string | undefined) ||
    (decodedData.code as string | undefined) ||
    (decodedData.event as string | undefined);

  const eventType =
    (decodedData.event as string | undefined) ||
    (decodedData.code as string | undefined) ||
    rawState ||
    "PHONEPE_WEBHOOK";

  const bodyDigest = createHash("sha256").update(rawBody).digest("hex").slice(0, 16);
  const idempotencyKey = `${providerOrderId || merchantReferenceId || "unknown"}:${eventType}:${
    transactionId || bodyDigest
  }`;

  return {
    eventType,
    merchantReferenceId,
    providerOrderId,
    transactionId,
    mappedStatus: mapPhonePeState(rawState),
    idempotencyKey,
    rawObject: decodedData,
  };
}

export async function POST(request: Request) {
  const rawBody = await request.text();
  const verification = verifyIncomingPhonePeWebhook(request.headers, rawBody);

  const parsed = parseWebhookBody(rawBody);
  if (!parsed) {
    return NextResponse.json({ error: "Invalid webhook payload." }, { status: 400 });
  }

  const eventLog = await recordWebhookEventIdempotent({
    idempotencyKey: `${parsed.idempotencyKey}:${verification.verified ? "v" : "u"}`,
    providerOrderId: parsed.providerOrderId,
    merchantReferenceId: parsed.merchantReferenceId,
    eventType: parsed.eventType,
    signatureVerified: verification.verified,
    payload: {
      authMode: verification.mode,
      verified: verification.verified,
      body: parsed.rawObject,
    },
  });

  if (!verification.verified) {
    return NextResponse.json(
      { error: verification.reason || "Invalid webhook signature." },
      { status: 401 }
    );
  }

  if (eventLog.duplicate) {
    return NextResponse.json({ ok: true, duplicate: true });
  }

  if (!parsed.merchantReferenceId || !parsed.mappedStatus) {
    return NextResponse.json({ ok: true, ignored: true });
  }

  let finalStatus: PaymentStatus = parsed.mappedStatus;
  let finalTxnId = parsed.transactionId;
  let finalOrderId = parsed.providerOrderId;

  // In live PhonePe API mode, verify Paid transitions directly with PhonePe Status API
  if (getPhonePeMode() === "api" && finalStatus === "paid") {
    const statusCheck = await verifyPhonePeTransactionStatus(parsed.merchantReferenceId);
    if (!statusCheck || !statusCheck.verified) {
      return NextResponse.json(
        { error: "PhonePe Status API confirmation failed for paid transition." },
        { status: 409 }
      );
    }
    finalStatus = statusCheck.paymentStatus;
    finalTxnId = statusCheck.transactionId || finalTxnId;
    finalOrderId = statusCheck.providerOrderId || finalOrderId;
  }

  if (finalStatus === "paid" && !finalTxnId) {
    return NextResponse.json(
      { error: "Cannot mark Paid without a verified PhonePe transaction ID." },
      { status: 422 }
    );
  }

  await applyVerifiedPaymentTransition({
    merchantReferenceId: parsed.merchantReferenceId,
    newStatus: finalStatus,
    providerOrderId: finalOrderId,
    transactionId: finalTxnId,
    metadata: {
      webhookEventId: eventLog.eventId,
      eventType: parsed.eventType,
    },
  });

  if (finalStatus === "paid") {
    await triggerRacePassForMerchantRef(parsed.merchantReferenceId);
  }

  return NextResponse.json({ ok: true, status: finalStatus });
}
