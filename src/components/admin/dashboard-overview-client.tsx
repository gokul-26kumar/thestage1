"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Activity,
  BellRing,
  Calculator,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  ImageIcon,
  Loader2,
  MailCheck,
  Pause,
  Play,
  RefreshCw,
  Send,
  Shirt,
  Ticket,
  Trash2,
  UserPlus,
  X,
  XCircle,
} from "lucide-react";
import { formatInrFromPaise, PACKAGES, TSHIRT_SIZES } from "@/lib/constants";
import type {
  AdminAuditLogRecord,
  DashboardKpis,
  PaidParticipantReminderItem,
  PaymentAttemptWithParticipant,
} from "@/lib/types";
import { StatusBadge } from "@/components/status-badge";
import { useAdminUi } from "./admin-ui-context";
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
import { UnpaidFollowUpsPanel } from "./unpaid-followups-panel";

type DashboardTab = "operations" | "followups" | "reminders" | "planner";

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

function parseTab(raw: string | null): DashboardTab {
  if (raw === "followups" || raw === "reminders" || raw === "planner") return raw;
  return "operations";
}

export function DashboardOverviewClient({
  initialData,
}: {
  initialData: DashboardSnapshot;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { pushToast, openRunnerDrawer, drawerTargetId, drawerRevision } = useAdminUi();

  const [data, setData] = useState<DashboardSnapshot>(initialData);
  const [activeTab, setActiveTab] = useState<DashboardTab>(() =>
    parseTab(searchParams.get("tab"))
  );
  const [liveSyncEnabled, setLiveSyncEnabled] = useState(true);
  const [hasActiveSelection, setHasActiveSelection] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>(() =>
    new Date().toLocaleTimeString("en-IN")
  );
  const [refreshing, setRefreshing] = useState(false);
  const [actingRef, setActingRef] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [previewProof, setPreviewProof] = useState<PaymentAttemptWithParticipant | null>(
    null
  );
  const [showCashModal, setShowCashModal] = useState(false);
  const [shareTarget, setShareTarget] = useState<ShareLinkTarget | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteParticipantTarget | null>(null);
  const [emailingKey, setEmailingKey] = useState<string | null>(null);

  const selectTab = (next: DashboardTab) => {
    setActiveTab(next);
    const params = new URLSearchParams(searchParams.toString());
    if (next === "operations") {
      params.delete("tab");
    } else {
      params.set("tab", next);
    }
    const qs = params.toString();
    router.replace(qs ? `/admin/dashboard?${qs}` : "/admin/dashboard", {
      scroll: false,
    });
  };

  const refreshDashboard = useCallback(async (quiet = false) => {
    if (!quiet) setRefreshing(true);
    try {
      const res = await fetch("/api/admin/kpis", { cache: "no-store" });
      if (!res.ok) return;
      const next = (await res.json()) as DashboardSnapshot;
      if (next.kpis) {
        setData(next);
        setLastSyncedAt(new Date().toLocaleTimeString("en-IN"));
      }
    } catch {
      // Non-blocking background refresh
    } finally {
      if (!quiet) setRefreshing(false);
    }
  }, []);

  // Pause auto-polling while modals, runner drawer, or row selections are active
  const pollingPaused =
    !liveSyncEnabled ||
    Boolean(previewProof || showCashModal || shareTarget || deleteTarget || drawerTargetId) ||
    hasActiveSelection;

  useEffect(() => {
    if (pollingPaused) return;
    const id = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") {
        return;
      }
      void refreshDashboard(true);
    }, 10_000);
    return () => clearInterval(id);
  }, [pollingPaused, refreshDashboard]);

  useEffect(() => {
    if (drawerRevision <= 0) return;
    const t = window.setTimeout(() => void refreshDashboard(true), 0);
    return () => window.clearTimeout(t);
  }, [drawerRevision, refreshDashboard]);

  useEffect(() => {
    if (!previewProof) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPreviewProof(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [previewProof]);

  const handleQuickDecision = async (
    item: PaymentAttemptWithParticipant,
    decision: "paid" | "failed"
  ) => {
    const utr =
      typeof item.raw_metadata?.submittedUtr === "string"
        ? item.raw_metadata.submittedUtr.trim()
        : item.transaction_id?.trim() || "";

    if (decision === "paid" && !utr) {
      pushToast({
        kind: "error",
        title: "Missing UTR / reference",
        detail: "Open Payments console to set a Transaction / UTR reference first.",
      });
      return;
    }

    setActingRef(item.merchant_reference_id);
    setBannerError(null);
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
        throw new Error(json.error || "Unable to update payment status.");
      }

      const regLabel = item.participant?.registration_id || item.merchant_reference_id;
      pushToast({
        kind: "success",
        title:
          decision === "paid"
            ? `Approved ${regLabel} (${formatInrFromPaise(item.amount)})`
            : `Marked ${regLabel} as Failed`,
        detail:
          decision === "paid" && json.racePassGenerated
            ? "Official Race Pass generated and emailed."
            : undefined,
      });
      await refreshDashboard(true);
    } catch (err) {
      pushToast({
        kind: "error",
        title: "Payment update failed",
        detail: err instanceof Error ? err.message : "Network error updating status.",
      });
    } finally {
      setActingRef(null);
    }
  };

  const handleAutoEmailRetryLink = async (registrationId?: string) => {
    const key = registrationId || "bulk-email-pending";
    setEmailingKey(key);
    setBannerError(null);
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
        autoSendResult?: { sent: boolean; detail?: string } | null;
      };
      if (!res.ok) {
        throw new Error(json.error || "Unable to send payment link email.");
      }
      if (json.bulk) {
        if (json.rateLimited) {
          const msg = `Sent ${json.sentCount ?? 0} email(s) before Hostinger SMTP hit its 451 4.7.1 rate limit. Unsent runners remain queued cleanly.`;
          setBannerError(msg);
          pushToast({ kind: "error", title: "SMTP rate limit reached", detail: msg });
        } else {
          pushToast({
            kind: "success",
            title: `Emailed ${json.sentCount ?? 0} pending runner(s)`,
            detail: `${json.skippedCount ?? 0} already-emailed or paid row(s) skipped.`,
          });
        }
      } else if (json.autoSendResult?.sent) {
        pushToast({
          kind: "success",
          title: `Retry link emailed (${registrationId})`,
          detail: json.autoSendResult.detail,
        });
      } else {
        const errMsg = json.autoSendResult?.detail || "Payment link email could not be sent.";
        setBannerError(errMsg);
        pushToast({ kind: "error", title: "Email delivery paused", detail: errMsg });
      }
      await refreshDashboard(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Network error sending email.";
      setBannerError(msg);
      pushToast({ kind: "error", title: "Email send error", detail: msg });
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

  const breakdown = kpis.breakdown;
  const unsentFollowUpCount = failedFollowUps.filter(
    (f) => typeof f.raw_metadata?.retryEmailSentAt !== "string"
  ).length;
  const pendingReminderConfirmCount = paidParticipants.filter(
    (p) => !p.confirmationSentAt || !p.reminderJan8SentAt || !p.reminderJan9SentAt
  ).length;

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
      hint: breakdown
        ? `${breakdown.categoryCounts.k5Paid} (5 KM) • ${breakdown.categoryCounts.k10Paid} (10 KM)`
        : "Verified successful payments",
      highlight: false,
    },
    {
      label: "Pending Payments",
      value: kpis.pendingPayments.toLocaleString("en-IN"),
      hint:
        pendingVerifications.length > 0
          ? `${pendingVerifications.length} proof(s) awaiting approval`
          : `${unsentFollowUpCount} follow-up emails unsent`,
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

  const tabs: Array<{
    id: DashboardTab;
    label: string;
    icon: typeof Activity;
    badge?: number;
  }> = [
    {
      id: "operations",
      label: "Live Operations",
      icon: Activity,
      badge: pendingVerifications.length > 0 ? pendingVerifications.length : undefined,
    },
    {
      id: "followups",
      label: "Unpaid Follow-Ups",
      icon: Send,
      badge: failedFollowUps.length > 0 ? failedFollowUps.length : undefined,
    },
    {
      id: "reminders",
      label: "Event Reminders (Jan 8 & 9)",
      icon: BellRing,
      badge: pendingReminderConfirmCount > 0 ? pendingReminderConfirmCount : undefined,
    },
    {
      id: "planner",
      label: "Budget & Kit Planner",
      icon: Calculator,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Live Gateway & Smart Sync Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#0D0D0D] px-4 py-3.5">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#FF5656]/35 bg-[#FF5656]/15 px-3 py-1 text-xs font-bold text-[#FF5656]">
            <CreditCard className="h-3.5 w-3.5" />
            {formatGatewayBadge(paymentMode, cashfreeEnv)}
          </span>
          <button
            type="button"
            onClick={() => setLiveSyncEnabled((v) => !v)}
            className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#141414] px-3 py-1 font-mono text-[11px] text-zinc-300 transition hover:border-white/25"
            title="Toggle automatic 10-second dashboard sync"
          >
            <span
              className={`h-2 w-2 rounded-full ${
                pollingPaused ? "bg-amber-400" : "bg-emerald-400"
              }`}
            />
            {pollingPaused ? (
              <>
                <Pause className="h-3 w-3 text-amber-400" />
                Sync Paused
              </>
            ) : (
              <>
                <Play className="h-3 w-3 text-emerald-400" />
                Live Sync (10s)
              </>
            )}
            <span className="hidden text-zinc-500 sm:inline">• {lastSyncedAt}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCashModal(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-pink-500 to-orange-500 px-3.5 text-xs font-bold text-white transition hover:opacity-95"
          >
            <UserPlus className="h-3.5 w-3.5" />
            + Add Cash Runner
          </button>
          <button
            type="button"
            onClick={() => void refreshDashboard(false)}
            disabled={refreshing}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/10 bg-[#161616] px-3 text-xs font-semibold text-white transition hover:border-[#FF5656]/50 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-[#FF5656] ${refreshing ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Dashboard Tab Navigation */}
      <div className="flex flex-wrap gap-2 rounded-2xl border border-white/10 bg-[#0D0D0D] p-2">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => selectTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                active
                  ? "bg-[#FF5656] text-white shadow-sm"
                  : "text-zinc-400 hover:bg-white/5 hover:text-white"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
              {tab.badge !== undefined && (
                <span
                  className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                    active ? "bg-black/25 text-white" : "bg-white/10 text-zinc-200"
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {bannerError && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          <span>{bannerError}</span>
          <button
            type="button"
            onClick={() => setBannerError(null)}
            className="rounded p-1 text-rose-300 hover:bg-rose-500/20"
            aria-label="Close alert"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* TAB 1: LIVE OPERATIONS */}
      {activeTab === "operations" && (
        <div className="space-y-6">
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
                <p className="mt-2.5 text-3xl font-bold tracking-tight text-white tabular-nums">
                  {card.value}
                </p>
                <p
                  className={`mt-1.5 text-xs ${
                    card.highlight ? "text-white/85" : "text-zinc-400"
                  }`}
                >
                  {card.hint}
                </p>
              </div>
            ))}
          </section>

          {/* Race Category Split, T-Shirt Kit Matrix & Email Delivery Health */}
          {breakdown && (
            <section className="grid gap-4 lg:grid-cols-3">
              {/* Category Revenue Split */}
              <div className="rounded-2xl border border-white/10 bg-[#0D0D0D] p-5">
                <p className="font-mono text-[11px] uppercase tracking-widest text-zinc-400">
                  Category Split (Paid Runners)
                </p>
                <div className="mt-3 space-y-3 text-xs">
                  <div>
                    <div className="flex justify-between font-semibold text-white">
                      <span>5 KM Fitness Run</span>
                      <span className="tabular-nums">
                        {breakdown.categoryCounts.k5Paid} paid •{" "}
                        {formatInrFromPaise(breakdown.categoryCounts.k5RevenuePaise)}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#1B1B1E]">
                      <div
                        className="h-full rounded-full bg-sky-500"
                        style={{
                          width: `${
                            kpis.paidRegistrations > 0
                              ? Math.round(
                                  (breakdown.categoryCounts.k5Paid /
                                    kpis.paidRegistrations) *
                                    100
                                )
                              : 0
                          }%`,
                        }}
                      />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between font-semibold text-white">
                      <span>10 KM Fitness Run</span>
                      <span className="tabular-nums">
                        {breakdown.categoryCounts.k10Paid} paid •{" "}
                        {formatInrFromPaise(breakdown.categoryCounts.k10RevenuePaise)}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#1B1B1E]">
                      <div
                        className="h-full rounded-full bg-[#FF5656]"
                        style={{
                          width: `${
                            kpis.paidRegistrations > 0
                              ? Math.round(
                                  (breakdown.categoryCounts.k10Paid /
                                    kpis.paidRegistrations) *
                                    100
                                )
                              : 0
                          }%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* T-Shirt Inventory Matrix */}
              <div className="rounded-2xl border border-white/10 bg-[#0D0D0D] p-5">
                <div className="flex items-center justify-between">
                  <p className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-widest text-zinc-400">
                    <Shirt className="h-3.5 w-3.5 text-[#FF5656]" />
                    Race Kit T-Shirt Sizes (Paid)
                  </p>
                  <span className="font-mono text-[11px] text-zinc-500">
                    +pending shown muted
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-5 gap-2 text-center">
                  {TSHIRT_SIZES.map((size) => {
                    const count = breakdown.tshirtCounts[size] ?? {
                      paid: 0,
                      pending: 0,
                    };
                    return (
                      <div
                        key={size}
                        className="rounded-xl border border-[#1E1E1E] bg-[#141414] px-2 py-2.5"
                      >
                        <p className="font-mono text-[11px] font-bold text-zinc-400">
                          {size}
                        </p>
                        <p className="mt-1 text-lg font-extrabold text-white tabular-nums">
                          {count.paid}
                        </p>
                        <p className="text-[10px] text-zinc-500 tabular-nums">
                          +{count.pending} pend
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Email Delivery Health */}
              <div className="rounded-2xl border border-white/10 bg-[#0D0D0D] p-5">
                <p className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-widest text-zinc-400">
                  <MailCheck className="h-3.5 w-3.5 text-emerald-400" />
                  Email Delivery Health
                </p>
                <div className="mt-3 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between rounded-xl border border-[#1E1E1E] bg-[#141414] px-3 py-2">
                    <span className="text-zinc-300">Paid Race Passes Emailed</span>
                    <span className="font-mono font-bold text-emerald-300 tabular-nums">
                      {breakdown.emailHealth.paidPassEmailed} /{" "}
                      {breakdown.emailHealth.paidTotal}
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-xl border border-[#1E1E1E] bg-[#141414] px-3 py-2">
                    <span className="text-zinc-300">Retry Links Emailed</span>
                    <button
                      type="button"
                      onClick={() => selectTab("followups")}
                      className="font-mono font-bold text-sky-300 underline-offset-2 hover:underline tabular-nums"
                    >
                      {breakdown.emailHealth.retryEmailed} /{" "}
                      {breakdown.emailHealth.retryPendingTotal}
                    </button>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* Pending Payment Proofs (only relevant when manual proofs exist or in QR mode) */}
          {(pendingVerifications.length > 0 || paymentMode !== "cashfree") && (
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
                  No UTR / screenshot payment submissions waiting for review right now.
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
                        const regId =
                          item.participant?.registration_id ?? item.merchant_reference_id;
                        return (
                          <tr key={item.payment_id} className="hover:bg-white/[0.02]">
                            <td className="px-4 py-3 font-mono font-bold text-white">
                              <button
                                type="button"
                                onClick={() => openRunnerDrawer(regId)}
                                className="text-[#FF5656] hover:underline"
                              >
                                {regId}
                              </button>
                            </td>
                            <td className="px-4 py-3">
                              <p className="font-semibold text-white">
                                {item.participant?.full_name ?? "—"}
                              </p>
                              <p className="text-[11px] text-zinc-400">
                                {item.participant?.mobile ?? "—"}
                              </p>
                            </td>
                            <td className="px-4 py-3 font-semibold tabular-nums text-zinc-200">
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
                                  className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-600 px-3 text-[11px] font-semibold text-white hover:bg-emerald-500 disabled:opacity-60"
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
                                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/20 disabled:opacity-60"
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
          )}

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
                <>
                  {/* Mobile cards */}
                  <div className="space-y-2.5 md:hidden">
                    {recentPayments.map((item) => {
                      const regId = item.participant?.registration_id;
                      return (
                        <div
                          key={item.payment_id}
                          className="rounded-xl border border-[#1E1E1E] bg-[#121212] p-3 text-xs"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="font-semibold text-white">
                                {item.participant?.full_name ?? "—"}
                              </p>
                              <button
                                type="button"
                                onClick={() =>
                                  openRunnerDrawer(regId ?? item.merchant_reference_id)
                                }
                                className="font-mono text-[11px] font-bold text-[#FF5656]"
                              >
                                {regId ?? item.merchant_reference_id}
                              </button>
                            </div>
                            <StatusBadge status={item.payment_status} />
                          </div>
                          <p className="mt-1.5 text-[11px] tabular-nums text-zinc-400">
                            {item.participant?.package
                              ? `${PACKAGES[item.participant.package].distanceTag} • ${formatInrFromPaise(item.amount)}`
                              : formatInrFromPaise(item.amount)}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  {/* Desktop table */}
                  <div className="hidden overflow-x-auto md:block">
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
                            <tr key={item.payment_id} className="hover:bg-white/[0.02]">
                              <td className="py-3 pr-3 font-mono font-semibold">
                                {regId ? (
                                  <button
                                    type="button"
                                    onClick={() => openRunnerDrawer(regId)}
                                    className="text-[#FF5656] hover:underline"
                                  >
                                    {regId}
                                  </button>
                                ) : (
                                  <span className="text-white">{item.merchant_reference_id}</span>
                                )}
                              </td>
                              <td className="py-3 pr-3 text-zinc-200">
                                {item.participant?.full_name ?? "—"}
                              </td>
                              <td className="py-3 pr-3 tabular-nums text-zinc-400">
                                {item.participant?.package
                                  ? `${PACKAGES[item.participant.package].distanceTag} • ${formatInrFromPaise(item.amount)}`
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
                                      className="inline-flex h-8 items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/15 px-2.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/25"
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
                                      className="inline-flex h-8 items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/15 px-2.5 text-[11px] font-semibold text-amber-300 hover:bg-amber-500/25"
                                    >
                                      <Send className="h-3 w-3" />
                                      Share Link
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
                                      className="inline-flex h-8 items-center gap-1 rounded-md border border-rose-500/30 bg-rose-500/10 px-2 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/25"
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
                </>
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
                        {log.admin_email} •{" "}
                        {new Date(log.created_at).toLocaleString("en-IN")}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}

      {/* TAB 2: UNPAID FOLLOW-UPS & DUPLICATE CLEANUP */}
      {activeTab === "followups" && (
        <UnpaidFollowUpsPanel
          items={failedFollowUps}
          emailConfigured={Boolean(channelStatus?.emailConfigured)}
          emailingKey={emailingKey}
          onAutoEmail={handleAutoEmailRetryLink}
          onShareModal={(t) => setShareTarget(t)}
          onDeleteSingle={(t) => setDeleteTarget(t)}
          onBulkDeleted={() => refreshDashboard(true)}
          onSelectionChange={setHasActiveSelection}
        />
      )}

      {/* TAB 3: EVENT REMINDERS (JAN 8 & JAN 9) */}
      {activeTab === "reminders" && (
        <EventRemindersPanel
          items={paidParticipants}
          channelStatus={channelStatus}
          onUpdated={() => refreshDashboard(true)}
        />
      )}

      {/* TAB 4: BUDGET & KIT PLANNER */}
      {activeTab === "planner" && (
        <EventEstimationCalculator livePaidCount={kpis.paidRegistrations} />
      )}

      {/* Screenshot Lightbox Modal */}
      {previewProof && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setPreviewProof(null)}
        >
          <div
            className="w-full max-w-xl overflow-hidden rounded-2xl border border-white/10 bg-[#0D0D0D] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#1E1E1E] px-5 py-3.5">
              <div>
                <p className="text-sm font-bold text-white">
                  Payment Screenshot • {previewProof.participant?.registration_id || ""}
                </p>
                <p className="font-mono text-[11px] text-zinc-400">
                  {previewProof.merchant_reference_id} •{" "}
                  {formatInrFromPaise(previewProof.amount)}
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
        onCreated={() => {
          pushToast({
            kind: "success",
            title: "Cash participant added",
            detail: "Registration saved as Paid with Race Pass unlocked.",
          });
          void refreshDashboard(true);
        }}
      />
      <SharePaymentLinkModal
        target={shareTarget}
        onClose={() => setShareTarget(null)}
        onShared={() => void refreshDashboard(true)}
      />
      <DeleteParticipantModal
        target={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onDeleted={() => {
          pushToast({
            kind: "success",
            title: "Participant removed",
            detail: deleteTarget
              ? `${deleteTarget.registrationId} deleted from active registrations.`
              : undefined,
          });
          void refreshDashboard(true);
        }}
      />
    </div>
  );
}
