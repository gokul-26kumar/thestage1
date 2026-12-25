"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, Eye, FileText, ImageIcon, Loader2, Search, Send, Ticket, Trash2, UserPlus, X } from "lucide-react";
import {
  formatInrFromPaise,
  PACKAGES,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUSES,
  TSHIRT_SIZES,
} from "@/lib/constants";
import type { ParticipantRecord, ParticipantWithAttempts } from "@/lib/types";
import { StatusBadge } from "@/components/status-badge";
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
  const [search, setSearch] = useState("");
  const [packageId, setPackageId] = useState("all");
  const [tshirtSize, setTshirtSize] = useState("all");
  const [paymentStatus, setPaymentStatus] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);

  const [items, setItems] = useState<ParticipantRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedDetail, setSelectedDetail] = useState<ParticipantWithAttempts | null>(
    null
  );
  const [detailLoading, setDetailLoading] = useState(false);
  const [showCashModal, setShowCashModal] = useState(false);
  const [shareTarget, setShareTarget] = useState<ShareLinkTarget | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteParticipantTarget | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const buildQuery = useCallback(
    (includePage = true) => {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set("search", search.trim());
      if (packageId !== "all") qs.set("packageId", packageId);
      if (tshirtSize !== "all") qs.set("tshirtSize", tshirtSize);
      if (paymentStatus !== "all") qs.set("paymentStatus", paymentStatus);
      if (dateFrom) qs.set("dateFrom", dateFrom);
      if (dateTo) qs.set("dateTo", dateTo);
      if (includePage) {
        qs.set("page", String(page));
        qs.set("pageSize", "25");
      }
      return qs;
    },
    [search, packageId, tshirtSize, paymentStatus, dateFrom, dateTo, page]
  );

  const fetchParticipants = useCallback(async () => {
    const res = await fetch(`/api/admin/participants?${buildQuery(true).toString()}`);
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
  }, [fetchParticipants, reloadTick]);

  const openDetail = async (participantId: string) => {
    setDetailLoading(true);
    try {
      const res = await fetch(
        `/api/admin/participants?id=${encodeURIComponent(participantId)}`
      );
      if (res.ok) {
        const data = (await res.json()) as ParticipantWithAttempts;
        setSelectedDetail(data);
      }
    } finally {
      setDetailLoading(false);
    }
  };

  const exportUrl = `/api/admin/participants?format=csv&${buildQuery(false).toString()}`;
  const totalPages = Math.max(1, Math.ceil(total / 25));

  return (
    <div className="space-y-5">
      {/* Filter Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="lg:col-span-2">
            <label className="block text-[11px] font-semibold uppercase text-slate-500">
              Search (Name / Mobile / Reg ID)
            </label>
            <div className="relative mt-1">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search participants..."
                className="w-full rounded-xl border border-slate-300 py-2 pr-3 pl-9 text-xs outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase text-slate-500">
              Race Category
            </label>
            <select
              value={packageId}
              onChange={(e) => {
                setPackageId(e.target.value);
                setPage(1);
              }}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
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
            <label className="block text-[11px] font-semibold uppercase text-slate-500">
              T-Shirt Size
            </label>
            <select
              value={tshirtSize}
              onChange={(e) => {
                setTshirtSize(e.target.value);
                setPage(1);
              }}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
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
            <label className="block text-[11px] font-semibold uppercase text-slate-500">
              Payment Status
            </label>
            <select
              value={paymentStatus}
              onChange={(e) => {
                setPaymentStatus(e.target.value);
                setPage(1);
              }}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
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
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-pink-500 to-orange-500 px-3 py-2 text-xs font-bold text-white hover:opacity-95"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Add Cash
            </button>
            <a
              href={exportUrl}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </a>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3">
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-500">From:</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
            />
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-500">To:</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
            />
          </div>
          <span className="ml-auto text-xs text-slate-500">
            Showing {items.length} of {total} matching participants
          </span>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          {error}
        </div>
      )}

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">Reg ID</th>
                <th className="px-4 py-3 font-semibold">Participant</th>
                <th className="px-4 py-3 font-semibold">Mobile / City</th>
                <th className="px-4 py-3 font-semibold">T-Shirt</th>
                <th className="px-4 py-3 font-semibold">Package</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Registered</th>
                <th className="px-4 py-3 text-right font-semibold">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                    <Loader2 className="mx-auto h-5 w-5 animate-spin text-indigo-600" />
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                    No participants match your current filters.
                  </td>
                </tr>
              ) : (
                items.map((p) => (
                  <tr key={p.participant_id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3 font-mono font-semibold text-slate-900">
                      {p.registration_id}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{p.full_name}</p>
                      <p className="text-[11px] text-slate-500">{p.email}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      <p>{p.mobile}</p>
                      <p className="text-[11px] text-slate-500">{p.city}</p>
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-800">
                      {p.tshirt_size}
                    </td>
                    <td className="px-4 py-3 text-slate-800">
                      {PACKAGES[p.package].label} ({formatInrFromPaise(p.amount)})
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={p.payment_status} />
                    </td>
                    <td className="px-4 py-3 text-slate-500">
                      {new Date(p.created_at).toLocaleDateString("en-IN")}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {p.payment_status !== "paid" && p.payment_status !== "refunded" && (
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
                            className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                          >
                            <Send className="h-3 w-3" />
                            Pay Link
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openDetail(p.participant_id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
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
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                          title="Delete participant"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((prev) => Math.max(1, prev - 1))}
              className="rounded-lg border border-slate-300 px-3 py-1 disabled:opacity-50"
            >
              Previous
            </button>
            <span className="text-slate-600">
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
              className="rounded-lg border border-slate-300 px-3 py-1 disabled:opacity-50"
            >
              Next
            </button>
          </div>
        )}
      </div>

      {/* Participant Detail Modal */}
      {(selectedDetail || detailLoading) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  {selectedDetail?.participant.full_name || "Loading..."}
                </h2>
                {selectedDetail && (
                  <p className="font-mono text-xs text-slate-500">
                    {selectedDetail.participant.registration_id}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2">
                {selectedDetail && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = selectedDetail.participant;
                      setSelectedDetail(null);
                      setDeleteTarget({
                        participantId: target.participant_id,
                        registrationId: target.registration_id,
                        fullName: target.full_name,
                        paymentStatus: target.payment_status,
                      });
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete Runner
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedDetail(null)}
                  className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {detailLoading ? (
              <div className="py-8 text-center">
                <Loader2 className="mx-auto h-6 w-6 animate-spin text-indigo-600" />
              </div>
            ) : (
              selectedDetail && (
                <div className="mt-4 space-y-5 text-xs">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <span className="text-slate-500">Age / Gender:</span>{" "}
                      <strong className="text-slate-900">
                        {selectedDetail.participant.age} /{" "}
                        {selectedDetail.participant.gender}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500">City:</span>{" "}
                      <strong className="text-slate-900">
                        {selectedDetail.participant.city}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Mobile:</span>{" "}
                      <strong className="text-slate-900">
                        {selectedDetail.participant.mobile}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500">WhatsApp:</span>{" "}
                      <strong className="text-slate-900">
                        {selectedDetail.participant.whatsapp}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Email:</span>{" "}
                      <strong className="text-slate-900">
                        {selectedDetail.participant.email}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Emergency Contact:</span>{" "}
                      <strong className="text-rose-700">
                        {selectedDetail.participant.emergency_contact}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500">T-Shirt Size:</span>{" "}
                      <strong className="text-slate-900">
                        {selectedDetail.participant.tshirt_size}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Package:</span>{" "}
                      <strong className="text-slate-900">
                        {PACKAGES[selectedDetail.participant.package].label} (
                        {formatInrFromPaise(selectedDetail.participant.amount)})
                      </strong>
                    </div>
                  </div>

                  <div>
                    <h3 className="mb-2 font-bold text-slate-900">Payment Attempts</h3>
                    <div className="space-y-2">
                      {selectedDetail.paymentAttempts.map((a) => (
                        <div
                          key={a.payment_id}
                          className="rounded-xl border border-slate-200 bg-slate-50 p-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono font-semibold text-slate-800">
                              {a.merchant_reference_id}
                            </span>
                            <StatusBadge status={a.payment_status} />
                          </div>
                          <div className="mt-1.5 grid gap-1 text-[11px] text-slate-600 sm:grid-cols-2">
                            <span>Txn ID: {a.transaction_id || "—"}</span>
                            <span>Order ID: {a.provider_order_id || "—"}</span>
                            <span>Source: {a.source}</span>
                            <span>
                              Updated: {new Date(a.updated_at).toLocaleString("en-IN")}
                            </span>
                          </div>
                          {typeof a.raw_metadata?.paymentScreenshotPath === "string" &&
                            a.raw_metadata.paymentScreenshotPath && (
                              <div className="mt-2">
                                <a
                                  href={`/api/admin/payment-screenshot?merchantRef=${encodeURIComponent(
                                    a.merchant_reference_id
                                  )}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 rounded-md border border-sky-200 bg-sky-50 px-2.5 py-1 text-[11px] font-semibold text-sky-900 hover:bg-sky-100"
                                >
                                  <ImageIcon className="h-3 w-3" />
                                  Open Uploaded Payment Screenshot
                                </a>
                              </div>
                            )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {selectedDetail.participant.payment_status === "paid" && (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Ticket className="h-4 w-4 text-emerald-700" />
                          <h3 className="font-bold text-emerald-950">
                            Official Runner Race Pass
                          </h3>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <a
                            href={`/api/race-pass?ref=${encodeURIComponent(
                              selectedDetail.participant.registration_id
                            )}&format=png`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-800 hover:bg-slate-50"
                          >
                            <Eye className="h-3 w-3" />
                            View Pass
                          </a>
                          <a
                            href={`/api/race-pass?ref=${encodeURIComponent(
                              selectedDetail.participant.registration_id
                            )}&format=png&download=1`}
                            download={`TheStage1-Race-Pass-${selectedDetail.participant.registration_id}.png`}
                            className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:opacity-95"
                          >
                            <Download className="h-3 w-3" />
                            PNG
                          </a>
                          <a
                            href={`/api/race-pass?ref=${encodeURIComponent(
                              selectedDetail.participant.registration_id
                            )}&format=pdf&download=1`}
                            download={`TheStage1-Race-Pass-${selectedDetail.participant.registration_id}.pdf`}
                            className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700"
                          >
                            <FileText className="h-3 w-3" />
                            PDF
                          </a>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )
            )}
          </div>
        </div>
      )}
      <CashParticipantModal
        open={showCashModal}
        onClose={() => setShowCashModal(false)}
        onCreated={() => setReloadTick((prev) => prev + 1)}
      />
      <SharePaymentLinkModal
        target={shareTarget}
        onClose={() => setShareTarget(null)}
        onShared={() => setReloadTick((prev) => prev + 1)}
      />
      <DeleteParticipantModal
        target={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onDeleted={() => setReloadTick((prev) => prev + 1)}
      />
    </div>
  );
}
