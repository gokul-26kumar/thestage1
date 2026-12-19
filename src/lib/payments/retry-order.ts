import { getAppUrl, getPhonePeMode } from "@/lib/env";
import {
  applyVerifiedPaymentTransition,
  createRetryPaymentAttempt,
  getParticipantWithLatestAttemptByRegId,
  updateAttemptMetadata,
} from "@/lib/data/repository";
import { createPhonePePaymentLink } from "@/lib/phonepe/client";
import { createStatusToken } from "@/lib/security/status-token";
import type { ParticipantRecord, PaymentAttemptRecord } from "@/lib/types";

export async function ensureActiveRetryPaymentForRegistration(params: {
  registrationId: string;
  forceNewAttempt?: boolean;
  sharedViaChannel?: string;
}): Promise<{
  participant: ParticipantRecord;
  attempt: PaymentAttemptRecord | null;
  statusUrl: string;
  checkoutCreated: boolean;
  gatewayError?: string;
} | null> {
  const record = await getParticipantWithLatestAttemptByRegId(params.registrationId);
  if (!record) return null;

  const { participant, attemptCount } = record;
  let attempt = record.latestAttempt;

  const token = createStatusToken(participant.registration_id);
  const statusUrl = `${getAppUrl()}/payment/status?ref=${encodeURIComponent(
    participant.registration_id
  )}&token=${encodeURIComponent(token)}`;

  if (participant.payment_status === "paid" || participant.payment_status === "refunded") {
    return {
      participant,
      attempt,
      statusUrl,
      checkoutCreated: false,
    };
  }

  const mode = getPhonePeMode();
  const isGatewayMode = mode === "cashfree" || mode === "payu" || mode === "api";
  const rawMeta = attempt?.raw_metadata ?? {};
  const hasCashfreeSession =
    rawMeta.gateway === "cashfree" &&
    typeof rawMeta.paymentSessionId === "string" &&
    Boolean(rawMeta.paymentSessionId.trim());
  const hasExternalLink = Boolean(attempt?.payment_link);

  const needsNewOrder =
    isGatewayMode &&
    (params.forceNewAttempt ||
      !attempt ||
      attempt.payment_status === "failed" ||
      attempt.payment_status === "expired" ||
      attempt.payment_status === "pending" ||
      (mode === "cashfree" && !hasCashfreeSession) ||
      ((mode === "payu" || mode === "api") && !hasExternalLink));

  let checkoutCreated = false;
  let gatewayError: string | undefined;

  if (needsNewOrder) {
    const newAttempt = await createRetryPaymentAttempt({
      participantId: participant.participant_id,
      registrationId: participant.registration_id,
      amount: participant.amount,
      source: "api",
      attemptNumber: Math.max(attemptCount + 1, 2),
      metadata: {
        retryInitiatedAt: new Date().toISOString(),
        retryTrigger: params.sharedViaChannel ? `admin_share_${params.sharedViaChannel}` : "runner_retry",
      },
    });

    const linkResult = await createPhonePePaymentLink({
      registrationId: participant.registration_id,
      merchantReferenceId: newAttempt.merchant_reference_id,
      amountPaise: participant.amount,
      fullName: participant.full_name,
      mobile: participant.mobile,
      email: participant.email,
      statusUrl,
    });

    if (typeof linkResult.metadata?.cashfreeError === "string") {
      gatewayError = linkResult.metadata.cashfreeError;
    } else if (typeof linkResult.metadata?.payuError === "string") {
      gatewayError = linkResult.metadata.payuError;
    }

    const nextStatus = params.sharedViaChannel && linkResult.paymentStatus === "link_generated"
      ? "link_sent"
      : linkResult.paymentStatus;

    const synced = await applyVerifiedPaymentTransition({
      merchantReferenceId: newAttempt.merchant_reference_id,
      newStatus: nextStatus,
      providerOrderId: linkResult.providerOrderId,
      paymentLink: linkResult.paymentLink,
      metadata: {
        ...linkResult.metadata,
        ...(params.sharedViaChannel
          ? {
              lastSharedChannel: params.sharedViaChannel,
              lastSharedAt: new Date().toISOString(),
            }
          : {}),
      },
    });

    attempt = synced.attempt ?? newAttempt;
    checkoutCreated = linkResult.paymentStatus === "link_generated";
  } else if (attempt && params.sharedViaChannel) {
    const nextStatus =
      attempt.payment_status === "link_generated" ? "link_sent" : attempt.payment_status;
    if (nextStatus !== attempt.payment_status) {
      const synced = await applyVerifiedPaymentTransition({
        merchantReferenceId: attempt.merchant_reference_id,
        newStatus: nextStatus,
        metadata: {
          lastSharedChannel: params.sharedViaChannel,
          lastSharedAt: new Date().toISOString(),
        },
      });
      attempt = synced.attempt ?? attempt;
    } else {
      attempt =
        (await updateAttemptMetadata(attempt.merchant_reference_id, {
          lastSharedChannel: params.sharedViaChannel,
          lastSharedAt: new Date().toISOString(),
        })) ?? attempt;
    }
  }

  return {
    participant,
    attempt,
    statusUrl,
    checkoutCreated,
    gatewayError,
  };
}
