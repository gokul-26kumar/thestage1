"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  CreditCard,
  Download,
  ImageIcon,
  Loader2,
  QrCode,
  RefreshCw,
  Search,
  Send,
  Ticket,
  Trash2,
  Upload,
  UserPlus,
  Wrench,
  X,
} from "lucide-react";
import {
  formatInrFromPaise,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUSES,
  type PaymentStatus,
} from "@/lib/constants";
import type { PaymentAttemptWithParticipant, QrPaymentConfig } from "@/lib/types";
import { StatusBadge } from "@/components/status-badge";
import { useAdminUi } from "./admin-ui-context";
import { CashParticipantModal } from "./cash-participant-modal";
import {
  DeleteParticipantModal,
  type DeleteParticipantTarget,
} from "./delete-participant-modal";
import {
  SharePaymentLinkModal,
  type ShareLinkTarget,
} from "./share-payment-link-modal";

interface ReconcilePreviewItem {
  merchantReferenceId: string;
  currentStatus: string;
  newStatus: PaymentStatus;
  transactionId?: string;
  willApply: boolean;
  reason: string;
}

export function PaymentsConsole({
  paymentMode = "cashfree",
  cashfreeEnv = null,
}: {
  paymentMode?: string;
  cashfreeEnv?: "SANDBOX" | "PRODUCTION" | null;
}) {
  const { pushToast, openRunnerDrawer, drawerRevision } = useAdminUi();
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [items, setItems] = useState<PaymentAttemptWithParticipant[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Bulk reconcile CSV state
  const [csvText, setCsvText] = useState("");
  const [reconcileReason, setReconcileReason] = useState(
    "PhonePe Bulk Payment Links reconciliation"
  );
  const [previewRows, setPreviewRows] = useState<ReconcilePreviewItem[] | null>(null);
  const [reconciling, setReconciling] = useState(false);

  // Manual correction modal & screenshot preview
  const [editingAttempt, setEditingAttempt] =
    useState<PaymentAttemptWithParticipant | null>(null);
  const [screenshotAttempt, setScreenshotAttempt] =
    useState<PaymentAttemptWithParticipant | null>(null);
  const [manualStatus, setManualStatus] = useState<PaymentStatus>("paid");
  const [manualTxnId, setManualTxnId] = useState("");
  const [manualOrderId, setManualOrderId] = useState("");
  const [manualLink, setManualLink] = useState("");
  const [manualReason, setManualReason] = useState("");
  const [savingManual, setSavingManual] = useState(false);
  const [showCashModal, setShowCashModal] = useState(false);
  const [shareTarget, setShareTarget] = useState<ShareLinkTarget | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteParticipantTarget | null>(null);

  // Dual-package QR payment settings state
  const [qrConfig, setQrConfig] = useState<QrPaymentConfig | null>(null);
  const [qr5kFile, setQr5kFile] = useState<File | null>(null);
  const [qr10kFile, setQr10kFile] = useState<File | null>(null);
  const [qr5kPreview, setQr5kPreview] = useState<string | null>(null);
  const [qr10kPreview, setQr10kPreview] = useState<string | null>(null);
  const [clear5k, setClear5k] = useState(false);
  const [clear10k, setClear10k] = useState(false);
  const [sameQrForBoth, setSameQrForBoth] = useState(false);
  const [upiId, setUpiId] = useState("");
  const [payeeName, setPayeeName] = useState("THE STAGE 1");
  const [savingQr, setSavingQr] = useState(false);

  useEffect(() => {
    fetch("/api/admin/qr-settings")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { config?: QrPaymentConfig } | null) => {
        if (!data?.config) return;
        setQrConfig(data.config);
        setSameQrForBoth(data.config.sameQrForBoth);
        setUpiId(data.config.upiId || "");
        setPayeeName(data.config.payeeName || "THE STAGE 1");
      })
      .catch(() => {
        // Non-blocking initial load
      });
  }, []);

  const handleSaveQrSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingQr(true);
    setError(null);
    setMessage(null);
    try {
      const formData = new FormData();
      if (qr5kFile) formData.append("qr5k", qr5kFile);
      if (qr10kFile) formData.append("qr10k", qr10kFile);
      formData.append("clear5k", String(clear5k));
      formData.append("clear10k", String(clear10k));
      formData.append("sameQrForBoth", String(sameQrForBoth));
      formData.append("upiId", upiId.trim());
      formData.append("payeeName", payeeName.trim() || "THE STAGE 1");

      const res = await fetch("/api/admin/qr-settings", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        config?: QrPaymentConfig;
      };

      if (!res.ok || !data.config) {
        setError(data.error || "Failed to save QR payment settings.");
        return;
      }

      setQrConfig(data.config);
      setQr5kFile(null);
      setQr10kFile(null);
      setQr5kPreview(null);
      setQr10kPreview(null);
      setClear5k(false);
      setClear10k(false);
      setMessage("Saved QR payment configuration for 5 KM (₹799) and 10 KM (₹999).");
    } catch {
      setError("Network error saving QR payment settings.");
    } finally {
      setSavingQr(false);
    }
  };

  const fetchPaymentsData = useCallback(async () => {
    const qs = new URLSearchParams();
    if (statusFilter !== "all") qs.set("status", statusFilter);
    if (search.trim()) qs.set("search", search.trim());

    const res = await fetch(`/api/admin/payments?${qs.toString()}`);
    const data = (await res.json()) as {
      items?: PaymentAttemptWithParticipant[];
      error?: string;
    };
    if (!res.ok) {
      throw new Error(data.error || "Failed to load payment attempts.");
    }
    return data.items ?? [];
  }, [statusFilter, search]);

  const loadPayments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const rows = await fetchPaymentsData();
      setItems(rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error loading payment attempts.");
    } finally {
      setLoading(false);
    }
  }, [fetchPaymentsData]);

  useEffect(() => {
    let active = true;
    fetchPaymentsData()
      .then((rows) => {
        if (!active) return;
        setItems(rows);
        setError(null);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Network error loading payment attempts.");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchPaymentsData, drawerRevision]);

  useEffect(() => {
    if (!editingAttempt && !screenshotAttempt) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setEditingAttempt(null);
        setScreenshotAttempt(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [editingAttempt, screenshotAttempt]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setCsvText(text);
    setPreviewRows(null);
  };

  const runReconcile = async (previewOnly: boolean) => {
    setReconciling(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/payments/reconcile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          csvText,
          previewOnly,
          reason: reconcileReason,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        preview?: ReconcilePreviewItem[];
        updatedCount?: number;
        skippedCount?: number;
      };
      if (!res.ok) {
        setError(data.error || "Reconciliation failed.");
        return;
      }

      if (previewOnly) {
        setPreviewRows(data.preview ?? []);
      } else {
        setPreviewRows(null);
        setCsvText("");
        setMessage(
          `Reconciliation complete: ${data.updatedCount ?? 0} updated, ${
            data.skippedCount ?? 0
          } skipped.`
        );
        await loadPayments();
      }
    } finally {
      setReconciling(false);
    }
  };

  const handleVerifyStatusApi = async (merchantReferenceId: string) => {
    setError(null);
    setMessage(null);
    const res = await fetch("/api/admin/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ merchantReferenceId }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      const msg = data.error || "Unable to verify live gateway payment status.";
      setError(msg);
      pushToast({ kind: "error", title: "Gateway sync failed", detail: msg });
      return;
    }
    const okMsg = `Synced latest live gateway status for ${merchantReferenceId}.`;
    setMessage(okMsg);
    pushToast({ kind: "success", title: "Gateway status synced", detail: okMsg });
    await loadPayments();
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAttempt) return;
    setSavingManual(true);
    setError(null);
    setMessage(null);

    try {
      const res = await fetch("/api/admin/payments/manual-update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          merchantReferenceId: editingAttempt.merchant_reference_id,
          newStatus: manualStatus,
          transactionId: manualTxnId,
          providerOrderId: manualOrderId,
          paymentLink: manualLink,
          reason: manualReason,
        }),
      });

      const data = (await res.json()) as { error?: string; racePassGenerated?: boolean };
      if (!res.ok) {
        setError(data.error || "Manual update failed.");
        return;
      }

      const msg =
        manualStatus === "paid"
          ? `Approved ${editingAttempt.merchant_reference_id} as Paid${
              data.racePassGenerated
                ? " and automatically generated the participant's Official Race Pass."
                : "."
            }`
          : `Updated ${editingAttempt.merchant_reference_id} to ${PAYMENT_STATUS_LABELS[manualStatus]} (logged in audit trail).`;
      setMessage(msg);
      pushToast({ kind: "success", title: "Payment updated", detail: msg });
      setEditingAttempt(null);
      await loadPayments();
    } finally {
      setSavingManual(false);
    }
  };

  const isQrActive = paymentMode === "qr";
  const isBulkActive = paymentMode === "bulk";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#0D0D0D] px-4 py-3.5 text-xs">
        <div className="flex items-center gap-2 font-bold text-white">
          <CreditCard className="h-4 w-4 text-[#FF5656]" />
          <span>
            Active Checkout Gateway:{" "}
            {paymentMode === "cashfree"
              ? `Cashfree ${cashfreeEnv === "PRODUCTION" ? "Production" : "Sandbox"} (Auto Checkout & Auto Race Pass)`
              : paymentMode === "payu"
              ? "PayU Payment Links"
              : paymentMode === "qr"
              ? "UPI QR Code + Payment Screenshot Verification"
              : paymentMode === "api"
              ? "PhonePe Payment Gateway"
              : paymentMode === "bulk"
              ? "PhonePe Bulk Payment Links"
              : "Mock / Staging"}
          </span>
        </div>
        <span className="text-[11px] font-medium text-zinc-400">
          Use <strong className="text-zinc-200">Sync Gateway</strong> on any pending order to pull latest status &amp; issue a Race Pass.
        </span>
      </div>

      {message && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-200">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      {/* Backup QR & Bulk CSV Tools (Expanded when QR or Bulk mode is active) */}
      <details
        open={isQrActive || isBulkActive}
        className="rounded-2xl border border-white/10 bg-[#0D0D0D] p-4"
      >
        <summary className="cursor-pointer list-none text-xs font-bold text-zinc-200">
          {paymentMode === "cashfree"
            ? "Legacy / Fallback Gateway Tools (UPI QR Settings & PhonePe Bulk CSV)"
            : "UPI QR Settings & Bulk CSV Reconciliation Tools"}{" "}
          <span className="font-normal text-zinc-400">
            (click to {isQrActive || isBulkActive ? "collapse" : "expand"})
          </span>
        </summary>
        <div className="mt-4 space-y-6">
      {/* QR Code Payment Settings (5K ₹799 & 10K ₹999) */}
      <form
        onSubmit={handleSaveQrSettings}
        className="rounded-2xl border border-indigo-200 bg-white p-5 shadow-sm"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <QrCode className="h-5 w-5 text-indigo-600" />
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                UPI QR Code Payments (5 KM ₹799 & 10 KM ₹999)
              </h2>
              <p className="text-xs text-slate-600">
                Upload QR code images for both race packages. Runners scan the QR matching
                their fee (₹799 or ₹999) and submit their UTR number for verification.
              </p>
            </div>
          </div>
          {qrConfig?.updatedAt && (
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600">
              Updated {new Date(qrConfig.updatedAt).toLocaleString("en-IN")}
            </span>
          )}
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {/* 5K ₹799 QR Slot */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900">
                5 KM Run — ₹799 QR Code
              </span>
              {(qr5kPreview || (!clear5k && qrConfig?.qr5kUrl)) && (
                <button
                  type="button"
                  onClick={() => {
                    setQr5kFile(null);
                    setQr5kPreview(null);
                    setClear5k(true);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 hover:underline"
                >
                  <Trash2 className="h-3 w-3" />
                  Remove
                </button>
              )}
            </div>
            <div className="mt-3 flex items-center gap-4">
              {qr5kPreview || (!clear5k && qrConfig?.qr5kUrl) ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={qr5kPreview || qrConfig?.qr5kUrl || ""}
                  alt="5 KM ₹799 QR Code"
                  className="h-24 w-24 rounded-xl border border-slate-200 bg-white object-contain p-1"
                />
              ) : (
                <div className="flex h-24 w-24 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white text-[11px] text-slate-400">
                  No 5K QR
                </div>
              )}
              <div className="flex-1 space-y-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                  <Upload className="h-3.5 w-3.5" />
                  Upload ₹799 QR
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0] || null;
                      setQr5kFile(f);
                      setClear5k(false);
                      setQr5kPreview(f ? URL.createObjectURL(f) : null);
                    }}
                  />
                </label>
                <p className="text-[11px] text-slate-500">
                  Shown to participants selecting 5 KM Run (₹799).
                </p>
              </div>
            </div>
          </div>

          {/* 10K ₹999 QR Slot */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900">
                10 KM Run — ₹999 QR Code
              </span>
              {(qr10kPreview || (!clear10k && qrConfig?.qr10kUrl)) && (
                <button
                  type="button"
                  onClick={() => {
                    setQr10kFile(null);
                    setQr10kPreview(null);
                    setClear10k(true);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 hover:underline"
                >
                  <Trash2 className="h-3 w-3" />
                  Remove
                </button>
              )}
            </div>
            <div className="mt-3 flex items-center gap-4">
              {qr10kPreview || (!clear10k && qrConfig?.qr10kUrl) ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={qr10kPreview || qrConfig?.qr10kUrl || ""}
                  alt="10 KM ₹999 QR Code"
                  className="h-24 w-24 rounded-xl border border-slate-200 bg-white object-contain p-1"
                />
              ) : (
                <div className="flex h-24 w-24 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white text-[11px] text-slate-400">
                  No 10K QR
                </div>
              )}
              <div className="flex-1 space-y-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                  <Upload className="h-3.5 w-3.5" />
                  Upload ₹999 QR
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0] || null;
                      setQr10kFile(f);
                      setClear10k(false);
                      setQr10kPreview(f ? URL.createObjectURL(f) : null);
                    }}
                  />
                </label>
                <p className="text-[11px] text-slate-500">
                  Shown to participants selecting 10 KM Run (₹999).
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Optional UPI ID (enables mobile Pay in App button for ₹799 & ₹999)
            </label>
            <input
              type="text"
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
              placeholder="e.g. thestage1@ybl"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Payee Display Name
            </label>
            <input
              type="text"
              value={payeeName}
              onChange={(e) => setPayeeName(e.target.value)}
              placeholder="THE STAGE 1"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={sameQrForBoth}
              onChange={(e) => setSameQrForBoth(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600"
            />
            <span>Use the same QR code image for both ₹799 and ₹999 payments</span>
          </label>
          <button
            type="submit"
            disabled={savingQr}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {savingQr ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Saving QR Settings...
              </>
            ) : (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" />
                Save QR Settings
              </>
            )}
          </button>
        </div>
      </form>

      {/* Bulk PhonePe CSV Export + Reconciliation */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-bold text-slate-900">
            1. PhonePe Bulk Payment Links Export
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            Export pending registrations with unique merchant reference IDs to upload into the
            PhonePe Bulk Payment Links dashboard.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <a
              href="/api/admin/payments/bulk-export"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              Download Pending CSV
            </a>
            <a
              href="/api/admin/payments/bulk-export?markGenerated=1"
              onClick={() => setTimeout(() => void loadPayments(), 800)}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <Download className="h-3.5 w-3.5" />
              Download & Mark Link Generated
            </a>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-bold text-slate-900">
            2. Reconcile PhonePe Transactions (CSV)
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Upload or paste a PhonePe report CSV containing{" "}
            <code>merchant_reference_id</code>, <code>payment_status</code>, and{" "}
            <code>transaction_id</code> (required for Paid).
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100">
              <Upload className="h-3.5 w-3.5" />
              Choose CSV File
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
            <input
              type="text"
              value={reconcileReason}
              onChange={(e) => setReconcileReason(e.target.value)}
              placeholder="Audit note..."
              className="flex-1 rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
            />
          </div>
          <textarea
            rows={3}
            value={csvText}
            onChange={(e) => {
              setCsvText(e.target.value);
              setPreviewRows(null);
            }}
            placeholder="merchant_reference_id,payment_status,transaction_id,payment_link"
            className="mt-3 w-full rounded-xl border border-slate-300 p-2.5 font-mono text-[11px]"
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!csvText.trim() || reconciling}
              onClick={() => runReconcile(true)}
              className="rounded-xl border border-slate-300 px-3.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
            >
              Preview Changes
            </button>
            <button
              type="button"
              disabled={!csvText.trim() || reconciling}
              onClick={() => runReconcile(false)}
              className="rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              Apply Reconciliation
            </button>
          </div>

          {previewRows && (
            <div className="mt-3 max-h-40 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-2 text-[11px]">
              {previewRows.map((row) => (
                <div
                  key={row.merchantReferenceId}
                  className="flex items-center justify-between border-b border-slate-200/60 py-1 last:border-0"
                >
                  <span className="font-mono font-semibold">{row.merchantReferenceId}</span>
                  <span>
                    {row.currentStatus} → <strong>{row.newStatus}</strong> ({row.reason})
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
        </div>
      </details>

      {/* Quick Status Pills & Filters */}
      <div className="space-y-3 rounded-2xl border border-white/10 bg-[#0D0D0D] p-4">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "all", label: "All Transactions" },
            { id: "paid", label: "Paid" },
            { id: "processing", label: "Needs Review" },
            { id: "link_sent", label: "Link Sent" },
            { id: "link_generated", label: "Link Generated" },
            { id: "pending", label: "Pending" },
            { id: "failed", label: "Failed" },
          ].map((pill) => (
            <button
              key={pill.id}
              type="button"
              onClick={() => setStatusFilter(pill.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                statusFilter === pill.id
                  ? "bg-[#FF5656] text-white"
                  : "border border-white/10 bg-[#141414] text-zinc-300 hover:border-white/25 hover:text-white"
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-zinc-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by merchant ref, transaction ID, reg ID, or name..."
              className="h-9 w-full rounded-xl border border-[#262626] bg-[#141414] pr-3 pl-9 text-xs text-white placeholder:text-zinc-500 focus:border-[#FF5656] focus:outline-none"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 rounded-xl border border-[#262626] bg-[#141414] px-3 text-xs text-white"
          >
            <option value="all">All Statuses</option>
            {PAYMENT_STATUSES.map((st) => (
              <option key={st} value={st}>
                {PAYMENT_STATUS_LABELS[st]}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => void loadPayments()}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/15 bg-[#161616] px-3 text-xs font-semibold text-white hover:border-[#FF5656]/50"
          >
            <RefreshCw className="h-3.5 w-3.5 text-[#FF5656]" />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => setShowCashModal(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-pink-500 to-orange-500 px-3.5 text-xs font-bold text-white hover:opacity-95"
          >
            <UserPlus className="h-3.5 w-3.5" />
            Add Cash Payment
          </button>
        </div>
      </div>

      {/* Payment Attempts Table */}
      <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0D0D0D]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#1E1E1E] bg-[#141414] text-zinc-400">
              <tr>
                <th className="px-4 py-3 font-semibold">Merchant Ref ID</th>
                <th className="px-4 py-3 font-semibold">Participant</th>
                <th className="px-4 py-3 font-semibold">Amount</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Gateway Txn / Order ID</th>
                <th className="px-4 py-3 font-semibold">Updated</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E1E1E]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-zinc-400">
                    <Loader2 className="mx-auto h-5 w-5 animate-spin text-[#FF5656]" />
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-zinc-400">
                    No payment records found.
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item.payment_id} className="hover:bg-white/[0.02]">
                    <td className="px-4 py-3">
                      <p className="font-mono font-semibold text-white">
                        {item.merchant_reference_id}
                      </p>
                      <p className="text-[11px] text-zinc-500">Source: {item.source}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-white">
                        {item.participant?.full_name ?? "—"}
                      </p>
                      {item.participant?.registration_id ? (
                        <button
                          type="button"
                          onClick={() =>
                            openRunnerDrawer(item.participant!.registration_id)
                          }
                          className="font-mono text-[11px] font-bold text-[#FF5656] hover:underline"
                        >
                          {item.participant.registration_id}
                        </button>
                      ) : (
                        <p className="font-mono text-[11px] text-zinc-500">—</p>
                      )}
                    </td>
                    <td className="px-4 py-3 font-semibold tabular-nums text-white">
                      {formatInrFromPaise(item.amount)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={item.payment_status} />
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-zinc-300">
                      <p>Txn: {item.transaction_id || "—"}</p>
                      {typeof item.raw_metadata?.submittedUtr === "string" &&
                        item.raw_metadata.submittedUtr && (
                          <p className="font-semibold text-[#FF5656]">
                            Runner UTR: {item.raw_metadata.submittedUtr}
                          </p>
                        )}
                      {typeof item.raw_metadata?.paymentScreenshotPath === "string" &&
                        item.raw_metadata.paymentScreenshotPath && (
                          <button
                            type="button"
                            onClick={() => setScreenshotAttempt(item)}
                            className="mt-1 inline-flex items-center gap-1 rounded-md border border-sky-500/35 bg-sky-500/15 px-2 py-0.5 font-sans text-[10px] font-bold text-sky-300 hover:bg-sky-500/25"
                          >
                            <ImageIcon className="h-3 w-3" />
                            View Screenshot
                          </button>
                        )}
                      <p className="text-zinc-500">Order: {item.provider_order_id || "—"}</p>
                    </td>
                    <td className="px-4 py-3 text-zinc-400">
                      {new Date(item.updated_at).toLocaleString("en-IN")}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {(typeof item.raw_metadata?.submittedUtr === "string" ||
                          typeof item.raw_metadata?.paymentScreenshotPath === "string") &&
                          item.payment_status !== "paid" && (
                            <button
                              type="button"
                              onClick={() => {
                                const utrVal =
                                  typeof item.raw_metadata?.submittedUtr === "string"
                                    ? item.raw_metadata.submittedUtr
                                    : item.transaction_id || "";
                                setEditingAttempt(item);
                                setManualStatus("paid");
                                setManualTxnId(utrVal);
                                setManualOrderId(item.provider_order_id || "");
                                setManualLink(item.payment_link || "");
                                setManualReason(
                                  `Approved UPI QR payment screenshot & UTR (${utrVal || item.merchant_reference_id})`
                                );
                              }}
                              className="h-8 rounded-lg bg-emerald-600 px-2.5 text-[11px] font-semibold text-white hover:bg-emerald-500"
                            >
                              Approve &amp; Issue Pass
                            </button>
                          )}
                        {item.payment_status === "paid" && item.participant?.registration_id && (
                          <a
                            href={`/api/race-pass?ref=${encodeURIComponent(
                              item.participant.registration_id
                            )}&format=png`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-2.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/25"
                            title="View generated Official Race Pass"
                          >
                            <Ticket className="h-3 w-3" />
                            Race Pass
                          </a>
                        )}
                        {item.payment_status !== "paid" &&
                          item.payment_status !== "refunded" &&
                          item.participant?.registration_id && (
                            <button
                              type="button"
                              onClick={() =>
                                setShareTarget({
                                  registrationId: item.participant!.registration_id,
                                  fullName: item.participant!.full_name,
                                  mobile: item.participant!.mobile,
                                  whatsapp: item.participant!.whatsapp,
                                  email: item.participant!.email,
                                  paymentStatus: item.payment_status,
                                })
                              }
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-amber-500/35 bg-amber-500/15 px-2.5 text-[11px] font-semibold text-amber-300 hover:bg-amber-500/25"
                              title="Share retry payment link via WhatsApp, SMS, or Email"
                            >
                              <Send className="h-3 w-3" />
                              Share Link
                            </button>
                          )}
                        <button
                          type="button"
                          onClick={() => handleVerifyStatusApi(item.merchant_reference_id)}
                          className="h-8 rounded-lg border border-white/15 bg-[#161616] px-2.5 text-[11px] font-medium text-zinc-200 hover:border-white/30"
                          title="Verify live payment status from Cashfree / Gateway API"
                        >
                          Sync Gateway
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const utrVal =
                              typeof item.raw_metadata?.submittedUtr === "string"
                                ? item.raw_metadata.submittedUtr
                                : "";
                            setEditingAttempt(item);
                            setManualStatus(item.payment_status);
                            setManualTxnId(item.transaction_id || utrVal);
                            setManualOrderId(item.provider_order_id || "");
                            setManualLink(item.payment_link || "");
                            setManualReason("");
                          }}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-indigo-500/35 bg-indigo-500/15 px-2.5 text-[11px] font-semibold text-indigo-300 hover:bg-indigo-500/25"
                        >
                          <Wrench className="h-3 w-3" />
                          Update
                        </button>
                        {item.participant?.registration_id && (
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteTarget({
                                participantId: item.participant_id,
                                registrationId: item.participant!.registration_id,
                                fullName: item.participant!.full_name,
                                paymentStatus: item.payment_status,
                              })
                            }
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-rose-500/35 bg-rose-500/10 px-2 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/25"
                            title="Delete uninterested participant"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Manual Status Correction & Approval Modal */}
      {editingAttempt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Review Payment &amp; Issue Race Pass
                </h2>
                <p className="font-mono text-xs text-slate-500">
                  {editingAttempt.merchant_reference_id}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingAttempt(null)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {typeof editingAttempt.raw_metadata?.paymentScreenshotPath === "string" &&
              editingAttempt.raw_metadata.paymentScreenshotPath && (
                <div className="mt-4 rounded-xl border border-sky-200 bg-slate-50 p-3">
                  <p className="mb-2 text-xs font-bold text-slate-800">
                    Participant Uploaded Payment Screenshot (
                    {formatInrFromPaise(editingAttempt.amount)})
                  </p>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/api/admin/payment-screenshot?merchantRef=${encodeURIComponent(
                      editingAttempt.merchant_reference_id
                    )}`}
                    alt={`Payment proof for ${editingAttempt.merchant_reference_id}`}
                    className="mx-auto max-h-64 w-full rounded-lg border border-slate-200 bg-white object-contain"
                  />
                </div>
              )}

            <form onSubmit={handleManualSubmit} className="mt-4 space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700">New Status</label>
                <select
                  value={manualStatus}
                  onChange={(e) => setManualStatus(e.target.value as PaymentStatus)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
                >
                  {PAYMENT_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {PAYMENT_STATUS_LABELS[st]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700">
                  Verified Gateway / UPI Transaction ID{" "}
                  {manualStatus === "paid" ? "(Required for Paid)" : "(Optional)"}
                </label>
                <input
                  type="text"
                  value={manualTxnId}
                  onChange={(e) => setManualTxnId(e.target.value)}
                  required={manualStatus === "paid"}
                  placeholder="e.g. Cashfree Payment ID or 12-digit UTR"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700">
                  Provider Order ID (Optional)
                </label>
                <input
                  type="text"
                  value={manualOrderId}
                  onChange={(e) => setManualOrderId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700">
                  Payment Link URL (Optional)
                </label>
                <input
                  type="url"
                  value={manualLink}
                  onChange={(e) => setManualLink(e.target.value)}
                  placeholder="https://phon.pe/..."
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700">
                  Audit Reason (Required)
                </label>
                <textarea
                  rows={2}
                  required
                  value={manualReason}
                  onChange={(e) => setManualReason(e.target.value)}
                  placeholder="Verified settlement in Cashfree / merchant dashboard..."
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingAttempt(null)}
                  className="rounded-xl border border-slate-300 px-4 py-2 font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingManual}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {savingManual && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {manualStatus === "paid"
                    ? "Approve & Auto-Generate Race Pass"
                    : "Save Verified Update"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Standalone Screenshot Lightbox Modal */}
      {screenshotAttempt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4">
          <div className="w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
              <div>
                <p className="text-sm font-bold text-slate-900">
                  Payment Screenshot • {screenshotAttempt.participant?.registration_id || ""}
                </p>
                <p className="font-mono text-[11px] text-slate-500">
                  {screenshotAttempt.merchant_reference_id} •{" "}
                  {formatInrFromPaise(screenshotAttempt.amount)}
                  {typeof screenshotAttempt.raw_metadata?.submittedUtr === "string" &&
                    ` • UTR: ${screenshotAttempt.raw_metadata.submittedUtr}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setScreenshotAttempt(null)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="bg-slate-100 p-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/api/admin/payment-screenshot?merchantRef=${encodeURIComponent(
                  screenshotAttempt.merchant_reference_id
                )}`}
                alt={`Payment screenshot for ${screenshotAttempt.merchant_reference_id}`}
                className="mx-auto max-h-[70vh] w-full rounded-xl bg-white object-contain shadow-xs"
              />
            </div>
            <div className="flex items-center justify-end gap-2 border-t border-slate-100 px-5 py-3 text-xs">
              <button
                type="button"
                onClick={() => setScreenshotAttempt(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 font-semibold text-slate-700"
              >
                Close
              </button>
              {screenshotAttempt.payment_status !== "paid" && (
                <button
                  type="button"
                  onClick={() => {
                    const target = screenshotAttempt;
                    const utrVal =
                      typeof target.raw_metadata?.submittedUtr === "string"
                        ? target.raw_metadata.submittedUtr
                        : target.transaction_id || "";
                    setScreenshotAttempt(null);
                    setEditingAttempt(target);
                    setManualStatus("paid");
                    setManualTxnId(utrVal);
                    setManualOrderId(target.provider_order_id || "");
                    setManualLink(target.payment_link || "");
                    setManualReason(
                      `Approved UPI payment screenshot & UTR (${utrVal || target.merchant_reference_id})`
                    );
                  }}
                  className="rounded-xl bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700"
                >
                  Approve &amp; Issue Race Pass
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      <CashParticipantModal
        open={showCashModal}
        onClose={() => setShowCashModal(false)}
        onCreated={() => void loadPayments()}
      />
      <SharePaymentLinkModal
        target={shareTarget}
        onClose={() => setShareTarget(null)}
        onShared={() => void loadPayments()}
      />
      <DeleteParticipantModal
        target={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onDeleted={(regId) => {
          const msg = `Removed participant ${regId} and associated payment records.`;
          setMessage(msg);
          pushToast({ kind: "success", title: "Participant deleted", detail: msg });
          void loadPayments();
        }}
      />
    </div>
  );
}
