import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin/admin-shell";
import { PaymentsConsole } from "@/components/admin/payments-console";
import { getCashfreeCredentials, getPhonePeMode } from "@/lib/env";
import { requireAdminSession } from "@/lib/security/admin-guard";

export const dynamic = "force-dynamic";

export default async function AdminPaymentsPage() {
  const admin = await requireAdminSession();
  if (!admin) {
    redirect("/admin/login");
  }

  return (
    <AdminShell
      adminEmail={admin.email}
      title="Payments & Reconciliation"
      subtitle="Track Cashfree & UPI transactions, verify live status, review payment proofs, and issue Race Passes."
    >
      <PaymentsConsole
        paymentMode={getPhonePeMode()}
        cashfreeEnv={getCashfreeCredentials()?.env ?? null}
      />
    </AdminShell>
  );
}
