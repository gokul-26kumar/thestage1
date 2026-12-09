import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin/admin-shell";
import { PaymentsConsole } from "@/components/admin/payments-console";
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
      subtitle="Track PhonePe references, export Bulk Payment Links CSVs, and reconcile transactions."
    >
      <PaymentsConsole />
    </AdminShell>
  );
}
