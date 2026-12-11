"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  Loader2,
  RefreshCw,
  Search,
} from "lucide-react";
import { launchCashfreeCheckout } from "@/lib/cashfree/browser";
import { formatInrFromPaise } from "@/lib/constants";
import type { QrPackagePaymentInfo, SanitizedPublicStatus } from "@/lib/types";
import { QrPaymentPanel } from "./qr-payment-panel";
import { StatusBadge } from "./status-badge";

export function PaymentStatusClient({
  initialStatus,
  initialQrPayment = null,
  initialRef,
  initialToken,
  isQrMode = false,
  isCashfreeMode = false,
  isMockMode,
}: {
  initialStatus: SanitizedPublicStatus | null;
  initialQrPayment?: QrPackagePaymentInfo | null;
  initialRef: string;
  initialToken: string;
  isQrMode?: boolean;
  isCashfreeMode?: boolean;
  isMockMode: boolean;
}) {
  const [statusData, setStatusData] = useState<SanitizedPublicStatus | null>(
    initialStatus
  );
  const [qrPayment, setQrPayment] = useState<QrPackagePaymentInfo | null>(
    initialQrPayment
  );
  const [registrationId, setRegistrationId] = useState(initialRef);
  const [mobile, setMobile] = useState("");
  const [loading, setLoading] = useState(false);
  const [simLoading, setSimLoading] = useState(false);
  const [cfLoading, setCfLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchStatus = async (params: {
    ref: string;
    mobile?: string;
    token?: string;
  }) => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ ref: params.ref.trim().toUpperCase() });
      if (params.token) qs.set("token", params.token);
      if (params.mobile) qs.set("mobile", params.mobile.trim());

      const res = await fetch(`/api/payment-status?${qs.toString()}`);
      const json = (await res.json()) as {
        error?: string;
        registration?: SanitizedPublicStatus;
        qrPayment?: QrPackagePaymentInfo | null;
      };

      if (!res.ok || !json.registration) {
        setError(json.error || "Unable to find registration.");
        return;
      }
      setStatusData(json.registration);
      if (json.qrPayment !== undefined) {
        setQrPayment(json.qrPayment);
      }
    } catch {
      setError("Network error while checking status.");
    } finally {
      setLoading(false);
    }
  };

  const handleLookupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await fetchStatus({ ref: registrationId, mobile });
  };

  const handleMockOutcome = async (outcome: "paid" | "failed" | "expired") => {
    if (!statusData) return;
    setSimLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/mock-phonepe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          merchantReferenceId: statusData.merchantReferenceId,
          outcome,
        }),
      });
      if (!res.ok) {
        const json = (await res.json()) as { error?: string };
        setError(json.error || "Simulator action failed.");
        return;
      }

      const tokenFromUrl = new URL(statusData.statusUrl).searchParams.get("token") || "";
      await fetchStatus({
        ref: statusData.registrationId,
        token: tokenFromUrl || initialToken || undefined,
        mobile: mobile || undefined,
      });
    } finally {
      setSimLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleLookupSubmit}
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <h2 className="text-base font-bold text-slate-900">
          Look Up Registration & Payment Status
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Enter your Registration ID and registered 10-digit mobile number to check your
          payment state.
        </p>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="refInput" className="block text-xs font-semibold text-slate-700">
              Registration ID
            </label>
            <input
              id="refInput"
              type="text"
              value={registrationId}
              onChange={(e) => setRegistrationId(e.target.value.toUpperCase())}
              placeholder="TS1-AB12CD"
              required
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-sm uppercase outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </div>
          <div>
            <label htmlFor="mobileInput" className="block text-xs font-semibold text-slate-700">
              Registered Mobile Number
            </label>
            <input
              id="mobileInput"
              type="tel"
              inputMode="numeric"
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              placeholder="9876543210"
              required={!initialToken}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </div>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
            {error}
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <Link href="/register" className="text-xs font-medium text-indigo-700 hover:underline">
            Back to Registration Form
          </Link>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Search className="h-4 w-4" />
            )}
            Check Status
          </button>
        </div>
      </form>

      {statusData && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <p className="text-xs font-medium text-slate-500">Participant</p>
              <h3 className="text-lg font-bold text-slate-900">{statusData.displayName}</h3>
              <p className="mt-0.5 font-mono text-xs text-slate-600">
                Registration ID: <strong>{statusData.registrationId}</strong>
              </p>
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge status={statusData.paymentStatus} />
              <button
                type="button"
                onClick={() => {
                  const tokenParam =
                    new URL(statusData.statusUrl).searchParams.get("token") || initialToken;
                  void fetchStatus({
                    ref: statusData.registrationId,
                    token: tokenParam || undefined,
                    mobile: mobile || undefined,
                  });
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                title="Refresh status"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Refresh
              </button>
            </div>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl bg-slate-50 p-3.5">
              <p className="text-xs text-slate-500">Package</p>
              <p className="mt-1 text-sm font-bold text-slate-900">
                {statusData.packageLabel}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3.5">
              <p className="text-xs text-slate-500">Fee Amount</p>
              <p className="mt-1 text-sm font-bold text-slate-900">
                {formatInrFromPaise(statusData.amountPaise)}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3.5">
              <p className="text-xs text-slate-500">Merchant Reference</p>
              <p className="mt-1 break-all font-mono text-xs font-semibold text-slate-800">
                {statusData.merchantReferenceId}
              </p>
            </div>
          </div>

          {statusData.paymentStatus === "paid" ? (
            <div className="mt-5 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
              <div>
                <p className="font-semibold">Payment Verified & Confirmed</p>
                <p className="mt-0.5 text-xs">
                  Your registration for TheStage1 is complete.
                  {statusData.transactionIdMasked &&
                    ` Verified Transaction Ref: ${statusData.transactionIdMasked}`}
                </p>
              </div>
            </div>
          ) : statusData.paymentStatus === "failed" ||
            statusData.paymentStatus === "expired" ? (
            <div className="mt-5 flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
              <div className="flex-1">
                <p className="font-semibold">
                  Payment {statusData.paymentStatus === "failed" ? "Failed" : "Expired"}
                </p>
                <p className="mt-0.5 text-xs">
                  Your spot is not marked Paid yet. Contact the event coordinator with your
                  Registration ID ({statusData.registrationId}) or retry below if available.
                </p>
                {isCashfreeMode &&
                  statusData.paymentStatus === "failed" &&
                  statusData.cashfreeSession && (
                    <button
                      type="button"
                      disabled={cfLoading}
                      onClick={async () => {
                        setCfLoading(true);
                        setError(null);
                        const res = await launchCashfreeCheckout(statusData.cashfreeSession!);
                        if (!res.ok && res.error) setError(res.error);
                        setCfLoading(false);
                      }}
                      className="mt-3 inline-flex items-center gap-2 rounded-lg bg-[#FF5722] px-4 py-2 text-xs font-bold text-white hover:bg-[#e64a19] disabled:opacity-60"
                    >
                      <CreditCard className="h-3.5 w-3.5" />
                      {cfLoading ? "Opening Cashfree..." : "Retry Payment with Cashfree"}
                    </button>
                  )}
              </div>
            </div>
          ) : isCashfreeMode && statusData.cashfreeSession ? (
            <div className="mt-5 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
              <Clock className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
              <div className="flex-1">
                <p className="font-semibold">Cashfree Checkout Ready</p>
                <p className="mt-0.5 text-xs">
                  Complete your {formatInrFromPaise(statusData.amountPaise)} payment via
                  Cashfree (UPI, Cards, Netbanking) to confirm your Race Pass automatically.
                </p>
                <button
                  type="button"
                  disabled={cfLoading}
                  onClick={async () => {
                    setCfLoading(true);
                    setError(null);
                    const res = await launchCashfreeCheckout(statusData.cashfreeSession!);
                    if (!res.ok && res.error) setError(res.error);
                    setCfLoading(false);
                  }}
                  className="mt-3 inline-flex items-center gap-2 rounded-lg bg-[#FF5722] px-4 py-2 text-xs font-bold text-white hover:bg-[#e64a19] disabled:opacity-60"
                >
                  <CreditCard className="h-3.5 w-3.5" />
                  {cfLoading
                    ? "Opening Cashfree..."
                    : `Pay ${formatInrFromPaise(statusData.amountPaise)} with Cashfree`}
                </button>
              </div>
            </div>
          ) : isQrMode ? (
            <div className="mt-5 space-y-4">
              {statusData.paymentStatus === "processing" && statusData.submittedUtr && (
                <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
                  <Clock className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                  <div>
                    <p className="font-semibold">UTR Submitted — Verification Pending</p>
                    <p className="mt-0.5 text-xs">
                      Submitted Reference:{" "}
                      <strong className="font-mono">{statusData.submittedUtr}</strong>. Once
                      our coordinator verifies your credit in the UPI/bank app, this pass
                      automatically turns <strong>Paid</strong>.
                    </p>
                  </div>
                </div>
              )}

              <QrPaymentPanel
                registration={statusData}
                qrPayment={qrPayment}
                mobile={mobile || undefined}
                token={initialToken || undefined}
                onSubmitted={(updated) => setStatusData(updated)}
              />
            </div>
          ) : (
            <div className="mt-5 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
              <Clock className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
              <div className="flex-1">
                <p className="font-semibold">Payment Awaiting Completion</p>
                <p className="mt-0.5 text-xs">
                  {statusData.paymentLink
                    ? "Your unique PhonePe payment link is ready below. Complete your payment to confirm your seat."
                    : "Your payment is awaiting verification. Once confirmed, this page updates automatically."}
                </p>
                {statusData.paymentLink && (
                  <a
                    href={statusData.paymentLink}
                    className="mt-3 inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    Proceed to PhonePe Link
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            </div>
          )}

          {isMockMode && statusData.paymentStatus !== "paid" && (
            <div className="mt-5 rounded-xl border border-dashed border-indigo-300 bg-indigo-50/70 p-4">
              <p className="text-xs font-bold uppercase tracking-wide text-indigo-800">
                Development Mock PhonePe Simulator
              </p>
              <p className="mt-1 text-xs text-indigo-900">
                PHONEPE_MODE=mock is active. Simulate a verified PhonePe callback outcome below:
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={simLoading}
                  onClick={() => handleMockOutcome("paid")}
                  className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  Simulate Paid
                </button>
                <button
                  type="button"
                  disabled={simLoading}
                  onClick={() => handleMockOutcome("failed")}
                  className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                >
                  Simulate Failed
                </button>
                <button
                  type="button"
                  disabled={simLoading}
                  onClick={() => handleMockOutcome("expired")}
                  className="rounded-lg bg-slate-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  Simulate Expired
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
