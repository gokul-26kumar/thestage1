"use client";

import { useState, type FormEvent } from "react";
import {
  CheckCircle2,
  Download,
  Loader2,
  Mail,
  MessageCircle,
  Ticket,
  UserPlus,
  X,
} from "lucide-react";
import { GENDERS, PACKAGES, TSHIRT_SIZES } from "@/lib/constants";

interface CreatedCashResult {
  participant: {
    registration_id: string;
    full_name: string;
    package: keyof typeof PACKAGES;
    whatsapp: string;
    email: string;
  };
  receiptRef: string;
  statusUrl: string;
  racePassPngUrl: string;
  whatsappConfirmUrl: string;
  emailConfirmUrl: string;
}

export function CashParticipantModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated?: () => void;
}) {
  const [fullName, setFullName] = useState("");
  const [age, setAge] = useState("28");
  const [gender, setGender] = useState<(typeof GENDERS)[number]>("Male");
  const [mobile, setMobile] = useState("");
  const [whatsappSame, setWhatsappSame] = useState(true);
  const [whatsapp, setWhatsapp] = useState("");
  const [email, setEmail] = useState("");
  const [city, setCity] = useState("Bengaluru");
  const [emergencyContact, setEmergencyContact] = useState("");
  const [tshirtSize, setTshirtSize] = useState<(typeof TSHIRT_SIZES)[number]>("M");
  const [packageId, setPackageId] = useState<keyof typeof PACKAGES>("5k");
  const [cashReceiptRef, setCashReceiptRef] = useState("");
  const [notes, setNotes] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CreatedCashResult | null>(null);

  if (!open) return null;

  const resetForm = () => {
    setFullName("");
    setAge("28");
    setGender("Male");
    setMobile("");
    setWhatsappSame(true);
    setWhatsapp("");
    setEmail("");
    setCity("Bengaluru");
    setEmergencyContact("");
    setTshirtSize("M");
    setPackageId("5k");
    setCashReceiptRef("");
    setNotes("");
    setError(null);
    setResult(null);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/participants/cash", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          age: Number(age),
          gender,
          mobile,
          whatsapp: whatsappSame ? mobile : whatsapp,
          email,
          city,
          emergencyContact: emergencyContact || mobile,
          tshirtSize,
          packageId,
          cashReceiptRef,
          notes,
          privacyConsent: true,
        }),
      });
      const json = (await res.json()) as CreatedCashResult & {
        error?: string;
        fieldErrors?: Record<string, string[]>;
      };
      if (!res.ok) {
        const firstFieldErr = json.fieldErrors
          ? Object.values(json.fieldErrors).flat()[0]
          : null;
        throw new Error(firstFieldErr || json.error || "Unable to add cash participant.");
      }

      setResult(json);
      onCreated?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save cash registration.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <div className="my-8 w-full max-w-2xl rounded-2xl border border-[#262626] bg-[#0D0D0D] p-6 text-white shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-[#1E1E1E] pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FF5656]/15 text-[#FF5656]">
              <UserPlus className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">
                Add Cash Participant (Mark Paid Immediately)
              </h3>
              <p className="text-xs text-[#A1A1AA]">
                Records offline cash payment, confirms slot, and generates Official Race Pass.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="rounded-lg border border-white/10 p-1.5 text-[#A1A1AA] hover:bg-white/5 hover:text-white"
            aria-label="Close cash entry modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {result ? (
          <div className="mt-5 space-y-4">
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-950/30 p-4 text-sm">
              <div className="flex items-center gap-2 font-bold text-emerald-300">
                <CheckCircle2 className="h-5 w-5" />
                Cash Registration Paid &amp; Race Pass Generated!
              </div>
              <div className="mt-3 grid gap-2 text-xs text-emerald-100 sm:grid-cols-2">
                <p>
                  Runner: <strong>{result.participant.full_name}</strong>
                </p>
                <p>
                  Reg ID:{" "}
                  <strong className="font-mono">{result.participant.registration_id}</strong>
                </p>
                <p>
                  Category: <strong>{PACKAGES[result.participant.package].label}</strong>
                </p>
                <p>
                  Cash Receipt Ref:{" "}
                  <strong className="font-mono">{result.receiptRef}</strong>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <a
                href={result.racePassPngUrl}
                download={`RacePass-${result.participant.registration_id}.png`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-pink-500 to-orange-500 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:opacity-95"
              >
                <Download className="h-3.5 w-3.5" />
                Download Race Pass PNG
              </a>
              <a
                href={result.statusUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/10"
              >
                <Ticket className="h-3.5 w-3.5" />
                Open Race Pass Page
              </a>
              <a
                href={result.whatsappConfirmUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/15 px-4 py-2.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                Send Confirmation + Pass on WhatsApp
              </a>
              <a
                href={result.emailConfirmUrl}
                className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/30 bg-sky-500/15 px-4 py-2.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/25"
              >
                <Mail className="h-3.5 w-3.5" />
                Send Confirmation Email
              </a>
            </div>

            <div className="flex justify-end gap-2 border-t border-[#1E1E1E] pt-4">
              <button
                type="button"
                onClick={resetForm}
                className="rounded-xl border border-white/15 px-4 py-2 text-xs font-semibold text-white hover:bg-white/5"
              >
                Add Another Cash Runner
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="rounded-xl bg-[#FF5656] px-4 py-2 text-xs font-bold text-white hover:bg-[#e54848]"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {error && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-3 py-2 text-xs text-rose-200">
                {error}
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Runner full name as on Race Pass"
                  className="mt-1 w-full rounded-xl border border-[#262626] bg-[#141414] px-3 py-2 text-sm text-white outline-none focus:border-[#FF5656]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
                  Race Category (Cash Fee) *
                </label>
                <select
                  value={packageId}
                  onChange={(e) => setPackageId(e.target.value as keyof typeof PACKAGES)}
                  className="mt-1 w-full rounded-xl border border-[#262626] bg-[#141414] px-3 py-2 text-sm text-white outline-none focus:border-[#FF5656]"
                >
                  <option value="5k">5 KM Run — ₹799</option>
                  <option value="10k">10 KM Run — ₹999</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
                  T-Shirt Size *
                </label>
                <select
                  value={tshirtSize}
                  onChange={(e) =>
                    setTshirtSize(e.target.value as (typeof TSHIRT_SIZES)[number])
                  }
                  className="mt-1 w-full rounded-xl border border-[#262626] bg-[#141414] px-3 py-2 text-sm text-white outline-none focus:border-[#FF5656]"
                >
                  {TSHIRT_SIZES.map((sz) => (
                    <option key={sz} value={sz}>
                      {sz}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
                  Mobile Number (10-digit) *
                </label>
                <input
                  type="tel"
                  required
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  placeholder="9876543210"
                  className="mt-1 w-full rounded-xl border border-[#262626] bg-[#141414] px-3 py-2 text-sm text-white outline-none focus:border-[#FF5656]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
                    WhatsApp Number *
                  </label>
                  <label className="flex cursor-pointer items-center gap-1 text-[11px] text-[#A1A1AA]">
                    <input
                      type="checkbox"
                      checked={whatsappSame}
                      onChange={(e) => setWhatsappSame(e.target.checked)}
                      className="accent-[#FF5656]"
                    />
                    Same as mobile
                  </label>
                </div>
                <input
                  type="tel"
                  required={!whatsappSame}
                  disabled={whatsappSame}
                  value={whatsappSame ? mobile : whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder="9876543210"
                  className="mt-1 w-full rounded-xl border border-[#262626] bg-[#141414] px-3 py-2 text-sm text-white outline-none focus:border-[#FF5656] disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="runner@example.com"
                  className="mt-1 w-full rounded-xl border border-[#262626] bg-[#141414] px-3 py-2 text-sm text-white outline-none focus:border-[#FF5656]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
                  Emergency Contact (10-digit) *
                </label>
                <input
                  type="tel"
                  required
                  value={emergencyContact}
                  onChange={(e) => setEmergencyContact(e.target.value)}
                  placeholder="Family / emergency contact"
                  className="mt-1 w-full rounded-xl border border-[#262626] bg-[#141414] px-3 py-2 text-sm text-white outline-none focus:border-[#FF5656]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
                  Age *
                </label>
                <input
                  type="number"
                  min={10}
                  max={100}
                  required
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#262626] bg-[#141414] px-3 py-2 text-sm text-white outline-none focus:border-[#FF5656]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
                  Gender *
                </label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value as (typeof GENDERS)[number])}
                  className="mt-1 w-full rounded-xl border border-[#262626] bg-[#141414] px-3 py-2 text-sm text-white outline-none focus:border-[#FF5656]"
                >
                  {GENDERS.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
                  City *
                </label>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#262626] bg-[#141414] px-3 py-2 text-sm text-white outline-none focus:border-[#FF5656]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
                  Cash Receipt Ref (Optional)
                </label>
                <input
                  type="text"
                  value={cashReceiptRef}
                  onChange={(e) => setCashReceiptRef(e.target.value)}
                  placeholder="Auto-generated if blank (e.g. CASH-001)"
                  className="mt-1 w-full rounded-xl border border-[#262626] bg-[#141414] px-3 py-2 font-mono text-xs text-white outline-none focus:border-[#FF5656]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
                  Collection Note (Optional)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Cash collected at desk by Akshay"
                  className="mt-1 w-full rounded-xl border border-[#262626] bg-[#141414] px-3 py-2 text-xs text-white outline-none focus:border-[#FF5656]"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-[#1E1E1E] pt-4">
              <button
                type="button"
                onClick={handleClose}
                className="rounded-xl border border-white/15 px-4 py-2 text-xs font-semibold text-[#A1A1AA] hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-pink-500 to-orange-500 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:opacity-95 disabled:opacity-60"
              >
                {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Save Cash Runner &amp; Issue Race Pass
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
