import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin/admin-shell";
import { DashboardOverviewClient } from "@/components/admin/dashboard-overview-client";
import {
  getDashboardKpis,
  listFollowUpPaymentAttempts,
  listPaidParticipantsForReminders,
  listPaymentAttempts,
  listRecentAuditLogs,
} from "@/lib/data/repository";
import { getCashfreeCredentials, getPhonePeMode, getStorageMode } from "@/lib/env";
import { getAutomatedChannelConfigStatus } from "@/lib/notifications/dispatch";
import { requireAdminSession } from "@/lib/security/admin-guard";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const admin = await requireAdminSession();
  if (!admin) {
    redirect("/admin/login");
  }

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

  const paymentMode = getPhonePeMode();
  const cashfreeEnv = getCashfreeCredentials()?.env ?? null;
  const channelStatus = getAutomatedChannelConfigStatus();

  return (
    <AdminShell
      adminEmail={admin.email}
      title="Dashboard Overview"
      subtitle="Live registration capacity, Cashfree Production payments, Race Pass issuance, verified revenue, and February 20, 2027 retention."
    >
      {getStorageMode() === "memory" && (
        <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <strong>Temporary In-Memory Mode:</strong> Supabase environment variables are not
          configured yet. Add <code>NEXT_PUBLIC_SUPABASE_URL</code>,{" "}
          <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> (or <code>ANON_KEY</code>), and{" "}
          <code>SUPABASE_SECRET_KEY</code> (or <code>SERVICE_ROLE_KEY</code>) for persistent
          database storage.
        </div>
      )}

      <DashboardOverviewClient
        initialData={{
          kpis,
          auditLogs,
          pendingVerifications,
          recentPayments,
          failedFollowUps,
          paidParticipants,
          channelStatus,
          paymentMode,
          cashfreeEnv,
        }}
      />
    </AdminShell>
  );
}
