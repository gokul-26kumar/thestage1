import { NextResponse } from "next/server";
import {
  getDashboardKpis,
  listPaymentAttempts,
  listRecentAuditLogs,
} from "@/lib/data/repository";
import { getCashfreeCredentials, getPhonePeMode } from "@/lib/env";
import { requireAdminSession } from "@/lib/security/admin-guard";

export async function GET() {
  const admin = await requireAdminSession();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const [kpis, auditLogs, pendingVerifications, recentPayments] = await Promise.all([
      getDashboardKpis(),
      listRecentAuditLogs(15),
      listPaymentAttempts({ status: "processing", limit: 30 }),
      listPaymentAttempts({ status: "all", limit: 10 }),
    ]);
    return NextResponse.json({
      kpis,
      auditLogs,
      pendingVerifications,
      recentPayments,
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
