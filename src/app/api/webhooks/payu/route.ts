import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import type { PaymentStatus } from "@/lib/constants";
import {
  applyVerifiedPaymentTransition,
  recordWebhookEventIdempotent,
  resolveMerchantReferenceId,
} from "@/lib/data/repository";
import { getPayuCredentials, getPhonePeMode } from "@/lib/env";
import { verifyPayuPaymentLinkStatus } from "@/lib/payu/client";
import { triggerRacePassForMerchantRef } from "@/lib/race-pass/service";
import {
  safeJsonParse,
  safePickOwnProperty,
  stripDangerousKeys,
} from "@/lib/security/prototype-guard";

function pickString(obj: Record<string, unknown>, keys: string[]): string | null {
  for (const key of keys) {
    const val = safePickOwnProperty(obj, key);
    if (typeof val === "string" && val.trim()) return val.trim();
    if (typeof val === "number" && Number.isFinite(val)) return String(val);
  }
  return null;
}

function mapWebhookHintStatus(rawStatus: string | null, eventType: string): PaymentStatus | null {
  const s = (rawStatus || "").toLowerCase();
  const evt = eventType.toLowerCase();

  if (s === "paid" || s === "success" || s === "captured" || evt.includes("paid") || evt.includes("success")) {
    return "paid";
  }
  if (s.includes("fail") || s.includes("cancel") || s.includes("drop") || evt.includes("fail")) {
    return "failed";
  }
  if (s.includes("expire") || evt.includes("expire")) {
    return "expired";
  }
  if (s.includes("pending") || s.includes("process")) {
    return "processing";
  }
  return null;
}

export async function POST(request: Request) {
  const rawBody = await request.text();
  const contentType = (request.headers.get("content-type") || "").toLowerCase();

  let flatPayload: Record<string, unknown> = {};
  if (contentType.includes("application/x-www-form-urlencoded")) {
    flatPayload = stripDangerousKeys(
      Object.fromEntries(new URLSearchParams(rawBody).entries())
    );
  } else {
    try {
      const parsed = safeJsonParse<Record<string, unknown>>(rawBody);
      const resultObj = safePickOwnProperty(parsed, "result");
      const dataObj = safePickOwnProperty(parsed, "data");
      flatPayload =
        resultObj && typeof resultObj === "object"
          ? stripDangerousKeys({ ...parsed, ...(resultObj as Record<string, unknown>) })
          : dataObj && typeof dataObj === "object"
          ? stripDangerousKeys({ ...parsed, ...(dataObj as Record<string, unknown>) })
          : parsed;
    } catch {
      return NextResponse.json({ error: "Invalid PayU webhook payload." }, { status: 400 });
    }
  }

  const rawRef = pickString(flatPayload, [
    "invoiceNumber",
    "invoice_number",
    "merchantReferenceId",
    "txnid",
    "orderId",
  ]);
  const merchantRef = rawRef ? await resolveMerchantReferenceId(rawRef) : null;
  const eventType =
    pickString(flatPayload, ["event", "eventType", "type"]) || "PAYU_PAYMENT_LINK_WEBHOOK";
  const txIdHint = pickString(flatPayload, ["mihpayid", "transactionId", "bank_ref_num"]);
  const statusHint = pickString(flatPayload, ["paymentStatus", "status"]);

  const bodyDigest = createHash("sha256").update(rawBody).digest("hex").slice(0, 16);
  const idempotencyKey = `payu:${merchantRef || "unknown"}:${eventType}:${txIdHint || bodyDigest}`;

  // Always verify authoritatively against PayU OneAPI when configured (do not trust unverified raw webhook state)
  const creds = getPayuCredentials();
  const serverCheck =
    creds && merchantRef ? await verifyPayuPaymentLinkStatus(merchantRef) : null;

  const signatureVerified = Boolean(serverCheck);

  const eventLog = await recordWebhookEventIdempotent({
    idempotencyKey,
    providerOrderId: serverCheck?.providerOrderId || merchantRef,
    merchantReferenceId: merchantRef,
    eventType,
    signatureVerified,
    payload: {
      gateway: "payu",
      verifiedViaOneApi: signatureVerified,
      body: flatPayload,
    },
  });

  if (eventLog.duplicate) {
    return NextResponse.json({ ok: true, duplicate: true });
  }

  if (!merchantRef) {
    return NextResponse.json({ ok: true, ignored: true });
  }

  if (getPhonePeMode() === "payu" && !serverCheck) {
    return NextResponse.json(
      { error: "Unable to verify PayU payment status via OneAPI." },
      { status: 409 }
    );
  }

  const finalStatus =
    serverCheck?.paymentStatus ?? mapWebhookHintStatus(statusHint, eventType);

  if (!finalStatus) {
    return NextResponse.json({ ok: true, ignored: true });
  }

  if (finalStatus === "paid" && !serverCheck?.verified) {
    return NextResponse.json(
      { error: "PayU server-side OneAPI verification did not confirm Paid status." },
      { status: 409 }
    );
  }

  const finalTxnId = serverCheck?.transactionId || txIdHint || `PAYU-${merchantRef}`;

  await applyVerifiedPaymentTransition({
    merchantReferenceId: merchantRef,
    newStatus: finalStatus,
    providerOrderId: serverCheck?.providerOrderId || merchantRef,
    transactionId: finalStatus === "paid" ? finalTxnId : null,
    metadata: {
      gateway: "payu",
      lastWebhookEventId: eventLog.eventId,
      lastWebhookType: eventType,
      webhookSyncedAt: new Date().toISOString(),
    },
  });

  if (finalStatus === "paid") {
    await triggerRacePassForMerchantRef(merchantRef);
  }

  return NextResponse.json({ ok: true, status: finalStatus });
}
