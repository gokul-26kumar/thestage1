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
  Mail,
  RefreshCw,
  Send,
  Ticket,
  Trash2,
  UserPlus,
  X,
  XCircle,
} from "lucide-react";
import { formatInrFromPaise, PACKAGES } from "@/lib/constants";
import type {
  AdminAuditLogRecord,
  DashboardKpis,
  PaidParticipantReminderItem,
  PaymentAttemptWithParticipant,
} from "@/lib/types";
import { StatusBadge } from "@/components/status-badge";
import { CashParticipantModal } from "./cash-participant-modal";
import {
  DeleteParticipantModal,
  type DeleteParticipantTarget,
} from "./delete-participant-modal";
import { EventEstimationCalculator } from "./event-estimation-calculator";
import { EventRemindersPanel } from "./event-reminders-panel";
import {
  SharePaymentLinkModal,
  type ShareLinkTarget,
} from "./share-payment-link-modal";

interface DashboardSnapshot {
  kpis: DashboardKpis;
  auditLogs: AdminAuditLogRecord[];
  pendingVerifications: PaymentAttemptWithParticipant[];
  recentPayments: PaymentAttemptWithParticipant[];
  failedFollowUps?: PaymentAttemptWithParticipant[];
  paidParticipants?: PaidParticipantReminderItem[];
  channelStatus?: {
    emailConfigured: boolean;
    whatsappConfigured: boolean;
  };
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
  const [showCashModal, setShowCashModal] = useState(false);
  const [shareTarget, setShareTarget] = useState<ShareLinkTarget | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteParticipantTarget | null>(null);
  const [emailingKey, setEmailingKey] = useState<string | null>(null);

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
      setError("Transaction / UTR reference is missing. Update it under Payments.");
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
              ? `Approved payment (${formatInrFromPaise(item.amount)}, Ref ${utr}) from Dashboard`
              : `Rejected unverified payment (${utr || "none"}) from Dashboard`,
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

  const handleAutoEmailRetryLink = async (registrationId?: string) => {
    const key = registrationId || "bulk-email-pending";
    setEmailingKey(key);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/payments/share-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          registrationId
            ? { registrationId, channel: "auto_email" }
            : { bulk: true, onlyUnsent: true }
        ),
      });
      const json = (await res.json()) as {
        error?: string;
        bulk?: boolean;
        sentCount?: number;
        skippedCount?: number;
        rateLimited?: boolean;
        errors?: string[];
        autoSendResult?: { sent: boolean; detail?: string } | null;
      };
      if (!res.ok) {
        setError(json.error || "Unable to send payment link email.");
        return;
      }
      if (json.bulk) {
        if (json.rateLimited) {
          setError(
            `Sent ${json.sentCount ?? 0} email(s) before Hostinger SMTP hit its new-domain rate limit (451 4.7.1). Remaining unsent runners are still queued — click again after the cooldown.`
          );
        } else {
          setFeedback(
            `Emailed payment links from support@thestage1.com to ${json.sentCount ?? 0} pending runner(s) (${json.skippedCount ?? 0} skipped).`
          );
        }
      } else if (json.autoSendResult?.sent) {
        setFeedback(json.autoSendResult.detail || "Payment link email sent.");
      } else {
        setError(json.autoSendResult?.detail || "Payment link email could not be sent.");
      }
      await refreshDashboard(true);
    } catch {
      setError("Network error while sending payment link email.");
    } finally {
      setEmailingKey(null);
    }
  };

  const {
    kpis,
    pendingVerifications,
    recentPayments,
    failedFollowUps = [],
    paidParticipants = [],
    channelStatus,
    auditLogs,
    paymentMode,
    cashfreeEnv,
  } = data;

  const cards = [
    {
      label: "Total Registrations",
      value: kpis.totalRegistrations.toLocaleString("en-IN"),
      hint: "All submitted registrations",
      highlight: false,
    },
    {
      label: "Paid Registrations",
      value: kpis.paidRegistrations.toLocaleString("en-IN"),
      hint: "Verified successful payments",
      highlight: false,
    },
    {
      label: "Pending Payments",
      value: kpis.pendingPayments.toLocaleString("en-IN"),
      hint:
        pendingVerifications.length > 0
          ? `${pendingVerifications.length} proof(s) awaiting approval`
          : "Awaiting checkout / confirmation",
      highlight: false,
    },
    {
      label: "Failed / Expired",
      value: kpis.failedPayments.toLocaleString("en-IN"),
      hint: "Failed or expired attempts",
      highlight: false,
    },
    {
      label: "Remaining Capacity",
      value: `${kpis.remainingCapacity.toLocaleString("en-IN")} / ${kpis.maxCapacity.toLocaleString("en-IN")}`,
      hint: "Available runner spots",
      highlight: false,
    },
    {
      label: "Total Verified Revenue",
      value: formatInrFromPaise(kpis.totalRevenuePaise),
      hint: "Settled Paid collections",
      highlight: true,
    },
  ];

  return (
    <div className="space-y-8">
      {/* Live Gateway & Sync Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#0D0D0D] px-4 py-3.5">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#FF5656]/35 bg-[#FF5656]/15 px-3 py-1 text-xs font-bold text-[#FF5656]">
            <CreditCard className="h-3.5 w-3.5" />
            {formatGatewayBadge(paymentMode, cashfreeEnv)}
          </span>
          <p className="inline-flex items-center gap-2 font-mono text-xs text-zinc-400">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            Live sync active (10s interval)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCashModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-pink-500 to-orange-500 px-3.5 py-1.5 text-xs font-bold text-white transition hover:opacity-95"
          >
            <UserPlus className="h-3.5 w-3.5" />
            + Add Cash Runner
          </button>
          <a
            href="#event-reminders"
            className="rounded-xl border border-white/10 bg-[#161616] px-3 py-1.5 text-xs font-semibold text-zinc-300 transition hover:border-[#FF5656]/50 hover:text-white"
          >
            Reminders (Jan 8 &amp; 9) ↓
          </a>
          <a
            href="#calculator-section"
            className="rounded-xl border border-white/10 bg-[#161616] px-3 py-1.5 text-xs font-semibold text-zinc-300 transition hover:border-[#FF5656]/50 hover:text-white"
          >
            P&amp;L Calculator ↓
          </a>
          <button
            type="button"
            onClick={() => void refreshDashboard(false)}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#161616] px-3 py-1.5 text-xs font-semibold text-white transition hover:border-[#FF5656]/50 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-[#FF5656] ${refreshing ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {feedback && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          {feedback}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
          {error}
        </div>
      )}

      {/* 6 KPI Cards */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((card) => (
          <div
            key={card.label}
            className={
              card.highlight
                ? "rounded-2xl bg-gradient-to-r from-pink-500 to-orange-500 p-6 text-white shadow-lg"
                : "rounded-2xl border border-white/10 bg-[#0D0D0D] p-6"
            }
          >
            <p
              className={`font-mono text-[11px] uppercase tracking-widest ${
                card.highlight ? "text-white/90" : "text-zinc-400"
              }`}
            >
              {card.label}
            </p>
            <p
              className={`mt-2.5 text-3xl font-bold tracking-tight ${
                card.highlight ? "text-white" : "text-white"
              }`}
            >
              {card.value}
            </p>
            <p
              className={`mt-1.5 text-xs ${
                card.highlight ? "text-white/85" : "text-zinc-500"
              }`}
            >
              {card.hint}
            </p>
          </div>
        ))}
      </section>

      {/* Incoming Payment Confirmations */}
      <section className="rounded-2xl border border-white/10 bg-[#0D0D0D] p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-[#FF5656]" />
            <h2 className="text-base font-bold text-white">
              Submitted Payment Confirmations ({pendingVerifications.length})
            </h2>
          </div>
          <Link
            href="/admin/payments"
            className="text-xs font-semibold text-[#FF5656] hover:underline"
          >
            Open full payments console →
          </Link>
        </div>

        {pendingVerifications.length === 0 ? (
          <p className="rounded-xl border border-[#1E1E1E] bg-[#121212] px-4 py-4 text-center text-xs text-zinc-400">
            {paymentMode === "cashfree"
              ? "No manual payment proofs waiting for review. Live Cashfree Production payments verify and issue Race Passes automatically."
              : "No UTR / screenshot payment submissions waiting for review right now."}
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[#1E1E1E] bg-[#121212]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#1E1E1E] bg-[#161616] text-zinc-400">
                <tr>
                  <th className="px-4 py-3 font-semibold">Reg ID</th>
                  <th className="px-4 py-3 font-semibold">Participant</th>
                  <th className="px-4 py-3 font-semibold">Package &amp; Fee</th>
                  <th className="px-4 py-3 font-semibold">Submitted UTR / Proof</th>
                  <th className="px-4 py-3 font-semibold">Submitted At</th>
                  <th className="px-4 py-3 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E1E1E]">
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
                    <tr key={item.payment_id} className="hover:bg-white/[0.02]">
                      <td className="px-4 py-3 font-mono font-bold text-white">
                        {item.participant?.registration_id ?? item.merchant_reference_id}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-white">
                          {item.participant?.full_name ?? "—"}
                        </p>
                        <p className="text-[11px] text-zinc-400">
                          {item.participant?.mobile ?? "—"}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-semibold text-zinc-200">
                        {item.participant?.package
                          ? `${PACKAGES[item.participant.package].label} (${formatInrFromPaise(item.amount)})`
                          : formatInrFromPaise(item.amount)}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-mono font-bold text-[#FF5656]">{utrVal}</p>
                        {hasShot && (
                          <button
                            type="button"
                            onClick={() => setPreviewProof(item)}
                            className="mt-1 inline-flex items-center gap-1 rounded-md border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-bold text-zinc-200 hover:border-[#FF5656]/50 hover:text-white"
                          >
                            <ImageIcon className="h-3 w-3 text-[#FF5656]" />
                            View Screenshot
                          </button>
                        )}
                      </td>
                      <td className="px-4 py-3 text-zinc-400">
                        {new Date(item.updated_at).toLocaleString("en-IN")}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleQuickDecision(item, "paid")}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-500 disabled:opacity-60"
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
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/20 disabled:opacity-60"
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

      {/* Recent Registrations + Audit Trail */}
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="rounded-2xl border border-white/10 bg-[#0D0D0D] p-5 sm:p-6 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-white">Recent Registrations</h2>
            <Link
              href="/admin/participants"
              className="text-xs font-semibold text-[#FF5656] hover:underline"
            >
              Manage all participants →
            </Link>
          </div>

          {recentPayments.length === 0 ? (
            <p className="rounded-xl border border-[#1E1E1E] bg-[#121212] py-8 text-center text-xs text-zinc-500">
              No registrations recorded yet. Ready for live runners.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#1E1E1E] text-zinc-400">
                    <th className="py-2.5 pr-3 font-semibold">Reg ID</th>
                    <th className="py-2.5 pr-3 font-semibold">Name</th>
                    <th className="py-2.5 pr-3 font-semibold">Package</th>
                    <th className="py-2.5 pr-3 font-semibold">Txn / UTR</th>
                    <th className="py-2.5 pr-3 font-semibold">Status</th>
                    <th className="py-2.5 pr-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E1E1E]">
                  {recentPayments.map((item) => {
                    const utr =
                      item.transaction_id ||
                      (typeof item.raw_metadata?.submittedUtr === "string"
                        ? item.raw_metadata.submittedUtr
                        : "—");
                    const regId = item.participant?.registration_id;
                    return (
                      <tr key={item.payment_id}>
                        <td className="py-3 pr-3 font-mono font-semibold text-white">
                          {regId ?? item.merchant_reference_id}
                        </td>
                        <td className="py-3 pr-3 text-zinc-200">
                          {item.participant?.full_name ?? "—"}
                        </td>
                        <td className="py-3 pr-3 text-zinc-400">
                          {item.participant?.package
                            ? `${PACKAGES[item.participant.package].label} (${formatInrFromPaise(item.amount)})`
                            : formatInrFromPaise(item.amount)}
                        </td>
                        <td className="py-3 pr-3 font-mono text-[11px] text-zinc-400">
                          {utr}
                        </td>
                        <td className="py-3 pr-3">
                          <StatusBadge status={item.payment_status} />
                        </td>
                        <td className="py-3 pr-3 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {item.payment_status === "paid" && regId ? (
                              <a
                                href={`/api/race-pass?ref=${encodeURIComponent(
                                  regId
                                )}&format=png`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/25"
                              >
                                <Ticket className="h-3 w-3" />
                                View Pass
                              </a>
                            ) : regId && item.participant ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setShareTarget({
                                    registrationId: regId,
                                    fullName: item.participant!.full_name,
                                    mobile: item.participant!.mobile,
                                    whatsapp: item.participant!.whatsapp,
                                    email: item.participant!.email,
                                    paymentStatus: item.payment_status,
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-300 hover:bg-amber-500/25"
                              >
                                <Send className="h-3 w-3" />
                                Share Pay Link
                              </button>
                            ) : (
                              <span className="text-[11px] text-zinc-500">Pending</span>
                            )}
                            {regId && item.participant && (
                              <button
                                type="button"
                                onClick={() =>
                                  setDeleteTarget({
                                    participantId: item.participant_id,
                                    registrationId: regId,
                                    fullName: item.participant!.full_name,
                                    paymentStatus: item.payment_status,
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded-md border border-rose-500/30 bg-rose-500/10 px-2 py-1 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/25"
                                title="Remove uninterested participant"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            )}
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

        <section className="rounded-2xl border border-white/10 bg-[#0D0D0D] p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-white">Admin Audit Trail</h2>
            <Link
              href="/admin/payments"
              className="text-xs font-semibold text-[#FF5656] hover:underline"
            >
              Payments →
            </Link>
          </div>
          {auditLogs.length === 0 ? (
            <p className="rounded-xl border border-[#1E1E1E] bg-[#121212] py-8 text-center text-xs text-zinc-500">
              No administrative actions logged yet.
            </p>
          ) : (
            <ul className="space-y-3">
              {auditLogs.map((log) => (
                <li
                  key={log.audit_id}
                  className="rounded-xl border border-[#1E1E1E] bg-[#121212] p-3 text-xs"
                >
                  <p className="font-semibold text-white">{log.action}</p>
                  {log.reason && <p className="mt-0.5 text-zinc-400">{log.reason}</p>}
                  <p className="mt-1 font-mono text-[11px] text-zinc-500">
                    {log.admin_email} • {new Date(log.created_at).toLocaleString("en-IN")}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Failed / Pending Payment Follow-Up (Share Retry Link) */}
      {failedFollowUps.length > 0 && (
        <section className="rounded-2xl border border-amber-500/25 bg-[#0D0D0D] p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-white">
                Failed &amp; Unpaid Registrations ({failedFollowUps.length})
              </h2>
              <p className="mt-0.5 text-xs text-zinc-400">
                Reshare direct Cashfree payment links directly via email from support@thestage1.com, WhatsApp, or SMS.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {channelStatus?.emailConfigured && (
                <button
                  type="button"
                  disabled={emailingKey === "bulk-email-pending"}
                  onClick={() => void handleAutoEmailRetryLink()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 px-3.5 py-1.5 text-xs font-bold text-white hover:opacity-95 disabled:opacity-60"
                >
                  {emailingKey === "bulk-email-pending" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Mail className="h-3.5 w-3.5" />
                  )}
                  Auto-Email Unsent Pending (support@thestage1.com)
                </button>
              )}
              <Link
                href="/admin/payments"
                className="text-xs font-semibold text-[#FF5656] hover:underline"
              >
                View All Payments →
              </Link>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#1E1E1E] text-zinc-400">
                  <th className="py-2.5 pr-3 font-semibold">Runner &amp; Reg ID</th>
                  <th className="py-2.5 pr-3 font-semibold">Contact</th>
                  <th className="py-2.5 pr-3 font-semibold">Category</th>
                  <th className="py-2.5 pr-3 font-semibold">Status</th>
                  <th className="py-2.5 text-right font-semibold">Share Payment Link</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E1E1E]">
                {failedFollowUps.map((item) => {
                  const p = item.participant;
                  if (!p) return null;
                  return (
                    <tr key={item.payment_id} className="hover:bg-[#141414]">
                      <td className="py-3 pr-3">
                        <p className="font-semibold text-white">{p.full_name}</p>
                        <p className="font-mono text-[11px] text-zinc-400">
                          {p.registration_id}
                        </p>
                      </td>
                      <td className="py-3 pr-3">
                        <p className="font-mono text-[11px] text-zinc-300">
                          {p.whatsapp || p.mobile}
                        </p>
                        <p className="text-[11px] text-zinc-500">{p.email}</p>
                      </td>
                      <td className="py-3 pr-3 text-zinc-300">
                        {PACKAGES[p.package].distanceTag} •{" "}
                        {formatInrFromPaise(item.amount)}
                      </td>
                      <td className="py-3 pr-3">
                        <div className="flex flex-col items-start gap-1">
                          <StatusBadge status={item.payment_status} />
                          {typeof item.raw_metadata?.retryEmailSentAt === "string" && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-sky-500/30 bg-sky-500/15 px-2 py-0.5 text-[10px] font-semibold text-sky-300">
                              <Mail className="h-2.5 w-2.5" />
                              Emailed{" "}
                              {new Date(item.raw_metadata.retryEmailSentAt).toLocaleDateString(
                                "en-IN"
                              )}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          {channelStatus?.emailConfigured && (
                            <button
                              type="button"
                              disabled={emailingKey === p.registration_id}
                              onClick={() => void handleAutoEmailRetryLink(p.registration_id)}
                              className="inline-flex items-center gap-1 rounded-xl bg-sky-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-sky-500 disabled:opacity-60"
                              title="Auto-send formal payment link email from support@thestage1.com"
                            >
                              {emailingKey === p.registration_id ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Mail className="h-3 w-3" />
                              )}
                              Email Link
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              setShareTarget({
                                registrationId: p.registration_id,
                                fullName: p.full_name,
                                mobile: p.mobile,
                                whatsapp: p.whatsapp,
                                email: p.email,
                                paymentStatus: item.payment_status,
                              })
                            }
                            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3 py-1.5 text-[11px] font-bold text-black hover:bg-amber-400"
                          >
                            <Send className="h-3 w-3" />
                            WA / SMS / More
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteTarget({
                                participantId: item.participant_id,
                                registrationId: p.registration_id,
                                fullName: p.full_name,
                                paymentStatus: item.payment_status,
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-xl border border-rose-500/35 bg-rose-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/25"
                            title="Remove uninterested participant"
                          >
                            <Trash2 className="h-3 w-3" />
                            Remove
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Paid Runner Confirmation & Jan 8 / Jan 9 Event Reminders */}
      <EventRemindersPanel
        items={paidParticipants}
        channelStatus={channelStatus}
        onUpdated={() => refreshDashboard(true)}
      />

      {/* Event Budget & Revenue Estimation Calculator (#0D0D0D + #FF5656 + Gradient Highlight) */}
      <EventEstimationCalculator livePaidCount={kpis.paidRegistrations} />

      {/* Screenshot Lightbox Modal */}
      {previewProof && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-white/10 bg-[#0D0D0D] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#1E1E1E] px-5 py-3.5">
              <div>
                <p className="text-sm font-bold text-white">
                  Payment Screenshot • {previewProof.participant?.registration_id || ""}
                </p>
                <p className="font-mono text-[11px] text-zinc-400">
                  {previewProof.merchant_reference_id} • {formatInrFromPaise(previewProof.amount)}
                  {typeof previewProof.raw_metadata?.submittedUtr === "string" &&
                    ` • UTR: ${previewProof.raw_metadata.submittedUtr}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewProof(null)}
                className="rounded-lg p-1 text-zinc-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="bg-[#121212] p-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/api/admin/payment-screenshot?merchantRef=${encodeURIComponent(
                  previewProof.merchant_reference_id
                )}`}
                alt={`Payment screenshot for ${previewProof.merchant_reference_id}`}
                className="mx-auto max-h-[70vh] w-full rounded-xl bg-black object-contain"
              />
            </div>
            <div className="flex items-center justify-end gap-2 border-t border-[#1E1E1E] px-5 py-3 text-xs">
              <button
                type="button"
                onClick={() => setPreviewProof(null)}
                className="rounded-xl border border-white/15 px-4 py-2 font-semibold text-zinc-300 hover:text-white"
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
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-500"
              >
                <Download className="h-3.5 w-3.5" />
                Approve &amp; Issue Race Pass
              </button>
            </div>
          </div>
        </div>
      )}
      <CashParticipantModal
        open={showCashModal}
        onClose={() => setShowCashModal(false)}
        onCreated={() => void refreshDashboard(true)}
      />
      <SharePaymentLinkModal
        target={shareTarget}
        onClose={() => setShareTarget(null)}
        onShared={() => void refreshDashboard(true)}
      />
      <DeleteParticipantModal
        target={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onDeleted={(regId) => {
          setFeedback(`Removed participant ${regId} and updated capacity.`);
          void refreshDashboard(true);
        }}
      />
    </div>
  );
}
