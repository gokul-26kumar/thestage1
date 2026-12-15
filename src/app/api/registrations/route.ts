import { NextResponse } from "next/server";
import {
  applyVerifiedPaymentTransition,
  buildPublicStatusDto,
  CapacityExceededError,
  createRegistrationRecord,
  getRemainingCapacitySummary,
} from "@/lib/data/repository";
import { createPhonePePaymentLink } from "@/lib/phonepe/client";
import { getQrPaymentConfig, resolveQrPaymentForPackage } from "@/lib/qr-payment";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { verifyTurnstileToken } from "@/lib/security/turnstile";
import { registrationSchema } from "@/lib/validation/registration";

export async function GET() {
  try {
    const capacity = await getRemainingCapacitySummary();
    return NextResponse.json(capacity);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load registration capacity." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const clientIp = getClientIp(request.headers);
  const limit = checkRateLimit(`register:${clientIp}`, 10, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many registration attempts. Please wait a minute and try again." },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = registrationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Please review the highlighted registration fields.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const turnstile = await verifyTurnstileToken(parsed.data.turnstileToken, clientIp);
  if (!turnstile.success) {
    return NextResponse.json(
      { error: turnstile.error || "Bot verification failed." },
      { status: 400 }
    );
  }

  try {
    const created = await createRegistrationRecord(parsed.data);

    const linkResult = await createPhonePePaymentLink({
      registrationId: created.participant.registration_id,
      merchantReferenceId: created.paymentAttempt.merchant_reference_id,
      amountPaise: created.participant.amount,
      fullName: created.participant.full_name,
      mobile: created.participant.mobile,
      email: created.participant.email,
      statusUrl: created.statusUrl,
    });

    let finalParticipant = created.participant;
    let finalAttempt = created.paymentAttempt;

    if (
      linkResult.paymentStatus !== created.paymentAttempt.payment_status ||
      linkResult.paymentLink ||
      linkResult.providerOrderId
    ) {
      const synced = await applyVerifiedPaymentTransition({
        merchantReferenceId: created.paymentAttempt.merchant_reference_id,
        newStatus: linkResult.paymentStatus,
        providerOrderId: linkResult.providerOrderId,
        paymentLink: linkResult.paymentLink,
        metadata: linkResult.metadata,
      });

      if (synced.attempt) {
        finalAttempt = synced.attempt;
        finalParticipant = {
          ...created.participant,
          payment_status: synced.attempt.payment_status,
          updated_at: synced.attempt.updated_at,
        };
      }
    }

    const dto = buildPublicStatusDto(finalParticipant, finalAttempt);
    const qrConfig =
      linkResult.mode === "qr" ? await getQrPaymentConfig() : null;
    const qrPayment = qrConfig
      ? resolveQrPaymentForPackage(
          qrConfig,
          finalParticipant.package,
          finalParticipant.registration_id
        )
      : null;

    return NextResponse.json(
      {
        mode: linkResult.mode,
        redirectUrl: dto.paymentLink,
        registration: dto,
        qrPayment,
        cashfree: dto.cashfreeSession ?? null,
        gatewayError:
          linkResult.mode === "cashfree" && !dto.cashfreeSession
            ? ((linkResult.metadata.error as string | undefined) || "Cashfree checkout initialization failed.")
            : linkResult.mode === "payu" && !dto.paymentLink
            ? ((linkResult.metadata.error as string | undefined) || "PayU payment link initialization failed.")
            : null,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof CapacityExceededError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Registration failed. Please try again." },
      { status: 500 }
    );
  }
}
