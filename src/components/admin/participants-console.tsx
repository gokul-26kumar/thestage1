"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckSquare,
  Download,
  Eye,
  Loader2,
  QrCode,
  Search,
  Send,
  Square,
  Ticket,
  Trash2,
  UserPlus,
} from "lucide-react";
import {
  formatInrFromPaise,
  PACKAGES,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUSES,
  TSHIRT_SIZES,
} from "@/lib/constants";
import type { ParticipantRecord } from "@/lib/types";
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

export function ParticipantsConsole() {
  const { pushToast, openRunnerDrawer, drawerRevision } = useAdminUi();
  const [search, setSearch] = useState("");
  const [packageId, setPackageId] = useState("all");
  const [tshirtSize, setTshirtSize] = useState("all");
  const [paymentStatus, setPaymentStatus] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [checkInMode, setCheckInMode] = useState(false);
  const [page, setPage] = useState(1);

  const [items, setItems] = useState<ParticipantRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedRegIds, setSelectedRegIds] = useState<string[]>([]);
  const [bulkDeleting, setBulkDeleting] = useState(false);

  const [showCashModal, setShowCashModal] = useState(false);
  const [shareTarget, setShareTarget] = useState<ShareLinkTarget | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteParticipantTarget | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const effectiveStatus = checkInMode ? "paid" : paymentStatus;

  const buildQuery = useCallback(
    (includePage = true) => {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set("search", search.trim());
      if (packageId !== "all") qs.set("packageId", packageId);
      if (tshirtSize !== "all") qs.set("tshirtSize", tshirtSize);
      if (effectiveStatus !== "all") qs.set("paymentStatus", effectiveStatus);
      if (dateFrom) qs.set("dateFrom", dateFrom);
      if (dateTo) qs.set("dateTo", dateTo);
      if (includePage) {
        qs.set("page", String(page));
        qs.set("pageSize", "25");
      }
      return qs;
    },
    [search, packageId, tshirtSize, effectiveStatus, dateFrom, dateTo, page]
  );

  const fetchParticipants = useCallback(async () => {
    const res = await fetch(`/api/admin/participants?${buildQuery(true).toString()}`, {
      cache: "no-store",
    });
    const data = (await res.json()) as {
      items?: ParticipantRecord[];
      total?: number;
      error?: string;
    };
    if (!res.ok) {
      throw new Error(data.error || "Failed to load participants.");
    }
    return { items: data.items ?? [], total: data.total ?? 0 };
  }, [buildQuery]);

  useEffect(() => {
    let active = true;
    fetchParticipants()
      .then((res) => {
        if (!active) return;
        setItems(res.items);
        setTotal(res.total);
        setError(null);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Network error loading participants.");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchParticipants, reloadTick, drawerRevision]);

  const toggleSelect = (regId: string) => {
    setSelectedRegIds((prev) =>
      prev.includes(regId) ? prev.filter((id) => id !== regId) : [...prev, regId]
    );
  };

  const handleBulkDeleteUnpaid = async () => {
    if (selectedRegIds.length === 0) return;
    setBulkDeleting(true);
    try {
      const res = await fetch("/api/admin/participants", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          registrationIds: selectedRegIds,
          reason: "Bulk cleanup from Participants Console",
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
      pushToast({
        kind: "success",
        title: `Removed ${json.deleted?.length ?? 0} unpaid registration(s)`,
        detail:
          (json.skippedPaid?.length ?? 0) > 0
            ? `${json.skippedPaid?.length} paid entry was skipped for safety.`
            : undefined,
      });
      setSelectedRegIds([]);
      setReloadTick((t) => t + 1);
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

  const exportUrl = `/api/admin/participants?format=csv&${buildQuery(false).toString()}`;
  const totalPages = Math.max(1, Math.ceil(total / 25));

  const presets: Array<{
    label: string;
    active: boolean;
    onClick: () => void;
  }> = [
    {
      label: "All",
      active: !checkInMode && paymentStatus === "all" && packageId === "all",
      onClick: () => {
        setCheckInMode(false);
        setPaymentStatus("all");
        setPackageId("all");
        setPage(1);
      },
    },
    {
      label: "Paid / Confirmed",
      active: !checkInMode && paymentStatus === "paid",
      onClick: () => {
        setCheckInMode(false);
        setPaymentStatus("paid");
        setPage(1);
      },
    },
    {
      label: "Pending",
      active: !checkInMode && paymentStatus === "pending",
      onClick: () => {
        setCheckInMode(false);
        setPaymentStatus("pending");
        setPage(1);
      },
    },
    {
      label: "Failed",
      active: !checkInMode && paymentStatus === "failed",
      onClick: () => {
        setCheckInMode(false);
        setPaymentStatus("failed");
        setPage(1);
      },
    },
    {
      label: "5 KM Fitness Run",
      active: packageId === "5k",
      onClick: () => {
        setPackageId((prev) => (prev === "5k" ? "all" : "5k"));
        setPage(1);
      },
    },
    {
      label: "10 KM Fitness Run",
      active: packageId === "10k",
      onClick: () => {
        setPackageId((prev) => (prev === "10k" ? "all" : "10k"));
        setPage(1);
      },
    },
  ];

  return (
    <div className="space-y-5">
      {/* Quick Presets + Jan 10 Kit Check-In Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#0D0D0D] p-3.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {presets.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={preset.onClick}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                preset.active
                  ? "bg-[#FF5656] text-white"
                  : "border border-white/10 bg-[#141414] text-zinc-300 hover:border-white/25 hover:text-white"
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            setCheckInMode((prev) => !prev);
            setSelectedRegIds([]);
            setPage(1);
          }}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-bold transition ${
            checkInMode
              ? "border-emerald-500/50 bg-emerald-500/20 text-emerald-300"
              : "border-white/10 bg-[#141414] text-zinc-300 hover:border-emerald-500/40 hover:text-white"
          }`}
        >
          <QrCode className="h-3.5 w-3.5" />
          {checkInMode ? "Jan 10 Kit Check-In Active" : "Jan 10 Bib & Kit Check-In Mode"}
        </button>
      </div>

      {/* Filter Bar */}
      <div className="rounded-2xl border border-white/10 bg-[#0D0D0D] p-4 sm:p-5">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="lg:col-span-2">
            <label className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
              Search (Name / Mobile / Reg ID)
            </label>
            <div className="relative mt-1">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-zinc-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search participants..."
                className="h-9 w-full rounded-xl border border-[#262626] bg-[#141414] pr-3 pl-9 text-xs text-white placeholder:text-zinc-500 focus:border-[#FF5656] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
              Race Category
            </label>
            <select
              value={packageId}
              onChange={(e) => {
                setPackageId(e.target.value);
                setPage(1);
              }}
              className="mt-1 h-9 w-full rounded-xl border border-[#262626] bg-[#141414] px-3 text-xs text-white focus:border-[#FF5656] focus:outline-none"
            >
              <option value="all">All Categories</option>
              {(Object.keys(PACKAGES) as Array<keyof typeof PACKAGES>).map((k) => (
                <option key={k} value={k}>
                  {PACKAGES[k].label} (₹{PACKAGES[k].amountInr})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
              T-Shirt Size
            </label>
            <select
              value={tshirtSize}
              onChange={(e) => {
                setTshirtSize(e.target.value);
                setPage(1);
              }}
              className="mt-1 h-9 w-full rounded-xl border border-[#262626] bg-[#141414] px-3 text-xs text-white focus:border-[#FF5656] focus:outline-none"
            >
              <option value="all">All Sizes</option>
              {TSHIRT_SIZES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
              Payment Status
            </label>
            <select
              disabled={checkInMode}
              value={effectiveStatus}
              onChange={(e) => {
                setPaymentStatus(e.target.value);
                setPage(1);
              }}
              className="mt-1 h-9 w-full rounded-xl border border-[#262626] bg-[#141414] px-3 text-xs text-white focus:border-[#FF5656] focus:outline-none disabled:opacity-60"
            >
              <option value="all">All Statuses</option>
              {PAYMENT_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {PAYMENT_STATUS_LABELS[st]}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end gap-2">
            <button
              type="button"
              onClick={() => setShowCashModal(true)}
              className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-pink-500 to-orange-500 px-3 text-xs font-bold text-white hover:opacity-95"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Add Cash
            </button>
            <a
              href={exportUrl}
              className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#161616] px-3 text-xs font-semibold text-white hover:border-[#FF5656]/50"
            >
              <Download className="h-3.5 w-3.5 text-[#FF5656]" />
              CSV
            </a>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-[#1E1E1E] pt-3 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-zinc-400">From:</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-[#262626] bg-[#141414] px-2.5 py-1 text-xs text-white"
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-zinc-400">To:</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-[#262626] bg-[#141414] px-2.5 py-1 text-xs text-white"
            />
          </div>

          {selectedRegIds.length > 0 && (
            <button
              type="button"
              disabled={bulkDeleting}
              onClick={() => void handleBulkDeleteUnpaid()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1 text-xs font-bold text-white hover:bg-rose-500 disabled:opacity-60"
            >
              {bulkDeleting ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Trash2 className="h-3 w-3" />
              )}
              Remove {selectedRegIds.length} Unpaid Selected
            </button>
          )}

          <span className="ml-auto tabular-nums text-zinc-400">
            Showing {items.length} of {total} matching participants
          </span>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      {/* Mobile Card List (< md) */}
      <div className="space-y-3 md:hidden">
        {loading ? (
          <div className="flex items-center justify-center rounded-2xl border border-white/10 bg-[#0D0D0D] py-10 text-xs text-zinc-400">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#FF5656]" />
            Loading runners...
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-[#0D0D0D] py-10 text-center text-xs text-zinc-400">
            No participants match your current filters.
          </div>
        ) : (
          items.map((p) => (
            <div
              key={p.participant_id}
              className="rounded-2xl border border-white/10 bg-[#0D0D0D] p-4 text-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-white">{p.full_name}</p>
                  <button
                    type="button"
                    onClick={() => openRunnerDrawer(p.registration_id)}
                    className="font-mono text-xs font-bold text-[#FF5656] hover:underline"
                  >
                    {p.registration_id}
                  </button>
                </div>
                <StatusBadge status={p.payment_status} />
              </div>

              <div className="mt-2.5 flex flex-wrap gap-2 text-[11px] text-zinc-300">
                <span className="rounded-md bg-[#161616] px-2 py-0.5 font-semibold">
                  {PACKAGES[p.package].distanceTag}
                </span>
                <span className="rounded-md bg-[#161616] px-2 py-0.5 font-bold text-[#FF5656]">
                  T-Shirt: {p.tshirt_size}
                </span>
                <span className="font-mono text-zinc-400">{p.mobile}</span>
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {p.payment_status === "paid" ? (
                  <a
                    href={`/api/race-pass?ref=${encodeURIComponent(
                      p.registration_id
                    )}&format=png`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-600 px-3 text-[11px] font-bold text-white"
                  >
                    <Ticket className="h-3.5 w-3.5" />
                    View Race Pass
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      setShareTarget({
                        registrationId: p.registration_id,
                        fullName: p.full_name,
                        mobile: p.mobile,
                        whatsapp: p.whatsapp,
                        email: p.email,
                        paymentStatus: p.payment_status,
                      })
                    }
                    className="inline-flex h-8 items-center gap-1 rounded-lg bg-amber-500 px-3 text-[11px] font-bold text-black"
                  >
                    <Send className="h-3 w-3" />
                    Pay Link
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => openRunnerDrawer(p.registration_id)}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/15 bg-[#161616] px-3 text-[11px] font-semibold text-white"
                >
                  <Eye className="h-3.5 w-3.5" />
                  Profile
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Desktop Table (>= md) */}
      <div className="hidden overflow-hidden rounded-2xl border border-white/10 bg-[#0D0D0D] md:block">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#1E1E1E] bg-[#141414] text-zinc-400">
              <tr>
                <th className="w-9 px-3 py-3" />
                <th className="px-4 py-3 font-semibold">Reg ID</th>
                <th className="px-4 py-3 font-semibold">Participant</th>
                {!checkInMode && <th className="px-4 py-3 font-semibold">Mobile / City</th>}
                <th className="px-4 py-3 font-semibold">T-Shirt</th>
                <th className="px-4 py-3 font-semibold">Category</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                {!checkInMode && <th className="px-4 py-3 font-semibold">Registered</th>}
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E1E1E]">
              {loading ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-zinc-400">
                    <Loader2 className="mx-auto h-5 w-5 animate-spin text-[#FF5656]" />
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-zinc-400">
                    No participants match your current filters.
                  </td>
                </tr>
              ) : (
                items.map((p) => {
                  const canBulkSelect = p.payment_status !== "paid";
                  const checked = selectedRegIds.includes(p.registration_id);
                  return (
                    <tr key={p.participant_id} className="hover:bg-white/[0.02]">
                      <td className="px-3 py-3">
                        {canBulkSelect && (
                          <button
                            type="button"
                            onClick={() => toggleSelect(p.registration_id)}
                            className="text-zinc-500 hover:text-white"
                            aria-label={`Select ${p.registration_id}`}
                          >
                            {checked ? (
                              <CheckSquare className="h-4 w-4 text-[#FF5656]" />
                            ) : (
                              <Square className="h-4 w-4" />
                            )}
                          </button>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono font-bold">
                        <button
                          type="button"
                          onClick={() => openRunnerDrawer(p.registration_id)}
                          className="text-[#FF5656] hover:underline"
                        >
                          {p.registration_id}
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-white">{p.full_name}</p>
                        <p className="text-[11px] text-zinc-500">
                          {checkInMode ? p.mobile : p.email}
                        </p>
                      </td>
                      {!checkInMode && (
                        <td className="px-4 py-3 text-zinc-300">
                          <p className="font-mono text-[11px]">{p.mobile}</p>
                          <p className="text-[11px] text-zinc-500">{p.city}</p>
                        </td>
                      )}
                      <td className="px-4 py-3 font-bold text-white">{p.tshirt_size}</td>
                      <td className="px-4 py-3 tabular-nums text-zinc-300">
                        {PACKAGES[p.package].distanceTag} ({formatInrFromPaise(p.amount)})
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={p.payment_status} />
                      </td>
                      {!checkInMode && (
                        <td className="px-4 py-3 text-zinc-400">
                          {new Date(p.created_at).toLocaleDateString("en-IN")}
                        </td>
                      )}
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {p.payment_status === "paid" ? (
                            <a
                              href={`/api/race-pass?ref=${encodeURIComponent(
                                p.registration_id
                              )}&format=png`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-2.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/25"
                            >
                              <Ticket className="h-3 w-3" />
                              Pass
                            </a>
                          ) : (
                            p.payment_status !== "refunded" && (
                              <button
                                type="button"
                                onClick={() =>
                                  setShareTarget({
                                    registrationId: p.registration_id,
                                    fullName: p.full_name,
                                    mobile: p.mobile,
                                    whatsapp: p.whatsapp,
                                    email: p.email,
                                    paymentStatus: p.payment_status,
                                  })
                                }
                                className="inline-flex h-8 items-center gap-1 rounded-lg border border-amber-500/35 bg-amber-500/15 px-2.5 text-[11px] font-semibold text-amber-300 hover:bg-amber-500/25"
                              >
                                <Send className="h-3 w-3" />
                                Pay Link
                              </button>
                            )
                          )}
                          <button
                            type="button"
                            onClick={() => openRunnerDrawer(p.registration_id)}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/15 bg-[#161616] px-2.5 text-[11px] font-medium text-zinc-200 hover:border-white/30"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteTarget({
                                participantId: p.participant_id,
                                registrationId: p.registration_id,
                                fullName: p.full_name,
                                paymentStatus: p.payment_status,
                              })
                            }
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-rose-500/35 bg-rose-500/10 px-2 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/25"
                            title="Delete participant"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-[#1E1E1E] px-4 py-3 text-xs">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((prev) => Math.max(1, prev - 1))}
              className="rounded-lg border border-white/15 bg-[#141414] px-3 py-1 text-zinc-200 disabled:opacity-50"
            >
              Previous
            </button>
            <span className="tabular-nums text-zinc-400">
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
              className="rounded-lg border border-white/15 bg-[#141414] px-3 py-1 text-zinc-200 disabled:opacity-50"
            >
              Next
            </button>
          </div>
        )}
      </div>

      <CashParticipantModal
        open={showCashModal}
        onClose={() => setShowCashModal(false)}
        onCreated={() => {
          pushToast({
            kind: "success",
            title: "Cash runner registered",
            detail: "Saved as Paid and ready for Race Pass download.",
          });
          setReloadTick((prev) => prev + 1);
        }}
      />
      <SharePaymentLinkModal
        target={shareTarget}
        onClose={() => setShareTarget(null)}
        onShared={() => setReloadTick((prev) => prev + 1)}
      />
      <DeleteParticipantModal
        target={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onDeleted={(regId) => {
          pushToast({
            kind: "success",
            title: `Removed ${regId}`,
            detail: "Participant record deleted cleanly.",
          });
          setReloadTick((prev) => prev + 1);
        }}
      />
    </div>
  );
}
