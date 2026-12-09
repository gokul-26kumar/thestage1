import { PAYMENT_STATUS_LABELS, type PaymentStatus } from "@/lib/constants";

const STATUS_STYLES: Record<PaymentStatus, string> = {
  pending: "bg-amber-50 text-amber-800 border-amber-200",
  link_generated: "bg-sky-50 text-sky-800 border-sky-200",
  link_sent: "bg-indigo-50 text-indigo-800 border-indigo-200",
  processing: "bg-violet-50 text-violet-800 border-violet-200",
  paid: "bg-emerald-50 text-emerald-800 border-emerald-200",
  failed: "bg-rose-50 text-rose-800 border-rose-200",
  expired: "bg-slate-100 text-slate-700 border-slate-300",
  refunded: "bg-orange-50 text-orange-800 border-orange-200",
};

export function StatusBadge({ status }: { status: PaymentStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLES[status]}`}
    >
      {PAYMENT_STATUS_LABELS[status]}
    </span>
  );
}
