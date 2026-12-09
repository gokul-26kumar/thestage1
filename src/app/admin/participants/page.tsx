import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin/admin-shell";
import { ParticipantsConsole } from "@/components/admin/participants-console";
import { requireAdminSession } from "@/lib/security/admin-guard";

export const dynamic = "force-dynamic";

export default async function AdminParticipantsPage() {
  const admin = await requireAdminSession();
  if (!admin) {
    redirect("/admin/login");
  }

  return (
    <AdminShell
      adminEmail={admin.email}
      title="Participants"
      subtitle="Search, filter, inspect details, and export participant records to CSV."
    >
      <ParticipantsConsole />
    </AdminShell>
  );
}
