import type { Metadata } from "next";
import {
  applyVerifiedPaymentTransition,
  lookupPublicStatus,
} from "@/lib/data/repository";
import { getPhonePeMode } from "@/lib/env";
import { ensureActiveRetryPaymentForRegistration } from "@/lib/payments/retry-order";
import { verifyPhonePeTransactionStatus } from "@/lib/phonepe/client";
import { getQrPaymentConfig, resolveQrPaymentForPackage } from "@/lib/qr-payment";
import { triggerRacePassOnVerifiedPayment } from "@/lib/race-pass/service";
import { verifyStatusToken } from "@/lib/security/status-token";
import {
  INDIAN_PHONE_REGEX,
  normalizeIndianPhone,
} from "@/lib/validation/registration";
import { PaymentStatusClient } from "@/components/payment-status-client";
import { SiteFooter } from "@/components/site-footer";
import { SiteNavbar } from "@/components/site-navbar";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Payment & Race Pass Status | THE STAGE 1",
  description:
    "Verify your THE STAGE 1 marathon payment status and download your Official Runner Pass in PNG or PDF format.",
  alternates: {
    canonical: "/payment/status",
  },
};

export default async function PaymentStatusPage({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string; token?: string; mobile?: string }>;
}) {
  const params = await searchParams;
  const ref = (params.ref || "").trim().toUpperCase();
  const token = (params.token || "").trim();
  const rawMobile = (params.mobile || "").trim();
  const cleanMobile = rawMobile ? normalizeIndianPhone(rawMobile) : "";
  const validMobile = Boolean(cleanMobile && INDIAN_PHONE_REGEX.test(cleanMobile));
  const validToken = Boolean(ref && token && verifyStatusToken(ref, token));

  let initialStatus = null;
  if (ref && (validToken || validMobile)) {
    initialStatus = await lookupPublicStatus({
      registrationId: ref,
      mobile: validMobile ? cleanMobile : undefined,
      validToken,
    });

    if (
      initialStatus &&
      (getPhonePeMode() === "api" ||
        getPhonePeMode() === "cashfree" ||
        getPhonePeMode() === "payu") &&
      initialStatus.merchantReferenceId &&
      ["pending", "link_generated", "link_sent", "processing", "failed"].includes(
        initialStatus.paymentStatus
      )
    ) {
      const liveCheck = await verifyPhonePeTransactionStatus(
        initialStatus.merchantReferenceId
      );
      if (
        liveCheck &&
        liveCheck.paymentStatus !== initialStatus.paymentStatus &&
        (liveCheck.paymentStatus !== "paid" ||
          (liveCheck.verified && liveCheck.transactionId))
      ) {
        await applyVerifiedPaymentTransition({
          merchantReferenceId: initialStatus.merchantReferenceId,
          newStatus: liveCheck.paymentStatus,
          providerOrderId: liveCheck.providerOrderId,
          transactionId: liveCheck.transactionId,
          metadata: { syncedOnCheckoutReturn: true },
        });
        initialStatus = await lookupPublicStatus({
          registrationId: ref,
          mobile: validMobile ? cleanMobile : undefined,
          validToken,
        });
      }
    }

    if (
      initialStatus &&
      getPhonePeMode() === "cashfree" &&
      ["failed", "expired", "pending"].includes(initialStatus.paymentStatus) &&
      !initialStatus.cashfreeSession
    ) {
      try {
        await ensureActiveRetryPaymentForRegistration({
          registrationId: initialStatus.registrationId,
        });
        initialStatus = await lookupPublicStatus({
          registrationId: ref,
          mobile: validMobile ? cleanMobile : undefined,
          validToken,
        });
      } catch {
        // Non-fatal fallback
      }
    }

    if (initialStatus && initialStatus.paymentStatus === "paid") {
      await triggerRacePassOnVerifiedPayment(initialStatus.registrationId);
      initialStatus = { ...initialStatus, racePassGenerated: true };
    }
  }

  const phonePeMode = getPhonePeMode();
  const initialQrPayment =
    initialStatus && phonePeMode === "qr"
      ? resolveQrPaymentForPackage(
          await getQrPaymentConfig(),
          initialStatus.packageId,
          initialStatus.registrationId
        )
      : null;

  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#0C2D48]">
      <SiteNavbar />

      <main className="px-4 py-8 sm:px-6 lg:py-12">
        <div className="mx-auto max-w-2xl">
          <header className="mb-6">
            <span className="inline-flex items-center rounded-full bg-[#E0F2FE] px-3 py-1 text-xs font-bold text-[#0C2D48]">
              THE STAGE 1 • Race Pass & Payment Verification
            </span>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[#0C2D48]">
              Payment & Race Pass Status
            </h1>
          </header>

          <PaymentStatusClient
            initialStatus={initialStatus}
            initialQrPayment={initialQrPayment}
            initialRef={ref}
            initialMobile={cleanMobile}
            initialToken={token}
            isQrMode={phonePeMode === "qr"}
            isCashfreeMode={phonePeMode === "cashfree"}
            isPayuMode={phonePeMode === "payu"}
            isMockMode={phonePeMode === "mock" && process.env.NODE_ENV !== "production"}
          />
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
