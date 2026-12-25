"use client";

import { useEffect, useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  Loader2,
  Mail,
  MessageCircle,
  RefreshCw,
  Send,
  Smartphone,
  X,
} from "lucide-react";

export interface ShareLinkTarget {
  registrationId: string;
  fullName: string;
  mobile: string;
  whatsapp?: string;
  email: string;
  paymentStatus: string;
}

interface ShareLinkResponse {
  ok: boolean;
  registrationId: string;
  fullName: string;
  mobile: string;
  whatsapp: string;
  email: string;
  merchantReferenceId: string;
  paymentStatus: string;
  checkoutCreated: boolean;
  gatewayError: string | null;
  statusUrl: string;
  whatsappUrl: string;
  smsUrl: string;
  mailtoUrl: string;
  content: {
    whatsappText: string;
    smsText: string;
    emailSubject: string;
    emailBody: string;
  };
  channelStatus?: {
    emailConfigured: boolean;
    whatsappConfigured: boolean;
  };
}

export function SharePaymentLinkModal({
  target,
  onClose,
  onShared,
}: {
  target: ShareLinkTarget | null;
  onClose: () => void;
  onShared?: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<ShareLinkResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [autoNotice, setAutoNotice] = useState<string | null>(null);

  const generateLink = async (
    regId: string,
    channel: "whatsapp" | "sms" | "email" | "copy" | "auto_email" | "auto_whatsapp",
    forceNewAttempt = false
  ) => {
    setLoading(true);
    setError(null);
    setAutoNotice(null);
    try {
      const res = await fetch("/api/admin/payments/share-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          registrationId: regId,
          channel,
          forceNewAttempt,
        }),
      });
      const json = (await res.json()) as ShareLinkResponse & {
        error?: string;
        autoSendResult?: { sent: boolean; detail?: string } | null;
      };
      if (!res.ok) {
        throw new Error(json.error || "Unable to prepare retry payment link.");
      }
      setData(json);
      if (json.autoSendResult) {
        setAutoNotice(
          json.autoSendResult.sent
            ? "Sent directly via server API!"
            : json.autoSendResult.detail || "API send unavailable; use 1-click button below."
        );
      }
      onShared?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed preparing share link.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!target) {
      setData(null);
      setError(null);
      setAutoNotice(null);
      return;
    }
    void generateLink(target.registrationId, "whatsapp", false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target?.registrationId]);

  if (!target) return null;

  const copyValue = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(key);
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      setError("Clipboard blocked by browser. Copy directly from the text box.");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <div className="my-8 w-full max-w-xl rounded-2xl border border-[#262626] bg-[#0D0D0D] p-6 text-white shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-[#1E1E1E] pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
              <Send className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">
                Share Retry Payment Link
              </h3>
              <p className="text-xs text-[#A1A1AA]">
                {target.fullName} •{" "}
                <span className="font-mono text-white">{target.registrationId}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/10 p-1.5 text-[#A1A1AA] hover:bg-white/5 hover:text-white"
            aria-label="Close share payment link modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          {loading && !data && (
            <div className="flex items-center justify-center gap-2 py-8 text-xs text-[#A1A1AA]">
              <Loader2 className="h-4 w-4 animate-spin text-[#FF5656]" />
              Preparing active checkout session &amp; personalized payment link...
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-3 py-2 text-xs text-rose-200">
              {error}
            </div>
          )}

          {autoNotice && (
            <div className="rounded-xl border border-sky-500/30 bg-sky-950/40 px-3 py-2 text-xs text-sky-200">
              {autoNotice}
            </div>
          )}

          {data && (
            <>
              <div className="rounded-xl border border-[#262626] bg-[#141414] p-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[#A1A1AA]">
                    Active Order:{" "}
                    <strong className="font-mono text-white">
                      {data.merchantReferenceId || "—"}
                    </strong>
                  </span>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() =>
                      void generateLink(target.registrationId, "whatsapp", true)
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-white/5"
                  >
                    <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
                    Regenerate Fresh Order
                  </button>
                </div>
                {data.gatewayError && (
                  <p className="mt-2 text-[11px] text-amber-300">
                    Gateway notice: {data.gatewayError}
                  </p>
                )}
                <div className="mt-2.5 flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={data.statusUrl}
                    className="w-full rounded-lg border border-[#262626] bg-black/50 px-2.5 py-1.5 font-mono text-[11px] text-emerald-300"
                  />
                  <button
                    type="button"
                    onClick={() => void copyValue("link", data.statusUrl)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-white/10"
                  >
                    {copiedField === "link" ? (
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    Copy URL
                  </button>
                </div>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-3">
                <a
                  href={data.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2.5 text-xs font-bold text-white hover:bg-emerald-500"
                >
                  <MessageCircle className="h-4 w-4" />
                  WhatsApp ({data.whatsapp || data.mobile})
                </a>
                <a
                  href={data.smsUrl}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2.5 text-xs font-bold text-white hover:bg-indigo-500"
                >
                  <Smartphone className="h-4 w-4" />
                  SMS / Message
                </a>
                <a
                  href={data.mailtoUrl}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-3 py-2.5 text-xs font-bold text-white hover:bg-sky-500"
                >
                  <Mail className="h-4 w-4" />
                  Email Runner
                </a>
              </div>

              {(data.channelStatus?.emailConfigured ||
                data.channelStatus?.whatsappConfigured) && (
                <div className="flex flex-wrap gap-2">
                  {data.channelStatus.emailConfigured && (
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() =>
                        void generateLink(target.registrationId, "auto_email", false)
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:opacity-95 disabled:opacity-60"
                    >
                      {loading ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Mail className="h-3.5 w-3.5" />
                      )}
                      Auto-Send Formal Email from support@thestage1.com
                    </button>
                  )}
                  {data.channelStatus.whatsappConfigured && (
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() =>
                        void generateLink(target.registrationId, "auto_whatsapp", false)
                      }
                      className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25"
                    >
                      Auto-Send WhatsApp Now
                    </button>
                  )}
                </div>
              )}

              <div>
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
                    Ready Message Preview
                  </label>
                  <button
                    type="button"
                    onClick={() => void copyValue("msg", data.content.whatsappText)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#FF5656] hover:underline"
                  >
                    {copiedField === "msg" ? "Copied!" : "Copy Full Message"}
                  </button>
                </div>
                <textarea
                  readOnly
                  rows={6}
                  value={data.content.whatsappText}
                  className="mt-1.5 w-full rounded-xl border border-[#262626] bg-[#141414] p-3 text-xs text-[#E4E4E7]"
                />
              </div>

              <div className="flex items-center justify-between border-t border-[#1E1E1E] pt-3">
                <a
                  href={data.statusUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#A1A1AA] hover:text-white"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Preview Payment Page
                </a>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-white/15 px-4 py-2 text-xs font-semibold text-white hover:bg-white/5"
                >
                  Close
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
