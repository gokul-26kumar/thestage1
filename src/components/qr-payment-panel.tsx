"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  QrCode,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { PACKAGES } from "@/lib/constants";
import type { QrPackagePaymentInfo, SanitizedPublicStatus } from "@/lib/types";

export function QrPaymentPanel({
  registration,
  qrPayment,
  mobile,
  token,
  onSubmitted,
}: {
  registration: SanitizedPublicStatus;
  qrPayment: QrPackagePaymentInfo | null;
  mobile?: string;
  token?: string;
  onSubmitted: (updated: SanitizedPublicStatus) => void;
}) {
  const pkg = PACKAGES[registration.packageId];
  const [utr, setUtr] = useState(registration.submittedUtr || "");
  const [confirmedPaid, setConfirmedPaid] = useState(Boolean(registration.submittedUtr));
  const [submitting, setSubmitting] = useState(false);
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resolvedToken = (() => {
    if (token) return token;
    try {
      return new URL(registration.statusUrl).searchParams.get("token") || "";
    } catch {
      return "";
    }
  })();

  const handleSubmitUtr = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmedPaid) {
      setError(`Please confirm that you completed the ₹${pkg.amountInr} payment first.`);
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/payment-utr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          registrationId: registration.registrationId,
          token: resolvedToken || undefined,
          mobile: mobile || undefined,
          packageId: registration.packageId,
          paidAmountInr: pkg.amountInr,
          utr,
        }),
      });

      const data = (await res.json()) as {
        error?: string;
        registration?: SanitizedPublicStatus;
      };

      if (!res.ok || !data.registration) {
        setError(data.error || "Unable to verify and save your payment reference.");
        return;
      }

      onSubmitted(data.registration);
    } catch {
      setError("Network error while submitting UTR reference. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-[#38BDF8]/45 bg-[#E0F2FE]/65 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#0C2D48]">
              Payable Registration Fee
            </p>
            <p className="mt-0.5 text-lg font-extrabold text-[#0C2D48]">
              {pkg.label} — ₹{pkg.amountInr.toLocaleString("en-IN")}
            </p>
          </div>
          <span className="rounded-full bg-[#0C2D48] px-3 py-1 font-mono text-xs font-bold text-white">
            {registration.registrationId}
          </span>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 text-[11px]">
          <div
            className={`rounded-lg border px-2.5 py-1.5 font-semibold ${
              registration.packageId === "5k"
                ? "border-[#10B981] bg-emerald-50 text-emerald-900"
                : "border-sky-200 bg-white/70 text-[#475569]"
            }`}
          >
            5 KM Run: ₹799 {registration.packageId === "5k" && "• Selected"}
          </div>
          <div
            className={`rounded-lg border px-2.5 py-1.5 font-semibold ${
              registration.packageId === "10k"
                ? "border-[#10B981] bg-emerald-50 text-emerald-900"
                : "border-sky-200 bg-white/70 text-[#475569]"
            }`}
          >
            10 KM Run: ₹999 {registration.packageId === "10k" && "• Selected"}
          </div>
        </div>
      </div>

      {/* Uploaded QR Display */}
      <div className="flex flex-col items-center rounded-2xl border border-sky-200 bg-white p-5 text-center shadow-xs">
        {qrPayment?.qrImageUrl ? (
          <>
            <p className="text-xs font-bold uppercase tracking-wide text-[#0C2D48]">
              Scan to Pay ₹{pkg.amountInr.toLocaleString("en-IN")} ({pkg.distanceTag})
            </p>
            <div className="mt-3 overflow-hidden rounded-2xl border-2 border-[#0C2D48]/15 bg-white p-2.5 shadow-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={qrPayment.qrImageUrl}
                alt={`${pkg.label} UPI QR Code for ₹${pkg.amountInr}`}
                className="h-52 w-52 object-contain sm:h-56 sm:w-56"
              />
            </div>
            <p className="mt-3 max-w-sm text-xs leading-relaxed text-[#475569]">
              Scan using PhonePe, Google Pay, Paytm, or any UPI app. Pay{" "}
              <strong className="text-[#0C2D48]">
                ₹{pkg.amountInr.toLocaleString("en-IN")}
              </strong>{" "}
              and enter{" "}
              <strong className="font-mono text-[#0C2D48]">
                {registration.registrationId}
              </strong>{" "}
              in the payment note.
            </p>
            {qrPayment.upiId && (
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2 rounded-xl border border-sky-100 bg-slate-50 px-3 py-2 text-xs">
                <span className="text-[#475569]">
                  Payee: <strong className="text-[#0C2D48]">{qrPayment.payeeName}</strong>
                </span>
                <span className="text-slate-300">|</span>
                <span className="font-mono font-semibold text-[#0C2D48]">
                  {qrPayment.upiId}
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(qrPayment.upiId || "");
                      setCopiedUpi(true);
                      setTimeout(() => setCopiedUpi(false), 2000);
                    } catch {
                      // Clipboard unavailable
                    }
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-sky-200 bg-white px-2 py-0.5 text-[11px] font-medium text-[#0C2D48] hover:bg-[#E0F2FE]"
                >
                  <Copy className="h-3 w-3" />
                  {copiedUpi ? "Copied" : "Copy UPI"}
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="py-4">
            <QrCode className="mx-auto h-10 w-10 text-[#38BDF8]" />
            <p className="mt-2 text-sm font-bold text-[#0C2D48]">
              QR Code Upload Pending
            </p>
            <p className="mt-1 max-w-sm text-xs text-[#475569]">
              The organizer has not uploaded the {pkg.label} (₹{pkg.amountInr}) QR image yet.
              {qrPayment?.upiPayUri
                ? " You can pay directly using the UPI button below."
                : " Save your Registration ID and check your status link shortly."}
            </p>
          </div>
        )}

        {qrPayment?.upiPayUri && (
          <a
            href={qrPayment.upiPayUri}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#0C2D48] px-4 py-2.5 text-xs font-bold text-white hover:opacity-95"
          >
            <Smartphone className="h-4 w-4 text-[#38BDF8]" />
            Pay ₹{pkg.amountInr.toLocaleString("en-IN")} in UPI App
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}
      </div>

      {/* UTR Submission Form */}
      <form
        onSubmit={handleSubmitUtr}
        className="space-y-3 rounded-2xl border border-sky-200 bg-slate-50/80 p-4 text-left"
      >
        <div className="flex items-center gap-2 text-xs font-bold text-[#0C2D48]">
          <ShieldCheck className="h-4 w-4 text-[#10B981]" />
          <span>Already Paid ₹{pkg.amountInr}? Submit UTR to Verify Your Seat</span>
        </div>

        <div>
          <label
            htmlFor={`utr-${registration.registrationId}`}
            className="block text-xs font-semibold text-[#0C2D48]"
          >
            UPI UTR / Transaction Reference Number *
          </label>
          <input
            id={`utr-${registration.registrationId}`}
            type="text"
            required
            value={utr}
            onChange={(e) => setUtr(e.target.value.toUpperCase())}
            placeholder="e.g. 434512345678 (12-digit UPI Ref)"
            className="mt-1 w-full rounded-xl border border-sky-200 bg-white px-3.5 py-2.5 font-mono text-sm uppercase text-[#0C2D48] outline-none focus:border-[#38BDF8] focus:ring-2 focus:ring-[#38BDF8]/30"
          />
          <p className="mt-1 text-[11px] text-[#475569]">
            Found in your PhonePe / GPay / Paytm receipt as UTR / UPI Ref ID (8–40 characters).
          </p>
        </div>

        <label className="flex cursor-pointer items-start gap-2.5 text-xs text-[#475569]">
          <input
            type="checkbox"
            checked={confirmedPaid}
            onChange={(e) => setConfirmedPaid(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-sky-300 text-[#FF5722] focus:ring-[#38BDF8]"
          />
          <span>
            I confirm I have paid{" "}
            <strong className="text-[#0C2D48]">
              ₹{pkg.amountInr.toLocaleString("en-IN")}
            </strong>{" "}
            for <strong className="text-[#0C2D48]">{pkg.label}</strong>.
          </span>
        </label>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#FF5722] px-4 py-3 text-sm font-bold text-white shadow-sm hover:bg-[#e64a19] disabled:opacity-60"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Submitting Payment Reference...
            </>
          ) : (
            <>
              <CheckCircle2 className="h-4 w-4" />
              Submit Payment Reference (₹{pkg.amountInr})
            </>
          )}
        </button>
      </form>
    </div>
  );
}
