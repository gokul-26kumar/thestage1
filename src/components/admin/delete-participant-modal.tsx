"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Loader2, Trash2, X } from "lucide-react";

export interface DeleteParticipantTarget {
  participantId?: string;
  registrationId: string;
  fullName: string;
  paymentStatus?: string;
}

export function DeleteParticipantModal({
  target,
  onClose,
  onDeleted,
}: {
  target: DeleteParticipantTarget | null;
  onClose: () => void;
  onDeleted?: (deletedRegId: string) => void;
}) {
  const [reason, setReason] = useState("Not interested / withdrew registration");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (target) {
      setReason("Not interested / withdrew registration");
      setError(null);
    }
  }, [target]);

  if (!target) return null;

  const isPaid = target.paymentStatus === "paid";

  const handleConfirmDelete = async () => {
    setDeleting(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/participants", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          participantId: target.participantId,
          registrationId: target.registrationId,
          reason: reason.trim() || "Not interested / removed by admin",
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(json.error || "Unable to delete participant.");
      }
      onDeleted?.(target.registrationId);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed deleting participant.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#262626] bg-[#0D0D0D] p-6 text-white shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-[#1E1E1E] pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400">
              <Trash2 className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">
                Remove Participant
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
            aria-label="Close delete participant dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          {isPaid && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-950/40 p-3 text-xs text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <span>
                This runner is marked <strong>PAID</strong>. Deleting will permanently remove their registration, payment records, and Race Pass.
              </span>
            </div>
          )}

          <p className="text-xs leading-relaxed text-[#D4D4D8]">
            This permanently deletes <strong>{target.fullName}</strong> (
            <span className="font-mono">{target.registrationId}</span>), all associated payment
            attempts, and frees up their spot out of the 2,000 participant capacity.
          </p>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
              Removal Reason (Audit Log)
            </label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Not interested, duplicate entry"
              className="mt-1.5 w-full rounded-xl border border-[#262626] bg-[#141414] px-3 py-2 text-xs text-white outline-none focus:border-rose-500"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-3 py-2 text-xs text-rose-200">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-[#1E1E1E] pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={deleting}
              className="rounded-xl border border-white/15 px-4 py-2 text-xs font-semibold text-[#D4D4D8] hover:bg-white/5 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={() => void handleConfirmDelete()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-500 disabled:opacity-60"
            >
              {deleting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Trash2 className="h-3.5 w-3.5" />
              )}
              Delete Permanently
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
