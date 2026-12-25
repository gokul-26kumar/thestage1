import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin/admin-shell";
import { DashboardOverviewClient } from "@/components/admin/dashboard-overview-client";
import { loadDashboardSnapshot } from "@/lib/admin/dashboard-snapshot";
import { getStorageMode } from "@/lib/env";
import { requireAdminSession } from "@/lib/security/admin-guard";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const admin = await requireAdminSession();
  if (!admin) {
    redirect("/admin/login");
  }

  const snapshot = await loadDashboardSnapshot();

  return (
    <AdminShell
      adminEmail={admin.email}
      title="Dashboard Overview"
      subtitle="Live registration capacity, Cashfree Production payments, Race Pass issuance, kit sizing, and February 20, 2027 retention."
      badgeCounts={{
        pendingProofs: snapshot.pendingVerifications.length,
        unsentFollowUps: snapshot.failedFollowUps.filter(
          (f) => typeof f.raw_metadata?.retryEmailSentAt !== "string"
        ).length,
      }}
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

      <DashboardOverviewClient initialData={snapshot} />
    </AdminShell>
  );
}
