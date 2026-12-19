import { NextResponse } from "next/server";
import {
  getDashboardKpis,
  listFollowUpPaymentAttempts,
  listPaidParticipantsForReminders,
  listPaymentAttempts,
  listRecentAuditLogs,
} from "@/lib/data/repository";
import { getCashfreeCredentials, getPhonePeMode } from "@/lib/env";
import { getAutomatedChannelConfigStatus } from "@/lib/notifications/dispatch";
import { requireAdminSession } from "@/lib/security/admin-guard";

export async function GET() {
  const admin = await requireAdminSession();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const [
      kpis,
      auditLogs,
      pendingVerifications,
      recentPayments,
      failedFollowUps,
      paidParticipants,
    ] = await Promise.all([
      getDashboardKpis(),
      listRecentAuditLogs(15),
      listPaymentAttempts({ status: "processing", limit: 30 }),
      listPaymentAttempts({ status: "all", limit: 15 }),
      listFollowUpPaymentAttempts(40),
      listPaidParticipantsForReminders(),
    ]);
    return NextResponse.json({
      kpis,
      auditLogs,
      pendingVerifications,
      recentPayments,
      failedFollowUps,
      paidParticipants,
      channelStatus: getAutomatedChannelConfigStatus(),
      paymentMode: getPhonePeMode(),
      cashfreeEnv: getCashfreeCredentials()?.env ?? null,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load dashboard metrics." },
      { status: 500 }
    );
  }
}
