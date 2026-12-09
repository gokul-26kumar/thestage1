import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin/admin-shell";
import { StatusBadge } from "@/components/status-badge";
import { formatInrFromPaise, PACKAGES } from "@/lib/constants";
import {
  getDashboardKpis,
  listParticipants,
  listRecentAuditLogs,
} from "@/lib/data/repository";
import { getStorageMode } from "@/lib/env";
import { requireAdminSession } from "@/lib/security/admin-guard";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const admin = await requireAdminSession();
  if (!admin) {
    redirect("/admin/login");
  }

  const [kpis, recentParticipants, auditLogs] = await Promise.all([
    getDashboardKpis(),
    listParticipants({
      search: "",
      packageId: "all",
      tshirtSize: "all",
      paymentStatus: "all",
      dateFrom: "",
      dateTo: "",
      page: 1,
      pageSize: 8,
    }),
    listRecentAuditLogs(8),
  ]);

  const cards = [
    {
      label: "Total Registrations",
      value: kpis.totalRegistrations.toLocaleString("en-IN"),
      hint: "All submitted registrations",
    },
    {
      label: "Paid Registrations",
      value: kpis.paidRegistrations.toLocaleString("en-IN"),
      hint: "Verified successful payments",
    },
    {
      label: "Pending Payments",
      value: kpis.pendingPayments.toLocaleString("en-IN"),
      hint: "Awaiting payment / link",
    },
    {
      label: "Failed / Expired",
      value: kpis.failedPayments.toLocaleString("en-IN"),
      hint: "Failed or expired attempts",
    },
    {
      label: "Total Revenue",
      value: formatInrFromPaise(kpis.totalRevenuePaise),
      hint: "Verified Paid collections",
    },
    {
      label: "Remaining Capacity",
      value: `${kpis.remainingCapacity.toLocaleString("en-IN")} / ${kpis.maxCapacity.toLocaleString("en-IN")}`,
      hint: "Available spots",
    },
  ];

  return (
    <AdminShell
      adminEmail={admin.email}
      title="Dashboard Overview"
      subtitle="Live registration capacity, verified revenue, and automatic data retention (auto-deletes after February 20, 2027)."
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
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((card) => (
          <div
            key={card.label}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              {card.label}
            </p>
            <p className="mt-2 text-2xl font-extrabold text-slate-900">{card.value}</p>
            <p className="mt-1 text-xs text-slate-500">{card.hint}</p>
          </div>
        ))}
      </section>

      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Recent Registrations</h2>
            <Link
              href="/admin/participants"
              className="text-xs font-semibold text-indigo-600 hover:underline"
            >
              Manage all participants →
            </Link>
          </div>

          {recentParticipants.items.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">
              No registrations recorded yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-3 font-semibold">Reg ID</th>
                    <th className="py-2 pr-3 font-semibold">Name</th>
                    <th className="py-2 pr-3 font-semibold">Package</th>
                    <th className="py-2 pr-3 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentParticipants.items.map((p) => (
                    <tr key={p.participant_id}>
                      <td className="py-2.5 pr-3 font-mono font-semibold text-slate-800">
                        {p.registration_id}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-800">{p.full_name}</td>
                      <td className="py-2.5 pr-3 text-slate-600">
                        {PACKAGES[p.package].label} (₹{PACKAGES[p.package].amountInr})
                      </td>
                      <td className="py-2.5 pr-3">
                        <StatusBadge status={p.payment_status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Admin Audit Trail</h2>
            <Link
              href="/admin/payments"
              className="text-xs font-semibold text-indigo-600 hover:underline"
            >
              Payments →
            </Link>
          </div>
          {auditLogs.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">
              No administrative actions logged yet.
            </p>
          ) : (
            <ul className="space-y-3">
              {auditLogs.map((log) => (
                <li
                  key={log.audit_id}
                  className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs"
                >
                  <p className="font-semibold text-slate-800">{log.action}</p>
                  {log.reason && <p className="mt-0.5 text-slate-600">{log.reason}</p>}
                  <p className="mt-1 text-[11px] text-slate-400">
                    {log.admin_email} • {new Date(log.created_at).toLocaleString("en-IN")}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </AdminShell>
  );
}
