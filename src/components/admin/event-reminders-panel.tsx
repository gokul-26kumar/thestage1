"use client";

import { useMemo, useState } from "react";
import {
  BellRing,
  CalendarClock,
  CheckCircle2,
  Download,
  Loader2,
  Mail,
  MessageCircle,
  Search,
  Send,
} from "lucide-react";
import { EVENT_DETAILS, PACKAGES } from "@/lib/constants";
import {
  buildBulkBccMailtoUrl,
  buildEventReminderContent,
  buildMailtoUrl,
  buildWhatsAppUrl,
} from "@/lib/admin/communications";
import type { PaidParticipantReminderItem, ReminderStage } from "@/lib/types";
import { useAdminUi } from "./admin-ui-context";

interface ChannelStatus {
  emailConfigured: boolean;
  whatsappConfigured: boolean;
}

const STAGE_META: Record<
  ReminderStage,
  {
    tabLabel: string;
    title: string;
    subtitle: string;
    field: "confirmationSentAt" | "reminderJan8SentAt" | "reminderJan9SentAt";
  }
> = {
  confirmation: {
    tabLabel: "Paid Confirmations",
    title: "Paid Confirmation & Official Race Pass",
    subtitle: "Send registration confirmation & Official Race Pass download link.",
    field: "confirmationSentAt",
  },
  jan8: {
    tabLabel: "Jan 8 (2 Days Before)",
    title: "January 8, 2027 Reminder (2 Days Before Event)",
    subtitle: "2-days-to-go reminder via WhatsApp & Email with Race Pass link.",
    field: "reminderJan8SentAt",
  },
  jan9: {
    tabLabel: "Jan 9 (1 Day Before)",
    title: "January 9, 2027 Final Reminder (1 Day Before Event)",
    subtitle: "1-day-to-go final reporting reminder (5:30 AM IST at MES Ground, Bengaluru).",
    field: "reminderJan9SentAt",
  },
};

export function EventRemindersPanel({
  items,
  channelStatus,
  onUpdated,
}: {
  items: PaidParticipantReminderItem[];
  channelStatus?: ChannelStatus;
  onUpdated: () => void | Promise<void>;
}) {
  const [stage, setStage] = useState<ReminderStage>("confirmation");
  const [search, setSearch] = useState("");
  const [onlyPending, setOnlyPending] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmAutoSendOpen, setConfirmAutoSendOpen] = useState(false);
  const { pushToast, openRunnerDrawer } = useAdminUi();

  const meta = STAGE_META[stage];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (onlyPending && item[meta.field]) return false;
      if (!q) return true;
      return (
        item.full_name.toLowerCase().includes(q) ||
        item.registration_id.toLowerCase().includes(q) ||
        item.mobile.includes(q) ||
        item.whatsapp.includes(q) ||
        item.email.toLowerCase().includes(q)
      );
    });
  }, [items, meta.field, onlyPending, search]);

  const counts = useMemo(
    () => ({
      totalPaid: items.length,
      confirmSent: items.filter((i) => Boolean(i.confirmationSentAt)).length,
      jan8Sent: items.filter((i) => Boolean(i.reminderJan8SentAt)).length,
      jan9Sent: items.filter((i) => Boolean(i.reminderJan9SentAt)).length,
    }),
    [items]
  );

  const markSent = async (registrationIds: string[], channel = "whatsapp_email") => {
    const key = registrationIds.length === 1 ? registrationIds[0] : "bulk-mark";
    setBusyKey(key);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/reminders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "mark_sent",
          stage,
          registrationIds,
          channel,
        }),
      });
      const json = (await res.json()) as { error?: string; updatedCount?: number };
      if (!res.ok) throw new Error(json.error || "Failed marking reminder sent.");
      const msg = `Marked ${meta.tabLabel} as sent for ${json.updatedCount ?? registrationIds.length} participant(s).`;
      setNotice(msg);
      pushToast({ kind: "success", title: "Reminder tracking updated", detail: msg });
      await onUpdated();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed updating reminder status.";
      setError(msg);
      pushToast({ kind: "error", title: "Failed updating reminder", detail: msg });
    } finally {
      setBusyKey(null);
    }
  };

  const handleAutoSend = async (registrationIds: string[] = []) => {
    setBusyKey("auto-send");
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/reminders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "auto_send",
          stage,
          registrationIds,
        }),
      });
      const json = (await res.json()) as {
        error?: string;
        sentEmail?: number;
        sentWhatsApp?: number;
        targeted?: number;
        rateLimited?: boolean;
      };
      if (!res.ok) throw new Error(json.error || "Automated send failed.");
      if (json.rateLimited) {
        const msg = `Dispatched ${json.sentEmail ?? 0} email(s) before Hostinger SMTP hit its 451 rate limit. Remaining unsent participants stay queued.`;
        setError(msg);
        pushToast({ kind: "error", title: "SMTP rate limit reached", detail: msg });
      } else {
        const msg = `Auto-dispatched ${json.sentEmail ?? 0} Email(s) and ${json.sentWhatsApp ?? 0} WhatsApp message(s) across ${json.targeted ?? 0} runner(s).`;
        setNotice(msg);
        pushToast({ kind: "success", title: "Reminders dispatched", detail: msg });
      }
      await onUpdated();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Automated dispatch failed.";
      setError(msg);
      pushToast({ kind: "error", title: "Automated dispatch failed", detail: msg });
    } finally {
      setBusyKey(null);
    }
  };

  const unsentEmails = filtered.filter((i) => !i[meta.field]).map((i) => i.email);
  const sampleForBulk = filtered.find((i) => !i[meta.field]) ?? filtered[0];
  const bulkEmailContent = sampleForBulk
    ? buildEventReminderContent({
        stage,
        fullName: "Runner",
        registrationId: "Your TS1 Registration ID",
        packageId: sampleForBulk.package,
        tshirtSize: "Registered Size",
        statusUrl: `${
          typeof window !== "undefined" ? window.location.origin : "https://thestage1.com"
        }/register#status`,
      })
    : null;
  const bulkBccHref =
    bulkEmailContent && unsentEmails.length > 0
      ? buildBulkBccMailtoUrl(
          unsentEmails,
          bulkEmailContent.emailSubject.replace(" (Your TS1 Registration ID)", ""),
          bulkEmailContent.emailBody
        )
      : null;

  return (
    <section
      id="event-reminders"
      className="rounded-2xl border border-white/10 bg-[#0D0D0D] p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#1E1E1E] pb-4">
        <div>
          <div className="flex items-center gap-2">
            <BellRing className="h-4 w-4 text-[#FF5656]" />
            <h2 className="text-base font-bold text-white">
              Paid Runner Confirmations &amp; Event Reminders ({EVENT_DETAILS.eventShortDate})
            </h2>
          </div>
          <p className="mt-1 text-xs text-zinc-400">
            Event Date: <strong className="text-zinc-200">{EVENT_DETAILS.eventDateLabel}</strong>{" "}
            at {EVENT_DETAILS.venueFull} • Reminder schedule:{" "}
            <span className="text-emerald-300">Jan 8 (2 days before)</span> &amp;{" "}
            <span className="text-amber-300">Jan 9 (1 day before)</span> via Mail &amp; WhatsApp.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <a
            href="/api/admin/reminders?format=csv"
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#161616] px-3 py-1.5 font-semibold text-white hover:border-[#FF5656]/50"
          >
            <Download className="h-3.5 w-3.5 text-[#FF5656]" />
            Export Reminder CSV
          </a>
          {channelStatus?.emailConfigured || channelStatus?.whatsappConfigured ? (
            <button
              type="button"
              disabled={busyKey === "auto-send" || unsentEmails.length === 0}
              onClick={() => setConfirmAutoSendOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-pink-500 to-orange-500 px-3.5 py-1.5 font-bold text-white hover:opacity-95 disabled:opacity-50"
            >
              {busyKey === "auto-send" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              Auto-Send Pending ({unsentEmails.length})
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#141414] px-3 py-1.5 text-[11px] text-zinc-400">
              <CalendarClock className="h-3.5 w-3.5 text-amber-400" />
              Set SMTP_PASS (support@thestage1.com) on Hostinger to enable auto-emails with Race Pass attachments
            </span>
          )}
        </div>
      </div>

      {/* Summary Counters + Stage Tabs */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(["confirmation", "jan8", "jan9"] as ReminderStage[]).map((key) => {
            const m = STAGE_META[key];
            const sentCount =
              key === "confirmation"
                ? counts.confirmSent
                : key === "jan8"
                ? counts.jan8Sent
                : counts.jan9Sent;
            const active = stage === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setStage(key);
                  setNotice(null);
                  setError(null);
                }}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  active
                    ? "bg-[#FF5656] text-white"
                    : "border border-[#262626] bg-[#141414] text-zinc-300 hover:border-white/25 hover:text-white"
                }`}
              >
                {m.tabLabel}{" "}
                <span className="ml-1 font-mono text-[11px] opacity-90">
                  ({sentCount}/{counts.totalPaid})
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-zinc-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search paid runner..."
              className="rounded-xl border border-[#262626] bg-[#141414] py-1.5 pr-3 pl-8 text-xs text-white outline-none focus:border-[#FF5656]"
            />
          </div>
          <label className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#262626] bg-[#141414] px-3 py-1.5 text-xs text-zinc-300">
            <input
              type="checkbox"
              checked={onlyPending}
              onChange={(e) => setOnlyPending(e.target.checked)}
              className="accent-[#FF5656]"
            />
            Pending Only
          </label>
        </div>
      </div>

      {/* Stage Info + Bulk Actions */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1E1E1E] bg-[#121212] px-4 py-3 text-xs">
        <div>
          <p className="font-semibold text-white">{meta.title}</p>
          <p className="text-[11px] text-zinc-400">{meta.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {bulkBccHref && (
            <a
              href={bulkBccHref}
              className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/35 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/25"
            >
              <Mail className="h-3.5 w-3.5" />
              Email Pending ({unsentEmails.length} BCC)
            </a>
          )}
          {unsentEmails.length > 0 && (
            <button
              type="button"
              disabled={busyKey === "bulk-mark"}
              onClick={() =>
                void markSent(
                  filtered
                    .filter((i) => !i[meta.field])
                    .map((i) => i.registration_id),
                  "bulk_manual"
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-50"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Mark Filtered Pending Sent
            </button>
          )}
        </div>
      </div>

      {notice && (
        <div className="mt-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-xs text-emerald-300">
          {notice}
        </div>
      )}
      {error && (
        <div className="mt-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-300">
          {error}
        </div>
      )}

      {/* Paid Runners List */}
      <div className="mt-4 overflow-x-auto">
        {filtered.length === 0 ? (
          <p className="rounded-xl border border-[#1E1E1E] bg-[#121212] py-8 text-center text-xs text-zinc-500">
            No paid participants match this filter yet.
          </p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#1E1E1E] text-zinc-400">
              <tr>
                <th className="py-2.5 pr-4 font-semibold">Runner &amp; Reg ID</th>
                <th className="py-2.5 pr-4 font-semibold">Contacts</th>
                <th className="py-2.5 pr-4 font-semibold">Category &amp; Method</th>
                <th className="py-2.5 pr-4 font-semibold">{meta.tabLabel} Status</th>
                <th className="py-2.5 text-right font-semibold">Send Reminder</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E1E1E]">
              {filtered.map((item) => {
                const sentAt = item[meta.field];
                const content = buildEventReminderContent({
                  stage,
                  fullName: item.full_name,
                  registrationId: item.registration_id,
                  packageId: item.package,
                  tshirtSize: item.tshirt_size,
                  statusUrl: item.statusUrl,
                  transactionId: item.transaction_id,
                });
                const waHref = buildWhatsAppUrl(
                  item.whatsapp || item.mobile,
                  content.whatsappText
                );
                const mailHref = buildMailtoUrl(
                  item.email,
                  content.emailSubject,
                  content.emailBody
                );

                return (
                  <tr key={item.participant_id} className="hover:bg-[#141414]">
                    <td className="py-3 pr-4">
                      <p className="font-semibold text-white">{item.full_name}</p>
                      <button
                        type="button"
                        onClick={() => openRunnerDrawer(item.registration_id)}
                        className="font-mono text-[11px] font-semibold text-[#FF5656] hover:underline"
                      >
                        {item.registration_id}
                      </button>
                    </td>
                    <td className="py-3 pr-4">
                      <p className="font-mono text-[11px] text-zinc-300">
                        WA: {item.whatsapp || item.mobile}
                      </p>
                      <p className="text-[11px] text-zinc-500">{item.email}</p>
                    </td>
                    <td className="py-3 pr-4">
                      <p className="text-zinc-200">
                        {PACKAGES[item.package].distanceTag} • {item.tshirt_size}
                      </p>
                      <p className="font-mono text-[11px] text-zinc-500">
                        {item.source === "manual" ? "Cash / Manual" : "Gateway"}{" "}
                        {item.transaction_id ? `• ${item.transaction_id}` : ""}
                      </p>
                    </td>
                    <td className="py-3 pr-4">
                      {sentAt ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" />
                          Sent {new Date(sentAt).toLocaleDateString("en-IN")}
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
                          Pending
                        </span>
                      )}
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        <a
                          href={waHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500"
                        >
                          <MessageCircle className="h-3 w-3" />
                          WhatsApp
                        </a>
                        {channelStatus?.emailConfigured && stage === "confirmation" && (
                          <button
                            type="button"
                            disabled={busyKey === "auto-send"}
                            onClick={() => void handleAutoSend([item.registration_id])}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#FF5656] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#e54848] disabled:opacity-50"
                            title="Send official confirmation email from support@thestage1.com with PNG & PDF Race Pass attached"
                          >
                            <Send className="h-3 w-3" />
                            Send Pass Email
                          </button>
                        )}
                        <a
                          href={mailHref}
                          className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-sky-500"
                        >
                          <Mail className="h-3 w-3" />
                          Mail
                        </a>
                        {!sentAt && (
                          <button
                            type="button"
                            disabled={busyKey === item.registration_id}
                            onClick={() => void markSent([item.registration_id], "manual_click")}
                            className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-white/10 disabled:opacity-50"
                          >
                            Mark Sent
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {confirmAutoSendOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setConfirmAutoSendOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-white/15 bg-[#0D0D0D] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-bold text-white">
              Send {meta.tabLabel} to {unsentEmails.length} Pending Runner(s)?
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
              Emails dispatch via <span className="text-white">support@thestage1.com</span> with
              automatic BCC copies. If Hostinger SMTP hits a rate limit, unsent participants stay
              queued safely.
            </p>
            <div className="mt-5 flex justify-end gap-2 text-xs">
              <button
                type="button"
                onClick={() => setConfirmAutoSendOpen(false)}
                className="rounded-xl border border-white/15 px-3.5 py-2 font-semibold text-zinc-300 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmAutoSendOpen(false);
                  void handleAutoSend([]);
                }}
                className="rounded-xl bg-gradient-to-r from-pink-500 to-orange-500 px-4 py-2 font-bold text-white"
              >
                Send Batch
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
