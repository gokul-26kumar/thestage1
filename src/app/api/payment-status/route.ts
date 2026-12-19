import { NextResponse } from "next/server";
import {
  applyVerifiedPaymentTransition,
  lookupPublicStatus,
} from "@/lib/data/repository";
import { getPhonePeMode } from "@/lib/env";
import { ensureActiveRetryPaymentForRegistration } from "@/lib/payments/retry-order";
import { verifyPhonePeTransactionStatus } from "@/lib/phonepe/client";
import { getQrPaymentConfig, resolveQrPaymentForPackage } from "@/lib/qr-payment";
import { triggerRacePassOnVerifiedPayment } from "@/lib/race-pass/service";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { verifyStatusToken } from "@/lib/security/status-token";
import { statusLookupSchema } from "@/lib/validation/registration";

export async function GET(request: Request) {
  const clientIp = getClientIp(request.headers);
  const limit = checkRateLimit(`status:${clientIp}`, 30, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many status requests. Please wait briefly." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
    );
  }

  const { searchParams } = new URL(request.url);
  const parsed = statusLookupSchema.safeParse({
    registrationId: searchParams.get("ref") ?? "",
    mobile: searchParams.get("mobile") ?? undefined,
    token: searchParams.get("token") ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Provide a valid Registration ID and either your 10-digit mobile number or status link.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const validToken = parsed.data.token
    ? verifyStatusToken(parsed.data.registrationId, parsed.data.token)
    : false;

  if (!validToken && !parsed.data.mobile) {
    return NextResponse.json(
      { error: "Status token is invalid or missing. Please verify using your registered mobile number." },
      { status: 403 }
    );
  }

  let statusDto = await lookupPublicStatus({
    registrationId: parsed.data.registrationId,
    mobile: parsed.data.mobile,
    validToken,
  });

  if (!statusDto) {
    return NextResponse.json(
      { error: "No matching registration found for the provided details." },
      { status: 404 }
    );
  }

  // In live Cashfree or PhonePe API mode, verify latest status server-side for non-terminal states
  if (
    statusDto.merchantReferenceId &&
    ["pending", "link_generated", "link_sent", "processing", "failed"].includes(
      statusDto.paymentStatus
    )
  ) {
    const liveStatus = await verifyPhonePeTransactionStatus(statusDto.merchantReferenceId);
    if (liveStatus && liveStatus.paymentStatus !== statusDto.paymentStatus) {
      if (liveStatus.paymentStatus !== "paid" || (liveStatus.verified && liveStatus.transactionId)) {
        await applyVerifiedPaymentTransition({
          merchantReferenceId: statusDto.merchantReferenceId,
          newStatus: liveStatus.paymentStatus,
          providerOrderId: liveStatus.providerOrderId,
          transactionId: liveStatus.transactionId,
          metadata: { syncedViaStatusLookup: true },
        });
        const refreshed = await lookupPublicStatus({
          registrationId: parsed.data.registrationId,
          mobile: parsed.data.mobile,
          validToken,
        });
        if (refreshed) statusDto = refreshed;
      }
    }
  }

  if (
    getPhonePeMode() === "cashfree" &&
    ["failed", "expired", "pending"].includes(statusDto.paymentStatus) &&
    !statusDto.cashfreeSession
  ) {
    try {
      await ensureActiveRetryPaymentForRegistration({
        registrationId: statusDto.registrationId,
      });
      const refreshed = await lookupPublicStatus({
        registrationId: parsed.data.registrationId,
        mobile: parsed.data.mobile,
        validToken,
      });
      if (refreshed) statusDto = refreshed;
    } catch {
      // Non-fatal fallback; keep existing status DTO
    }
  }

  if (statusDto.paymentStatus === "paid") {
    await triggerRacePassOnVerifiedPayment(statusDto.registrationId);
    statusDto = { ...statusDto, racePassGenerated: true };
  }

  const qrPayment =
    getPhonePeMode() === "qr"
      ? resolveQrPaymentForPackage(
          await getQrPaymentConfig(),
          statusDto.packageId,
          statusDto.registrationId
        )
      : null;

  return NextResponse.json({ registration: statusDto, qrPayment });
}
