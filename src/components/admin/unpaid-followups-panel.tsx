"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  CheckSquare,
  Loader2,
  Mail,
  Search,
  Send,
  Square,
  Trash2,
} from "lucide-react";
import { formatInrFromPaise, PACKAGES } from "@/lib/constants";
import type { PaymentAttemptWithParticipant } from "@/lib/types";
import { StatusBadge } from "@/components/status-badge";
import { useAdminUi } from "./admin-ui-context";
import type { DeleteParticipantTarget } from "./delete-participant-modal";
import type { ShareLinkTarget } from "./share-payment-link-modal";

export function UnpaidFollowUpsPanel({
  items,
  emailConfigured,
  emailingKey,
  onAutoEmail,
  onShareModal,
  onDeleteSingle,
  onBulkDeleted,
  onSelectionChange,
}: {
  items: PaymentAttemptWithParticipant[];
  emailConfigured: boolean;
  emailingKey: string | null;
  onAutoEmail: (registrationId?: string) => Promise<void>;
  onShareModal: (target: ShareLinkTarget) => void;
  onDeleteSingle: (target: DeleteParticipantTarget) => void;
  onBulkDeleted: () => Promise<void>;
  onSelectionChange?: (hasSelection: boolean) => void;
}) {
  const { pushToast, openRunnerDrawer } = useAdminUi();
  const [search, setSearch] = useState("");
  const [hideAlreadyPaid, setHideAlreadyPaid] = useState(false);
  const [onlyUnsentEmail, setOnlyUnsentEmail] = useState(false);
  const [selectedRegIds, setSelectedRegIds] = useState<string[]>([]);
  const [confirmBulkEmailOpen, setConfirmBulkEmailOpen] = useState(false);
  const [confirmBulkDeleteOpen, setConfirmBulkDeleteOpen] = useState(false);
  const [bulkDeleting, setBulkDeleting] = useState(false);

  const updateSelection = (next: string[]) => {
    setSelectedRegIds(next);
    onSelectionChange?.(next.length > 0);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      const p = item.participant;
      if (!p) return false;
      if (hideAlreadyPaid && (item.alreadyPaidRegIds?.length ?? 0) > 0) return false;
      if (onlyUnsentEmail && typeof item.raw_metadata?.retryEmailSentAt === "string") {
        return false;
      }
      if (!q) return true;
      return (
        p.registration_id.toLowerCase().includes(q) ||
        p.full_name.toLowerCase().includes(q) ||
        p.mobile.includes(q) ||
        p.whatsapp.includes(q) ||
        p.email.toLowerCase().includes(q)
      );
    });
  }, [hideAlreadyPaid, items, onlyUnsentEmail, search]);

  const unsentTotal = useMemo(
    () =>
      items.filter(
        (i) =>
          typeof i.raw_metadata?.retryEmailSentAt !== "string" &&
          (i.alreadyPaidRegIds?.length ?? 0) === 0
      ).length,
    [items]
  );

  const alreadyPaidCount = useMemo(
    () => items.filter((i) => (i.alreadyPaidRegIds?.length ?? 0) > 0).length,
    [items]
  );

  const toggleRow = (regId: string) => {
    if (selectedRegIds.includes(regId)) {
      updateSelection(selectedRegIds.filter((id) => id !== regId));
    } else {
      updateSelection([...selectedRegIds, regId]);
    }
  };

  const selectAlreadyPaidDuplicates = () => {
    const ids = items
      .filter((i) => (i.alreadyPaidRegIds?.length ?? 0) > 0 && i.participant?.registration_id)
      .map((i) => i.participant!.registration_id);
    if (ids.length === 0) {
      pushToast({
        kind: "info",
        title: "No paid-elsewhere duplicates found",
        detail: "None of the unpaid rows match an existing paid participant.",
      });
      return;
    }
    updateSelection(ids);
    pushToast({
      kind: "info",
      title: `Selected ${ids.length} superseded duplicate row(s)`,
      detail: "These runners already paid under another Registration ID.",
    });
  };

  const executeBulkDelete = async () => {
    if (selectedRegIds.length === 0) return;
    setBulkDeleting(true);
    try {
      const res = await fetch("/api/admin/participants", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          registrationIds: selectedRegIds,
          reason: "Bulk cleanup of duplicate/uninterested unpaid registrations",
        }),
      });
      const json = (await res.json()) as {
        error?: string;
        deleted?: Array<{ registrationId: string }>;
        skippedPaid?: string[];
      };
      if (!res.ok) {
        throw new Error(json.error || "Bulk cleanup failed.");
      }
      const deletedCount = json.deleted?.length ?? 0;
      const skippedCount = json.skippedPaid?.length ?? 0;
      pushToast({
        kind: "success",
        title: `Removed ${deletedCount} unpaid registration(s)`,
        detail:
          skippedCount > 0
            ? `${skippedCount} paid entry was protected and skipped.`
            : "Dashboard queue and capacity updated.",
      });
      updateSelection([]);
      setConfirmBulkDeleteOpen(false);
      await onBulkDeleted();
    } catch (err) {
      pushToast({
        kind: "error",
        title: "Bulk cleanup failed",
        detail: err instanceof Error ? err.message : "Unexpected error",
      });
    } finally {
      setBulkDeleting(false);
    }
  };

  return (
    <section className="rounded-2xl border border-amber-500/25 bg-[#0D0D0D] p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#1E1E1E] pb-4">
        <div>
          <h2 className="text-base font-bold text-white">
            Unpaid &amp; Failed Payment Follow-Ups ({items.length})
          </h2>
          <p className="mt-1 text-xs text-zinc-400">
            Reshare Cashfree payment links directly from{" "}
            <span className="text-zinc-200">support@thestage1.com</span>, WhatsApp, or SMS.{" "}
            {alreadyPaidCount > 0 && (
              <span className="text-emerald-300">
                {alreadyPaidCount} row(s) already paid on another Registration ID.
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {alreadyPaidCount > 0 && (
            <button
              type="button"
              onClick={selectAlreadyPaidDuplicates}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Select Paid Duplicates ({alreadyPaidCount})
            </button>
          )}
          {selectedRegIds.length > 0 && (
            <button
              type="button"
              onClick={() => setConfirmBulkDeleteOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-500"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Remove Selected ({selectedRegIds.length})
            </button>
          )}
          {emailConfigured && (
            <button
              type="button"
              disabled={emailingKey === "bulk-email-pending" || items.length === 0}
              onClick={() => setConfirmBulkEmailOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 px-3.5 py-1.5 text-xs font-bold text-white hover:opacity-95 disabled:opacity-60"
            >
              {emailingKey === "bulk-email-pending" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Mail className="h-3.5 w-3.5" />
              )}
              Auto-Email Unsent Pending ({unsentTotal})
            </button>
          )}
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="my-4 flex flex-wrap items-center justify-between gap-3">
        <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-zinc-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by Reg ID, name, mobile, email..."
            className="h-9 w-full rounded-xl border border-[#262626] bg-[#141414] pr-3 pl-8 text-xs text-white placeholder:text-zinc-500 focus:border-[#FF5656] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-300">
          <label className="inline-flex cursor-pointer items-center gap-1.5">
            <input
              type="checkbox"
              checked={hideAlreadyPaid}
              onChange={(e) => setHideAlreadyPaid(e.target.checked)}
              className="accent-[#FF5656]"
            />
            Hide Already-Paid Duplicates
          </label>
          <label className="inline-flex cursor-pointer items-center gap-1.5">
            <input
              type="checkbox"
              checked={onlyUnsentEmail}
              onChange={(e) => setOnlyUnsentEmail(e.target.checked)}
              className="accent-[#FF5656]"
            />
            Only Unsent Emails
          </label>
          {selectedRegIds.length > 0 && (
            <button
              type="button"
              onClick={() => updateSelection([])}
              className="text-[11px] font-semibold text-zinc-400 underline hover:text-white"
            >
              Clear selection ({selectedRegIds.length})
            </button>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="rounded-xl border border-[#1E1E1E] bg-[#121212] py-8 text-center text-xs text-zinc-400">
          No unpaid follow-ups match the current filters.
        </p>
      ) : (
        <>
          {/* Mobile Card Layout (< md) */}
          <div className="space-y-3 md:hidden">
            {filtered.map((item) => {
              const p = item.participant!;
              const regId = p.registration_id;
              const checked = selectedRegIds.includes(regId);
              const paidElsewhere = item.alreadyPaidRegIds ?? [];
              return (
                <div
                  key={item.payment_id}
                  className="rounded-xl border border-[#1E1E1E] bg-[#121212] p-3.5 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2">
                      <button
                        type="button"
                        onClick={() => toggleRow(regId)}
                        className="mt-0.5 text-zinc-400 hover:text-white"
                        aria-label={`Select ${regId}`}
                      >
                        {checked ? (
                          <CheckSquare className="h-4 w-4 text-[#FF5656]" />
                        ) : (
                          <Square className="h-4 w-4" />
                        )}
                      </button>
                      <div>
                        <p className="font-bold text-white">{p.full_name}</p>
                        <button
                          type="button"
                          onClick={() => openRunnerDrawer(regId)}
                          className="font-mono text-[11px] font-semibold text-[#FF5656] hover:underline"
                        >
                          {regId}
                        </button>
                      </div>
                    </div>
                    <StatusBadge status={item.payment_status} />
                  </div>

                  <p className="mt-2 font-mono text-[11px] text-zinc-400">
                    {p.whatsapp || p.mobile} • {PACKAGES[p.package].distanceTag} •{" "}
                    {formatInrFromPaise(item.amount)}
                  </p>
                  <p className="truncate text-[11px] text-zinc-500">{p.email}</p>

                  {(paidElsewhere.length > 0 || (item.duplicatePendingCount ?? 1) > 1) && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {paidElsewhere.length > 0 && (
                        <button
                          type="button"
                          onClick={() => openRunnerDrawer(paidElsewhere[0]!)}
                          className="rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300"
                        >
                          Paid on {paidElsewhere[0]}
                        </button>
                      )}
                      {(item.duplicatePendingCount ?? 1) > 1 && (
                        <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                          Duplicate x{item.duplicatePendingCount}
                        </span>
                      )}
                    </div>
                  )}

                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    {emailConfigured && (
                      <button
                        type="button"
                        disabled={emailingKey === regId}
                        onClick={() => void onAutoEmail(regId)}
                        className="inline-flex h-8 items-center gap-1 rounded-lg bg-sky-600 px-2.5 text-[11px] font-bold text-white hover:bg-sky-500 disabled:opacity-60"
                      >
                        <Mail className="h-3 w-3" />
                        Email Link
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        onShareModal({
                          registrationId: regId,
                          fullName: p.full_name,
                          mobile: p.mobile,
                          whatsapp: p.whatsapp,
                          email: p.email,
                          paymentStatus: item.payment_status,
                        })
                      }
                      className="inline-flex h-8 items-center gap-1 rounded-lg bg-amber-500 px-2.5 text-[11px] font-bold text-black"
                    >
                      <Send className="h-3 w-3" />
                      WA / SMS
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onDeleteSingle({
                          participantId: item.participant_id,
                          registrationId: regId,
                          fullName: p.full_name,
                          paymentStatus: item.payment_status,
                        })
                      }
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-rose-500/35 bg-rose-500/15 px-2.5 text-[11px] font-semibold text-rose-300"
                    >
                      <Trash2 className="h-3 w-3" />
                      Remove
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table (>= md) */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#1E1E1E] text-zinc-400">
                  <th className="w-8 py-2.5 pr-2">
                    <button
                      type="button"
                      onClick={() => {
                        const visibleIds = filtered
                          .map((f) => f.participant?.registration_id)
                          .filter((id): id is string => Boolean(id));
                        if (selectedRegIds.length === visibleIds.length) {
                          updateSelection([]);
                        } else {
                          updateSelection(visibleIds);
                        }
                      }}
                      className="text-zinc-400 hover:text-white"
                      aria-label="Toggle select all visible rows"
                    >
                      {selectedRegIds.length > 0 &&
                      selectedRegIds.length === filtered.length ? (
                        <CheckSquare className="h-4 w-4 text-[#FF5656]" />
                      ) : (
                        <Square className="h-4 w-4" />
                      )}
                    </button>
                  </th>
                  <th className="py-2.5 pr-3 font-semibold">Runner &amp; Reg ID</th>
                  <th className="py-2.5 pr-3 font-semibold">Contact</th>
                  <th className="py-2.5 pr-3 font-semibold">Category</th>
                  <th className="py-2.5 pr-3 font-semibold">Status &amp; Duplicate Signals</th>
                  <th className="py-2.5 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E1E1E]">
                {filtered.map((item) => {
                  const p = item.participant!;
                  const regId = p.registration_id;
                  const checked = selectedRegIds.includes(regId);
                  const paidElsewhere = item.alreadyPaidRegIds ?? [];
                  return (
                    <tr key={item.payment_id} className="hover:bg-[#141414]">
                      <td className="py-3 pr-2 align-top">
                        <button
                          type="button"
                          onClick={() => toggleRow(regId)}
                          className="mt-0.5 text-zinc-400 hover:text-white"
                          aria-label={`Select ${regId}`}
                        >
                          {checked ? (
                            <CheckSquare className="h-4 w-4 text-[#FF5656]" />
                          ) : (
                            <Square className="h-4 w-4" />
                          )}
                        </button>
                      </td>
                      <td className="py-3 pr-3">
                        <p className="font-semibold text-white">{p.full_name}</p>
                        <button
                          type="button"
                          onClick={() => openRunnerDrawer(regId)}
                          className="font-mono text-[11px] font-semibold text-[#FF5656] hover:underline"
                        >
                          {regId}
                        </button>
                      </td>
                      <td className="py-3 pr-3">
                        <p className="font-mono text-[11px] text-zinc-300">
                          {p.whatsapp || p.mobile}
                        </p>
                        <p className="text-[11px] text-zinc-500">{p.email}</p>
                      </td>
                      <td className="py-3 pr-3 tabular-nums text-zinc-300">
                        {PACKAGES[p.package].distanceTag} •{" "}
                        {formatInrFromPaise(item.amount)}
                      </td>
                      <td className="py-3 pr-3">
                        <div className="flex flex-wrap items-center gap-1.5">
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
                          {paidElsewhere.length > 0 && (
                            <button
                              type="button"
                              onClick={() => openRunnerDrawer(paidElsewhere[0]!)}
                              className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300 hover:bg-emerald-500/25"
                            >
                              Already Paid ({paidElsewhere[0]})
                            </button>
                          )}
                          {(item.duplicatePendingCount ?? 1) > 1 && (
                            <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                              Duplicate x{item.duplicatePendingCount}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          {emailConfigured && (
                            <button
                              type="button"
                              disabled={emailingKey === regId}
                              onClick={() => void onAutoEmail(regId)}
                              className="inline-flex h-8 items-center gap-1 rounded-lg bg-sky-600 px-2.5 text-[11px] font-bold text-white hover:bg-sky-500 disabled:opacity-60"
                            >
                              {emailingKey === regId ? (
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
                              onShareModal({
                                registrationId: regId,
                                fullName: p.full_name,
                                mobile: p.mobile,
                                whatsapp: p.whatsapp,
                                email: p.email,
                                paymentStatus: item.payment_status,
                              })
                            }
                            className="inline-flex h-8 items-center gap-1 rounded-lg bg-amber-500 px-2.5 text-[11px] font-bold text-black hover:bg-amber-400"
                          >
                            <Send className="h-3 w-3" />
                            WA / SMS
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onDeleteSingle({
                                participantId: item.participant_id,
                                registrationId: regId,
                                fullName: p.full_name,
                                paymentStatus: item.payment_status,
                              })
                            }
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-rose-500/35 bg-rose-500/15 px-2.5 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/25"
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
        </>
      )}

      {/* Pre-Send Bulk Email Confirmation Modal */}
      {confirmBulkEmailOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setConfirmBulkEmailOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-white/15 bg-[#0D0D0D] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <Mail className="mt-0.5 h-5 w-5 shrink-0 text-sky-400" />
              <div>
                <h3 className="text-sm font-bold text-white">
                  Send Bulk Retry Payment Emails?
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                  This will email unsent unpaid registrations directly from{" "}
                  <span className="text-white">support@thestage1.com</span> (with BCC copy to{" "}
                  <span className="text-white">support@thestage1.com</span>). Already-emailed
                  rows are skipped automatically, and bulk sending pauses cleanly if Hostinger
                  SMTP reports a <code className="text-amber-300">451</code> rate limit.
                </p>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2 text-xs">
              <button
                type="button"
                onClick={() => setConfirmBulkEmailOpen(false)}
                className="rounded-xl border border-white/15 px-3.5 py-2 font-semibold text-zinc-300 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmBulkEmailOpen(false);
                  void onAutoEmail();
                }}
                className="rounded-xl bg-sky-600 px-4 py-2 font-bold text-white hover:bg-sky-500"
              >
                Confirm &amp; Send
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Delete Confirmation Modal */}
      {confirmBulkDeleteOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setConfirmBulkDeleteOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-rose-500/30 bg-[#0D0D0D] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
              <div>
                <h3 className="text-sm font-bold text-white">
                  Remove {selectedRegIds.length} Unpaid Registration(s)?
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                  Selected IDs: <span className="font-mono text-zinc-200">{selectedRegIds.slice(0, 6).join(", ")}{selectedRegIds.length > 6 ? ` +${selectedRegIds.length - 6} more` : ""}</span>. Paid records are automatically skipped and protected.
                </p>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2 text-xs">
              <button
                type="button"
                onClick={() => setConfirmBulkDeleteOpen(false)}
                className="rounded-xl border border-white/15 px-3.5 py-2 font-semibold text-zinc-300 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={bulkDeleting}
                onClick={() => void executeBulkDelete()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 font-bold text-white hover:bg-rose-500 disabled:opacity-60"
              >
                {bulkDeleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Delete Selected
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
