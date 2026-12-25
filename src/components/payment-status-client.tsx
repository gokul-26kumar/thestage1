"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Loader2,
  RefreshCw,
  Search,
  Share2,
  X,
} from "lucide-react";
import { launchCashfreeCheckout } from "@/lib/cashfree/browser";
import { EVENT_DETAILS, formatInrFromPaise } from "@/lib/constants";
import type { QrPackagePaymentInfo, SanitizedPublicStatus } from "@/lib/types";
import { QrPaymentPanel } from "./qr-payment-panel";
import { StatusBadge } from "./status-badge";

function extractToken(statusUrl: string, fallbackToken: string): string {
  if (fallbackToken) return fallbackToken;
  try {
    return new URL(statusUrl).searchParams.get("token") || "";
  } catch {
    return "";
  }
}

export function PaymentStatusClient({
  initialStatus,
  initialQrPayment = null,
  initialRef,
  initialMobile = "",
  initialToken,
  isQrMode = false,
  isCashfreeMode = false,
  isPayuMode = false,
  isMockMode,
  showBackToRegister = true,
}: {
  initialStatus: SanitizedPublicStatus | null;
  initialQrPayment?: QrPackagePaymentInfo | null;
  initialRef: string;
  initialMobile?: string;
  initialToken: string;
  isQrMode?: boolean;
  isCashfreeMode?: boolean;
  isPayuMode?: boolean;
  isMockMode: boolean;
  showBackToRegister?: boolean;
}) {
  const [statusData, setStatusData] = useState<SanitizedPublicStatus | null>(
    initialStatus
  );
  const [qrPayment, setQrPayment] = useState<QrPackagePaymentInfo | null>(
    initialQrPayment
  );
  const [registrationId, setRegistrationId] = useState(initialRef);
  const [mobile, setMobile] = useState(initialMobile);
  const [loading, setLoading] = useState(false);
  const [simLoading, setSimLoading] = useState(false);
  const [cfLoading, setCfLoading] = useState(false);
  const [notFoundError, setNotFoundError] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPassLightbox, setShowPassLightbox] = useState(false);
  const [sharingPass, setSharingPass] = useState(false);

  const fetchStatus = async (params: {
    ref: string;
    mobile?: string;
    token?: string;
  }) => {
    setLoading(true);
    setError(null);
    setNotFoundError(false);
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

      if (res.status === 404 || res.status === 403) {
        setStatusData(null);
        setNotFoundError(true);
        setError(json.error || "Registration Not Found. Please check your Registration ID and mobile number.");
        return;
      }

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

      const tokenFromUrl = extractToken(statusData.statusUrl, initialToken);
      await fetchStatus({
        ref: statusData.registrationId,
        token: tokenFromUrl || undefined,
        mobile: mobile || undefined,
      });
    } finally {
      setSimLoading(false);
    }
  };

  const buildPassUrl = (format: "png" | "pdf", download = false): string => {
    if (!statusData) return "#";
    const qs = new URLSearchParams({
      ref: statusData.registrationId,
      format,
    });
    const resolvedToken = extractToken(statusData.statusUrl, initialToken);
    if (resolvedToken) {
      qs.set("token", resolvedToken);
    } else if (mobile.trim()) {
      qs.set("mobile", mobile.trim());
    }
    if (download) {
      qs.set("download", "1");
    }
    return `/api/race-pass?${qs.toString()}`;
  };

  const handleShareWhatsApp = async () => {
    if (!statusData) return;
    setSharingPass(true);
    try {
      const runnerName = statusData.fullName || statusData.displayName;
      const shareText = [
        `*${EVENT_DETAILS.brandName} — ${EVENT_DETAILS.eventTitle}*`,
        `Official Runner Pass Confirmed!`,
        `Name: ${runnerName}`,
        `Registration ID: ${statusData.registrationId}`,
        `Category: ${statusData.packageLabel}`,
        `Venue: ${EVENT_DETAILS.venueFull} (${EVENT_DETAILS.eventShortDate}, 6:00 AM)`,
        `View & Download Pass: ${statusData.statusUrl}`,
      ].join("\n");

      const pngUrl = buildPassUrl("png", false);
      if (typeof navigator !== "undefined" && "share" in navigator && "canShare" in navigator) {
        try {
          const imgRes = await fetch(pngUrl);
          if (imgRes.ok) {
            const blob = await imgRes.blob();
            const file = new File(
              [blob],
              `TheStage1-Race-Pass-${statusData.registrationId}.png`,
              { type: "image/png" }
            );
            if (navigator.canShare({ files: [file] })) {
              await navigator.share({
                title: `TheStage1 Runner Pass — ${statusData.registrationId}`,
                text: shareText,
                files: [file],
              });
              return;
            }
          }
        } catch {
          // Fall back to WhatsApp deep link
        }
      }

      const waUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
      window.open(waUrl, "_blank", "noopener,noreferrer");
    } finally {
      setSharingPass(false);
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleLookupSubmit}
        toolname="lookup_race_pass"
        tooldescription="Verify marathon payment status and retrieve Official Race Pass (PNG or PDF) using Registration ID and 10-digit mobile number."
        className="rounded-2xl border border-sky-200 bg-white p-6 shadow-sm"
      >
        <h2 className="text-base font-bold text-[#0C2D48]">
          Look Up Registration &amp; Race Pass Status
        </h2>
        <p className="mt-1 text-xs text-[#475569]">
          Enter your Registration ID and registered 10-digit mobile number to check your
          payment state and download your Official Race Pass.
        </p>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="refInput" className="block text-xs font-semibold text-[#0C2D48]">
              Registration ID
            </label>
            <input
              id="refInput"
              name="ref"
              type="text"
              value={registrationId}
              onChange={(e) => setRegistrationId(e.target.value.toUpperCase())}
              placeholder="TS1-AB12CD"
              toolparamdescription="Participant Registration ID in TS1-XXXXXX format"
              required
              className="mt-1 min-h-[44px] w-full rounded-xl border border-sky-200 px-3.5 py-2.5 font-mono text-base uppercase text-[#0C2D48] outline-none focus:border-[#38BDF8] focus:ring-2 focus:ring-[#38BDF8]/30 sm:text-sm"
            />
          </div>
          <div>
            <label htmlFor="mobileInput" className="block text-xs font-semibold text-[#0C2D48]">
              Registered 10-Digit Mobile Number
            </label>
            <input
              id="mobileInput"
              name="mobile"
              type="tel"
              inputMode="numeric"
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              placeholder="9876543210"
              toolparamdescription="Registered 10-digit Indian mobile number"
              required={!initialToken}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-sky-200 px-3.5 py-2.5 text-base text-[#0C2D48] outline-none focus:border-[#38BDF8] focus:ring-2 focus:ring-[#38BDF8]/30 sm:text-sm"
            />
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <div>
              <p className="font-bold">
                {notFoundError ? "Registration Not Found" : "Unable to Verify"}
              </p>
              <p className="mt-0.5">
                {notFoundError
                  ? "No matching registration found. Please re-check your Registration ID and 10-digit mobile number and try again."
                  : error}
              </p>
            </div>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          {showBackToRegister ? (
            <Link href="/register" className="text-xs font-semibold text-[#0C2D48] hover:underline">
              ← Back to Registration Form
            </Link>
          ) : (
            <span className="text-[11px] text-[#475569]">
              Verified pass unlocks immediately once payment is Paid.
            </span>
          )}
          <button
            type="submit"
            disabled={loading}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#0C2D48] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:opacity-95 disabled:opacity-60 sm:w-auto"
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
        <div className="rounded-2xl border border-sky-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-sky-100 pb-4">
            <div>
              <p className="text-xs font-medium text-[#475569]">Participant</p>
              <h3 className="text-lg font-extrabold text-[#0C2D48]">
                {statusData.fullName || statusData.displayName}
              </h3>
              <p className="mt-0.5 font-mono text-xs text-[#475569]">
                Registration ID: <strong className="text-[#0C2D48]">{statusData.registrationId}</strong>
              </p>
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge status={statusData.paymentStatus} />
              <button
                type="button"
                onClick={() => {
                  const tokenParam = extractToken(statusData.statusUrl, initialToken);
                  void fetchStatus({
                    ref: statusData.registrationId,
                    token: tokenParam || undefined,
                    mobile: mobile || undefined,
                  });
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-sky-200 px-2.5 py-1.5 text-xs font-medium text-[#0C2D48] hover:bg-[#E0F2FE]/50"
                title="Refresh status"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Refresh
              </button>
            </div>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl bg-[#E0F2FE]/50 p-3.5">
              <p className="text-xs text-[#475569]">Race Category</p>
              <p className="mt-1 text-sm font-bold text-[#0C2D48]">
                {statusData.packageLabel}
              </p>
            </div>
            <div className="rounded-xl bg-[#E0F2FE]/50 p-3.5">
              <p className="text-xs text-[#475569]">Fee Amount</p>
              <p className="mt-1 text-sm font-bold text-[#0C2D48]">
                {formatInrFromPaise(statusData.amountPaise)}
              </p>
            </div>
            <div className="rounded-xl bg-[#E0F2FE]/50 p-3.5">
              <p className="text-xs text-[#475569]">Merchant Reference</p>
              <p className="mt-1 break-all font-mono text-xs font-semibold text-[#0C2D48]">
                {statusData.merchantReferenceId}
              </p>
            </div>
          </div>

          {/* SCENARIO A: PAYMENT SUCCESSFUL + OFFICIAL RACE PASS */}
          {statusData.paymentStatus === "paid" ? (
            <div className="mt-6 space-y-5">
              <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#10B981]" />
                <div>
                  <p className="font-bold">Payment Successful — Official Race Pass Issued</p>
                  <p className="mt-0.5 text-xs">
                    Your registration for {EVENT_DETAILS.brandName} ({EVENT_DETAILS.eventTitle})
                    is verified and confirmed.
                    {statusData.transactionIdMasked &&
                      ` Verified Txn Ref: ${statusData.transactionIdMasked}`}
                  </p>
                </div>
              </div>

              {/* Generated Race Pass Preview */}
              <div className="overflow-hidden rounded-2xl border-2 border-[#0C2D48]/15 bg-slate-50 p-3 shadow-sm">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={buildPassUrl("png", false)}
                  alt={`Official Runner Pass for ${statusData.registrationId}`}
                  className="w-full rounded-xl bg-white object-contain shadow-xs"
                />
              </div>

              {/* Required 4 Action Buttons: View, Download PNG, Download PDF, WhatsApp Share */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setShowPassLightbox(true)}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#0C2D48]/25 bg-white px-4 py-2.5 text-xs font-bold text-[#0C2D48] hover:bg-[#E0F2FE]/50"
                >
                  <Eye className="h-4 w-4" />
                  View Race Pass
                </button>
                <a
                  href={buildPassUrl("png", true)}
                  download={`TheStage1-Race-Pass-${statusData.registrationId}.png`}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#0C2D48] px-4 py-2.5 text-xs font-bold text-white hover:opacity-95"
                >
                  <Download className="h-4 w-4 text-[#38BDF8]" />
                  Download Race Pass (PNG)
                </a>
                <a
                  href={buildPassUrl("pdf", true)}
                  download={`TheStage1-Race-Pass-${statusData.registrationId}.pdf`}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#FF5722] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#e64a19]"
                >
                  <FileText className="h-4 w-4" />
                  Download Race Pass (PDF)
                </a>
                <button
                  type="button"
                  disabled={sharingPass}
                  onClick={() => void handleShareWhatsApp()}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#10B981] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#059669] disabled:opacity-60"
                >
                  <Share2 className="h-4 w-4" />
                  {sharingPass ? "Preparing Share..." : "Share Race Pass on WhatsApp"}
                </button>
              </div>
            </div>
          ) : statusData.paymentStatus === "failed" ||
            statusData.paymentStatus === "expired" ? (
            /* SCENARIO C: PAYMENT FAILED / EXPIRED (NO PASS GENERATED) */
            <div className="mt-5 flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
              <div className="flex-1">
                <p className="font-bold">
                  Payment {statusData.paymentStatus === "failed" ? "Failed" : "Expired"}
                </p>
                <p className="mt-0.5 text-xs">
                  Your payment has not succeeded, so no Race Pass has been generated.
                  {isCashfreeMode &&
                  statusData.paymentStatus === "failed" &&
                  statusData.cashfreeSession
                    ? " You can retry your payment securely below."
                    : isPayuMode &&
                      statusData.paymentStatus === "failed" &&
                      statusData.paymentLink
                    ? " You can retry your payment securely with PayU below."
                    : ` Contact ${EVENT_DETAILS.brandName} with Registration ID (${statusData.registrationId}) if you need assistance.`}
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
                {isPayuMode &&
                  statusData.paymentStatus === "failed" &&
                  statusData.paymentLink && (
                    <a
                      href={statusData.paymentLink}
                      className="mt-3 inline-flex items-center gap-2 rounded-lg bg-[#FF5722] px-4 py-2 text-xs font-bold text-white hover:bg-[#e64a19]"
                    >
                      <CreditCard className="h-3.5 w-3.5" />
                      Retry Payment with PayU
                    </a>
                  )}
              </div>
            </div>
          ) : isCashfreeMode && statusData.cashfreeSession ? (
            /* SCENARIO B (CASHFREE): PAYMENT PENDING (NO PASS GENERATED) */
            <div className="mt-5 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
              <Clock className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
              <div className="flex-1">
                <p className="font-bold">Payment Pending</p>
                <p className="mt-0.5 text-xs">
                  Your registration slot is reserved, and your Race Pass will be generated
                  automatically as soon as your{" "}
                  {formatInrFromPaise(statusData.amountPaise)} payment is verified.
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
                    : `Complete Payment (${formatInrFromPaise(statusData.amountPaise)})`}
                </button>
              </div>
            </div>
          ) : isQrMode ? (
            /* SCENARIO B (QR): PAYMENT PENDING (NO PASS GENERATED) */
            <div className="mt-5 space-y-4">
              {statusData.paymentStatus === "processing" &&
                (statusData.submittedUtr || statusData.submittedScreenshot) && (
                  <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
                    <Clock className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                    <div className="flex-1">
                      <p className="font-bold">
                        Payment Screenshot &amp; UTR Submitted — Awaiting Admin Approval
                      </p>
                      <p className="mt-0.5 text-xs">
                        {statusData.submittedUtr && (
                          <>
                            Submitted Reference:{" "}
                            <strong className="font-mono">{statusData.submittedUtr}</strong>.{" "}
                          </>
                        )}
                        Once the admin approves your payment, your Official Race Pass will be
                        generated automatically and appear right here.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          const tokenParam = extractToken(statusData.statusUrl, initialToken);
                          void fetchStatus({
                            ref: statusData.registrationId,
                            token: tokenParam || undefined,
                            mobile: mobile || undefined,
                          });
                        }}
                        className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold text-amber-950 hover:bg-amber-100/60"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Check Approval &amp; Load Race Pass
                      </button>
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
            /* SCENARIO B (DEFAULT / BULK): PAYMENT PENDING */
            <div className="mt-5 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
              <Clock className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
              <div className="flex-1">
                <p className="font-bold">Payment Pending</p>
                <p className="mt-0.5 text-xs">
                  {statusData.paymentLink
                    ? "Complete your payment using the link below. Your Race Pass will unlock once payment is confirmed."
                    : "Your payment is awaiting verification. Once confirmed, return here to download your Race Pass."}
                </p>
                {statusData.paymentLink && (
                  <a
                    href={statusData.paymentLink}
                    className="mt-3 inline-flex items-center gap-2 rounded-lg bg-[#0C2D48] px-4 py-2 text-xs font-semibold text-white hover:opacity-95"
                  >
                    Proceed to Payment Link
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
                PHONEPE_MODE=mock is active. Simulate a verified callback outcome below:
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

      {/* Full-Size View Race Pass Modal */}
      {showPassLightbox && statusData && statusData.paymentStatus === "paid" && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Official Race Pass View"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C2D48]/80 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-4xl overflow-hidden rounded-2xl border border-sky-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between bg-[#0C2D48] px-5 py-3.5 text-white">
              <p className="text-sm font-bold">
                Official Runner Pass • {statusData.registrationId}
              </p>
              <button
                type="button"
                onClick={() => setShowPassLightbox(false)}
                className="rounded-lg p-1 text-white/80 hover:bg-white/15 hover:text-white"
                aria-label="Close Race Pass preview"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="bg-slate-100 p-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={buildPassUrl("png", false)}
                alt={`Official Runner Pass ${statusData.registrationId}`}
                className="mx-auto max-h-[75vh] w-full rounded-xl object-contain shadow-md"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
