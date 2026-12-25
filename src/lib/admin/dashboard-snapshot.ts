import { annotateFollowUpDuplicates } from "@/lib/admin/followups";
import {
  getDashboardKpis,
  listFollowUpPaymentAttempts,
  listPaidParticipantsForReminders,
  listPaymentAttempts,
  listRecentAuditLogs,
} from "@/lib/data/repository";
import { getCashfreeCredentials, getPhonePeMode } from "@/lib/env";
import { getAutomatedChannelConfigStatus } from "@/lib/notifications/dispatch";

export async function loadDashboardSnapshot() {
  const [
    kpis,
    auditLogs,
    pendingVerifications,
    recentPayments,
    rawFollowUps,
    paidParticipants,
  ] = await Promise.all([
    getDashboardKpis(),
    listRecentAuditLogs(15),
    listPaymentAttempts({ status: "processing", limit: 30 }),
    listPaymentAttempts({ status: "all", limit: 15 }),
    listFollowUpPaymentAttempts(60),
    listPaidParticipantsForReminders(),
  ]);

  const failedFollowUps = annotateFollowUpDuplicates(rawFollowUps, paidParticipants);
  const paidPassEmailed = paidParticipants.filter((p) =>
    Boolean(p.confirmationEmailSentAt)
  ).length;
  const retryEmailed = failedFollowUps.filter(
    (f) => typeof f.raw_metadata?.retryEmailSentAt === "string"
  ).length;

  const enrichedKpis = kpis.breakdown
    ? {
        ...kpis,
        breakdown: {
          ...kpis.breakdown,
          emailHealth: {
            paidTotal: paidParticipants.length,
            paidPassEmailed,
            retryPendingTotal: failedFollowUps.length,
            retryEmailed,
          },
        },
      }
    : kpis;

  return {
    kpis: enrichedKpis,
    auditLogs,
    pendingVerifications,
    recentPayments,
    failedFollowUps,
    paidParticipants,
    channelStatus: getAutomatedChannelConfigStatus(),
    paymentMode: getPhonePeMode(),
    cashfreeEnv: getCashfreeCredentials()?.env ?? null,
  };
}
