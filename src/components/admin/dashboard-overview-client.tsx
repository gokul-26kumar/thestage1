"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  ImageIcon,
  Loader2,
  RefreshCw,
  Ticket,
  X,
  XCircle,
} from "lucide-react";
import { formatInrFromPaise, PACKAGES } from "@/lib/constants";
import type {
  AdminAuditLogRecord,
  DashboardKpis,
  PaymentAttemptWithParticipant,
} from "@/lib/types";
import { StatusBadge } from "@/components/status-badge";

interface DashboardSnapshot {
  kpis: DashboardKpis;
  auditLogs: AdminAuditLogRecord[];
  pendingVerifications: PaymentAttemptWithParticipant[];
  recentPayments: PaymentAttemptWithParticipant[];
  paymentMode?: string;
  cashfreeEnv?: "SANDBOX" | "PRODUCTION" | null;
}

function formatGatewayBadge(
  paymentMode?: string,
  cashfreeEnv?: "SANDBOX" | "PRODUCTION" | null
): string {
  if (paymentMode === "cashfree") {
    return cashfreeEnv === "PRODUCTION"
      ? "Cashfree Production (Auto Checkout & Auto Race Pass)"
      : "Cashfree Sandbox";
  }
  if (paymentMode === "payu") return "PayU Production (Payment Links)";
  if (paymentMode === "qr") return "UPI QR + Screenshot Approval";
  if (paymentMode === "api") return "PhonePe Payment Gateway";
  if (paymentMode === "bulk") return "PhonePe Bulk Payment Links";
  return "Mock / Staging Mode";
}

export function DashboardOverviewClient({
  initialData,
}: {
  initialData: DashboardSnapshot;
}) {
  const [data, setData] = useState<DashboardSnapshot>(initialData);
  const [refreshing, setRefreshing] = useState(false);
  const [actingRef, setActingRef] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [previewProof, setPreviewProof] = useState<PaymentAttemptWithParticipant | null>(
    null
  );

  const refreshDashboard = useCallback(async (quiet = false) => {
    if (!quiet) setRefreshing(true);
    try {
      const res = await fetch("/api/admin/kpis", { cache: "no-store" });
      if (!res.ok) return;
      const next = (await res.json()) as DashboardSnapshot;
      if (next.kpis) {
        setData(next);
      }
    } catch {
      // Non-blocking background refresh
    } finally {
      if (!quiet) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const id = setInterval(() => {
      void refreshDashboard(true);
    }, 10_000);
    return () => clearInterval(id);
  }, [refreshDashboard]);

  const handleQuickDecision = async (
    item: PaymentAttemptWithParticipant,
    decision: "paid" | "failed"
  ) => {
    const utr =
      typeof item.raw_metadata?.submittedUtr === "string"
        ? item.raw_metadata.submittedUtr.trim()
        : item.transaction_id?.trim() || "";

    if (decision === "paid" && !utr) {
      setError("UTR reference is missing for this submission. Update it under Payments.");
      return;
    }

    setActingRef(item.merchant_reference_id);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/payments/manual-update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          merchantReferenceId: item.merchant_reference_id,
          newStatus: decision,
          transactionId: decision === "paid" ? utr : undefined,
          reason:
            decision === "paid"
              ? `Approved UPI QR payment (${formatInrFromPaise(item.amount)}, UTR ${utr}) from Dashboard`
              : `Rejected unverified UTR (${utr || "none"}) from Dashboard`,
        }),
      });
      const json = (await res.json()) as { error?: string; racePassGenerated?: boolean };
      if (!res.ok) {
        setError(json.error || "Unable to update payment status.");
        return;
      }

      setFeedback(
        decision === "paid"
          ? `Approved ${item.participant?.registration_id || item.merchant_reference_id} (${formatInrFromPaise(item.amount)}) as Paid${
              json.racePassGenerated ? " and generated Official Race Pass." : "."
            }`
          : `Marked ${item.participant?.registration_id || item.merchant_reference_id} as Failed.`
      );
      await refreshDashboard(true);
    } catch {
      setError("Network error while updating payment status.");
    } finally {
      setActingRef(null);
    }
  };

  const {
    kpis,
    pendingVerifications,
    recentPayments,
    auditLogs,
    paymentMode,
    cashfreeEnv,
  } = data;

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
      hint:
        pendingVerifications.length > 0
          ? `${pendingVerifications.length} UTR confirmation(s) awaiting approval`
          : "Awaiting payment / UTR submission",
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
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-800">
            <CreditCard className="h-3.5 w-3.5" />
            Gateway: {formatGatewayBadge(paymentMode, cashfreeEnv)}
          </span>
          <p className="inline-flex items-center gap-2 text-xs font-medium text-slate-500">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            Live sync active (auto-refreshes every 10s)
          </p>
        </div>
        <button
          type="button"
          onClick={() => void refreshDashboard(false)}
          disabled={refreshing}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
          Refresh Now
        </button>
      </div>

      {feedback && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          {feedback}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          {error}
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

      {/* Incoming Payment Confirmations (Submitted UTRs) */}
      <section className="rounded-2xl border border-amber-200 bg-amber-50/40 p-5 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-amber-600" />
            <h2 className="text-base font-bold text-slate-900">
              Submitted Payment Confirmations ({pendingVerifications.length})
            </h2>
          </div>
          <Link
            href="/admin/payments"
            className="text-xs font-semibold text-indigo-600 hover:underline"
          >
            Open full payments console →
          </Link>
        </div>

        {pendingVerifications.length === 0 ? (
          <p className="rounded-xl border border-amber-200/70 bg-white px-4 py-4 text-center text-xs text-slate-500">
            {paymentMode === "cashfree"
              ? "No manual payment proofs waiting for review. Live Cashfree Production payments verify and issue Race Passes automatically."
              : "No UTR / screenshot payment submissions waiting for review right now. New runner submissions will appear here automatically."}
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-amber-200 bg-white">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Reg ID</th>
                  <th className="px-4 py-2.5 font-semibold">Participant</th>
                  <th className="px-4 py-2.5 font-semibold">Package & Fee</th>
                  <th className="px-4 py-2.5 font-semibold">Submitted UTR / Proof</th>
                  <th className="px-4 py-2.5 font-semibold">Submitted At</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pendingVerifications.map((item) => {
                  const utrVal =
                    typeof item.raw_metadata?.submittedUtr === "string"
                      ? item.raw_metadata.submittedUtr
                      : "—";
                  const hasShot =
                    typeof item.raw_metadata?.paymentScreenshotPath === "string" &&
                    Boolean(item.raw_metadata.paymentScreenshotPath);
                  const busy = actingRef === item.merchant_reference_id;
                  return (
                    <tr key={item.payment_id} className="hover:bg-amber-50/30">
                      <td className="px-4 py-3 font-mono font-bold text-slate-900">
                        {item.participant?.registration_id ?? item.merchant_reference_id}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">
                          {item.participant?.full_name ?? "—"}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {item.participant?.mobile ?? "—"}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {item.participant?.package
                          ? `${PACKAGES[item.participant.package].label} (${formatInrFromPaise(item.amount)})`
                          : formatInrFromPaise(item.amount)}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-mono font-bold text-indigo-700">{utrVal}</p>
                        {hasShot && (
                          <button
                            type="button"
                            onClick={() => setPreviewProof(item)}
                            className="mt-1 inline-flex items-center gap-1 rounded-md border border-sky-200 bg-sky-50 px-2 py-0.5 text-[10px] font-bold text-sky-900 hover:bg-sky-100"
                          >
                            <ImageIcon className="h-3 w-3" />
                            View Screenshot
                          </button>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-500">
                        {new Date(item.updated_at).toLocaleString("en-IN")}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleQuickDecision(item, "paid")}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                          >
                            {busy ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <CheckCircle2 className="h-3 w-3" />
                            )}
                            Approve &amp; Issue Pass
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleQuickDecision(item, "failed")}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-60"
                          >
                            <XCircle className="h-3 w-3" />
                            Reject
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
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

          {recentPayments.length === 0 ? (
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
                    <th className="py-2 pr-3 font-semibold">Txn / UTR</th>
                    <th className="py-2 pr-3 font-semibold">Status</th>
                    <th className="py-2 pr-3 text-right font-semibold">Race Pass</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentPayments.map((item) => {
                    const utr =
                      item.transaction_id ||
                      (typeof item.raw_metadata?.submittedUtr === "string"
                        ? item.raw_metadata.submittedUtr
                        : "—");
                    const regId = item.participant?.registration_id;
                    return (
                      <tr key={item.payment_id}>
                        <td className="py-2.5 pr-3 font-mono font-semibold text-slate-800">
                          {regId ?? item.merchant_reference_id}
                        </td>
                        <td className="py-2.5 pr-3 text-slate-800">
                          {item.participant?.full_name ?? "—"}
                        </td>
                        <td className="py-2.5 pr-3 text-slate-600">
                          {item.participant?.package
                            ? `${PACKAGES[item.participant.package].label} (${formatInrFromPaise(item.amount)})`
                            : formatInrFromPaise(item.amount)}
                        </td>
                        <td className="py-2.5 pr-3 font-mono text-[11px] text-slate-600">
                          {utr}
                        </td>
                        <td className="py-2.5 pr-3">
                          <StatusBadge status={item.payment_status} />
                        </td>
                        <td className="py-2.5 pr-3 text-right">
                          {item.payment_status === "paid" && regId ? (
                            <a
                              href={`/api/race-pass?ref=${encodeURIComponent(
                                regId
                              )}&format=png`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
                            >
                              <Ticket className="h-3 w-3" />
                              View Pass
                            </a>
                          ) : (
                            <span className="text-[11px] text-slate-400">Pending</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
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
      {previewProof && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4">
          <div className="w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
              <div>
                <p className="text-sm font-bold text-slate-900">
                  Payment Screenshot • {previewProof.participant?.registration_id || ""}
                </p>
                <p className="font-mono text-[11px] text-slate-500">
                  {previewProof.merchant_reference_id} • {formatInrFromPaise(previewProof.amount)}
                  {typeof previewProof.raw_metadata?.submittedUtr === "string" &&
                    ` • UTR: ${previewProof.raw_metadata.submittedUtr}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewProof(null)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="bg-slate-100 p-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/api/admin/payment-screenshot?merchantRef=${encodeURIComponent(
                  previewProof.merchant_reference_id
                )}`}
                alt={`Payment screenshot for ${previewProof.merchant_reference_id}`}
                className="mx-auto max-h-[70vh] w-full rounded-xl bg-white object-contain"
              />
            </div>
            <div className="flex items-center justify-end gap-2 border-t border-slate-100 px-5 py-3 text-xs">
              <button
                type="button"
                onClick={() => setPreviewProof(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 font-semibold text-slate-700"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = previewProof;
                  setPreviewProof(null);
                  void handleQuickDecision(target, "paid");
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700"
              >
                <Download className="h-3.5 w-3.5" />
                Approve &amp; Issue Race Pass
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
