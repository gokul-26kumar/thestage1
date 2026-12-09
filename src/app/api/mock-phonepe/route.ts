import { NextResponse } from "next/server";
import { z } from "zod";
import {
  applyVerifiedPaymentTransition,
  getPaymentAttemptByMerchantRef,
  recordWebhookEventIdempotent,
} from "@/lib/data/repository";
import { getPhonePeMode } from "@/lib/env";

const mockPaymentSchema = z.object({
  merchantReferenceId: z.string().trim().min(4),
  outcome: z.enum(["paid", "failed", "expired"]),
});

export async function POST(request: Request) {
  if (getPhonePeMode() !== "mock" || process.env.NODE_ENV === "production") {
    return NextResponse.json(
      { error: "Mock PhonePe simulator is disabled outside mock/development mode." },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = mockPaymentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid simulator request." }, { status: 400 });
  }

  const attempt = await getPaymentAttemptByMerchantRef(parsed.data.merchantReferenceId);
  if (!attempt) {
    return NextResponse.json({ error: "Payment attempt not found." }, { status: 404 });
  }

  const mockTxnId =
    parsed.data.outcome === "paid"
      ? `MOCKTXN-${Date.now().toString(36).toUpperCase()}`
      : null;

  await recordWebhookEventIdempotent({
    idempotencyKey: `mock:${parsed.data.merchantReferenceId}:${parsed.data.outcome}:${Date.now()}`,
    providerOrderId: attempt.provider_order_id ?? `MOCK-PP-${attempt.merchant_reference_id}`,
    merchantReferenceId: attempt.merchant_reference_id,
    eventType: `MOCK_${parsed.data.outcome.toUpperCase()}`,
    signatureVerified: true,
    payload: { simulated: true, outcome: parsed.data.outcome, transactionId: mockTxnId },
  });

  await applyVerifiedPaymentTransition({
    merchantReferenceId: parsed.data.merchantReferenceId,
    newStatus: parsed.data.outcome,
    transactionId: mockTxnId,
    metadata: { simulatedAt: new Date().toISOString() },
  });

  return NextResponse.json({
    ok: true,
    status: parsed.data.outcome,
    transactionId: mockTxnId,
  });
}
