"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Download,
  Loader2,
  Mail,
  MessageCircle,
  Search,
  Ticket,
  Trash2,
  X,
} from "lucide-react";
import { formatInrFromPaise, PACKAGES } from "@/lib/constants";
import type { ParticipantRecord, ParticipantWithAttempts } from "@/lib/types";
import { StatusBadge } from "@/components/status-badge";
import { useAdminUi } from "./admin-ui-context";

function RunnerQuickSearchInner({
  closeQuickSearch,
  openRunnerDrawer,
}: {
  closeQuickSearch: () => void;
  openRunnerDrawer: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ParticipantRecord[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const q = query.trim();
    if (!q) return;

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/admin/participants?search=${encodeURIComponent(q)}&page=1&pageSize=8`,
          { cache: "no-store" }
        );
        if (!res.ok) return;
        const json = (await res.json()) as { items?: ParticipantRecord[] };
        setResults(json.items ?? []);
      } catch {
        // Ignore transient search errors
      } finally {
        setLoading(false);
      }
    }, 180);

    return () => clearTimeout(timer);
  }, [query]);

  const displayedResults = query.trim() ? results : [];

  return (
    <div
      className="fixed inset-0 z-[75] flex items-start justify-center bg-black/75 p-4 pt-20 backdrop-blur-sm"
      onClick={closeQuickSearch}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-white/15 bg-[#0D0D0D] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 border-b border-[#1E1E1E] px-4 py-3">
          <Search className="h-4 w-4 text-[#FF5656]" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Lookup runner by TS1-ID, mobile number, or full name..."
            className="w-full bg-transparent text-sm text-white placeholder:text-zinc-500 focus:outline-none"
          />
          {loading && <Loader2 className="h-4 w-4 animate-spin text-zinc-400" />}
          <button
            type="button"
            onClick={closeQuickSearch}
            className="rounded-md border border-white/10 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400 hover:text-white"
          >
            ESC
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {!query.trim() ? (
            <p className="px-3 py-6 text-center text-xs text-zinc-500">
              Start typing a Registration ID (<code className="text-zinc-300">TS1-...</code>),
              phone number, or runner name.
            </p>
          ) : displayedResults.length === 0 && !loading ? (
            <p className="px-3 py-6 text-center text-xs text-zinc-500">
              No matching runners found.
            </p>
          ) : (
            <ul className="space-y-1">
              {displayedResults.map((item) => (
                <li key={item.participant_id}>
                  <button
                    type="button"
                    onClick={() => openRunnerDrawer(item.participant_id)}
                    className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-white/5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-white">
                        {item.full_name}{" "}
                        <span className="font-mono text-[#FF5656]">{item.registration_id}</span>
                      </p>
                      <p className="truncate font-mono text-[11px] text-zinc-400">
                        {item.mobile} • {PACKAGES[item.package].distanceTag} • T-Shirt{" "}
                        {item.tshirt_size}
                      </p>
                    </div>
                    <StatusBadge status={item.payment_status} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

export function RunnerQuickSearchModal() {
  const { quickSearchOpen, closeQuickSearch, openRunnerDrawer } = useAdminUi();
  if (!quickSearchOpen) return null;
  return (
    <RunnerQuickSearchInner
      closeQuickSearch={closeQuickSearch}
      openRunnerDrawer={openRunnerDrawer}
    />
  );
}

function RunnerDetailDrawerInner({
  drawerTargetId,
  onMutated,
}: {
  drawerTargetId: string;
  onMutated?: () => void;
}) {
  const { closeRunnerDrawer, pushToast, bumpDrawerRevision } = useAdminUi();
  const [detail, setDetail] = useState<ParticipantWithAttempts | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const loadDetail = useCallback(async (id: string) => {
    setLoading(true);
    setConfirmDelete(false);
    try {
      const res = await fetch(`/api/admin/participants?id=${encodeURIComponent(id)}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        setDetail(null);
        return;
      }
      const json = (await res.json()) as ParticipantWithAttempts;
      setDetail(json);
    } catch {
      setDetail(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => void loadDetail(drawerTargetId), 0);
    return () => window.clearTimeout(t);
  }, [drawerTargetId, loadDetail]);

  const participant = detail?.participant ?? null;
  const attempts = detail?.paymentAttempts ?? [];
  const latestMeta = attempts[0]?.raw_metadata ?? {};

  const handleAction = async (action: "resend_pass" | "retry_email" | "delete") => {
    if (!participant) return;
    setBusyAction(action);
    try {
      if (action === "resend_pass") {
        const res = await fetch("/api/admin/reminders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "auto_send",
            stage: "confirmation",
            registrationIds: [participant.registration_id],
          }),
        });
        const json = (await res.json()) as {
          sentEmail?: number;
          errors?: string[];
          error?: string;
        };
        if (!res.ok || !json.sentEmail) {
          throw new Error(json.errors?.[0] || json.error || "Unable to send Race Pass email.");
        }
        pushToast({
          kind: "success",
          title: `Race Pass emailed to ${participant.registration_id}`,
          detail: `Delivered from support@thestage1.com to ${participant.email}`,
        });
      } else if (action === "retry_email") {
        const res = await fetch("/api/admin/payments/share-link", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            registrationId: participant.registration_id,
            channel: "auto_email",
          }),
        });
        const json = (await res.json()) as {
          autoSendResult?: { sent: boolean; detail?: string };
          error?: string;
        };
        if (!res.ok || !json.autoSendResult?.sent) {
          throw new Error(
            json.autoSendResult?.detail || json.error || "Unable to send retry payment email."
          );
        }
        pushToast({
          kind: "success",
          title: `Retry link emailed to ${participant.registration_id}`,
          detail: json.autoSendResult.detail,
        });
      } else if (action === "delete") {
        const res = await fetch("/api/admin/participants", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            registrationId: participant.registration_id,
            reason: "Removed from Runner Detail Drawer",
          }),
        });
        const json = (await res.json()) as { error?: string };
        if (!res.ok) {
          throw new Error(json.error || "Failed deleting participant.");
        }
        pushToast({
          kind: "success",
          title: `Removed ${participant.registration_id}`,
          detail: `${participant.full_name} has been deleted from active registrations.`,
        });
        bumpDrawerRevision();
        onMutated?.();
        closeRunnerDrawer();
        return;
      }

      await loadDetail(participant.registration_id);
      bumpDrawerRevision();
      onMutated?.();
    } catch (err) {
      pushToast({
        kind: "error",
        title: "Action failed",
        detail: err instanceof Error ? err.message : "Unexpected error",
      });
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex justify-end bg-black/75 backdrop-blur-sm"
      onClick={closeRunnerDrawer}
    >
      <aside
        aria-label="Runner Details"
        className="flex h-full w-full max-w-lg flex-col border-l border-white/10 bg-[#0D0D0D] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#1E1E1E] px-5 py-4">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-widest text-zinc-400">
              Runner Profile &amp; Payment Timeline
            </p>
            <h2 className="mt-0.5 text-base font-extrabold text-white">
              {participant ? participant.full_name : drawerTargetId}
            </h2>
          </div>
          <button
            type="button"
            onClick={closeRunnerDrawer}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
            aria-label="Close drawer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5 text-xs">
          {loading ? (
            <div className="flex items-center justify-center py-20 text-zinc-400">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#FF5656]" />
              Loading runner record...
            </div>
          ) : !participant ? (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-rose-200">
              Participant record could not be loaded.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#1E1E1E] bg-[#141414] p-3.5">
                <div>
                  <p className="font-mono text-sm font-bold text-white">
                    {participant.registration_id}
                  </p>
                  <p className="mt-0.5 text-[11px] text-zinc-400">
                    {PACKAGES[participant.package].label} •{" "}
                    <span className="tabular-nums font-semibold text-zinc-200">
                      {formatInrFromPaise(participant.amount)}
                    </span>
                  </p>
                </div>
                <StatusBadge status={participant.payment_status} />
              </div>

              <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#1E1E1E] bg-[#121212] p-4">
                <div>
                  <p className="text-[10px] uppercase text-zinc-500">Mobile</p>
                  <p className="mt-0.5 font-mono font-semibold text-white">
                    {participant.mobile}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase text-zinc-500">WhatsApp</p>
                  <p className="mt-0.5 font-mono font-semibold text-white">
                    {participant.whatsapp}
                  </p>
                </div>
                <div className="col-span-2">
                  <p className="text-[10px] uppercase text-zinc-500">Email</p>
                  <p className="mt-0.5 break-all font-semibold text-white">
                    {participant.email}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase text-zinc-500">Age / Gender</p>
                  <p className="mt-0.5 text-zinc-200">
                    {participant.age} yrs • {participant.gender}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase text-zinc-500">T-Shirt Size</p>
                  <p className="mt-0.5 font-bold text-[#FF5656]">{participant.tshirt_size}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase text-zinc-500">City</p>
                  <p className="mt-0.5 text-zinc-200">{participant.city}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase text-zinc-500">Emergency Contact</p>
                  <p className="mt-0.5 font-mono text-zinc-200">
                    {participant.emergency_contact}
                  </p>
                </div>
              </div>

              {/* Email & Reminder Delivery Badges */}
              <div className="rounded-xl border border-[#1E1E1E] bg-[#121212] p-4">
                <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Communication &amp; Delivery Status
                </p>
                <div className="flex flex-wrap gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                      typeof latestMeta.confirmationEmailSentAt === "string"
                        ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-300"
                        : "border-white/10 bg-white/5 text-zinc-400"
                    }`}
                  >
                    <CheckCircle2 className="h-3 w-3" />
                    {typeof latestMeta.confirmationEmailSentAt === "string"
                      ? `Pass Emailed ${new Date(
                          latestMeta.confirmationEmailSentAt
                        ).toLocaleDateString("en-IN")}`
                      : "Pass Email Not Sent"}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                      typeof latestMeta.retryEmailSentAt === "string"
                        ? "border-sky-500/30 bg-sky-500/15 text-sky-300"
                        : "border-white/10 bg-white/5 text-zinc-400"
                    }`}
                  >
                    <Mail className="h-3 w-3" />
                    {typeof latestMeta.retryEmailSentAt === "string"
                      ? `Retry Link Emailed ${new Date(
                          latestMeta.retryEmailSentAt
                        ).toLocaleDateString("en-IN")}`
                      : "Retry Email Not Sent"}
                  </span>
                </div>
              </div>

              {/* Payment Attempts */}
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Payment Attempts ({attempts.length})
                </p>
                {attempts.map((a) => (
                  <div
                    key={a.payment_id}
                    className="rounded-xl border border-[#1E1E1E] bg-[#121212] p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-white">
                        {a.merchant_reference_id}
                      </span>
                      <StatusBadge status={a.payment_status} />
                    </div>
                    <p className="mt-1 text-[11px] text-zinc-400">
                      Source: <span className="uppercase text-zinc-200">{a.source}</span> • Txn:{" "}
                      <span className="font-mono text-zinc-200">
                        {a.transaction_id ||
                          (typeof a.raw_metadata?.submittedUtr === "string"
                            ? a.raw_metadata.submittedUtr
                            : "—")}
                      </span>
                    </p>
                    <p className="mt-0.5 text-[10px] text-zinc-500">
                      Updated {new Date(a.updated_at).toLocaleString("en-IN")}
                    </p>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Footer Actions */}
        {participant && (
          <div className="border-t border-[#1E1E1E] bg-[#111111] px-5 py-3.5">
            {confirmDelete ? (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-rose-300">
                  Permanently remove {participant.registration_id}?
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="rounded-lg border border-white/15 px-3 py-1.5 font-semibold text-zinc-300 hover:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => void handleAction("delete")}
                    className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 font-bold text-white hover:bg-rose-500 disabled:opacity-60"
                  >
                    {busyAction === "delete" && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    )}
                    Confirm Delete
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  {participant.payment_status === "paid" ? (
                    <>
                      <a
                        href={`/api/race-pass?ref=${encodeURIComponent(
                          participant.registration_id
                        )}&format=png`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 font-bold text-white hover:bg-emerald-500"
                      >
                        <Ticket className="h-3.5 w-3.5" />
                        PNG Pass
                      </a>
                      <a
                        href={`/api/race-pass?ref=${encodeURIComponent(
                          participant.registration_id
                        )}&format=pdf&download=1`}
                        className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 font-semibold text-white hover:border-white/30"
                      >
                        <Download className="h-3.5 w-3.5" />
                        PDF
                      </a>
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() => void handleAction("resend_pass")}
                        className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-3 py-1.5 font-bold text-white hover:bg-sky-500 disabled:opacity-60"
                      >
                        {busyAction === "resend_pass" ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Mail className="h-3.5 w-3.5" />
                        )}
                        Email Pass
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() => void handleAction("retry_email")}
                        className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-3 py-1.5 font-bold text-white hover:bg-sky-500 disabled:opacity-60"
                      >
                        {busyAction === "retry_email" ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Mail className="h-3.5 w-3.5" />
                        )}
                        Email Retry Link
                      </button>
                      <a
                        href={`https://wa.me/91${(participant.whatsapp || participant.mobile).replace(
                          /\D/g,
                          ""
                        )}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-3 py-1.5 font-semibold text-emerald-300 hover:bg-emerald-500/25"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        WhatsApp
                      </a>
                    </>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-500/35 bg-rose-500/15 px-2.5 py-1.5 font-semibold text-rose-300 hover:bg-rose-500/25"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              </div>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}

export function RunnerDetailDrawer({ onMutated }: { onMutated?: () => void }) {
  const { drawerTargetId } = useAdminUi();
  if (!drawerTargetId) return null;
  return (
    <RunnerDetailDrawerInner
      key={drawerTargetId}
      drawerTargetId={drawerTargetId}
      onMutated={onMutated}
    />
  );
}
