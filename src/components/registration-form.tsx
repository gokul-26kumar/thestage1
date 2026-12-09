"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Award,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Info,
  Loader2,
  MapPin,
  Phone,
  ShieldCheck,
  Shirt,
  Sparkles,
  Ticket,
  User,
  X,
} from "lucide-react";
import {
  formatInrFromPaise,
  GENDERS,
  PACKAGES,
  TSHIRT_SIZES,
  type PackageType,
} from "@/lib/constants";
import type { SanitizedPublicStatus } from "@/lib/types";
import {
  registrationSchema,
  type RegistrationInput,
  type ValidatedRegistration,
} from "@/lib/validation/registration";
import { StatusBadge } from "./status-badge";
import { TurnstileWidget } from "./turnstile-widget";

type WizardStep = 1 | 2 | 3;

interface CreatedRegistrationState {
  mode: "api" | "bulk" | "mock";
  registration: SanitizedPublicStatus;
  runnerSnapshot: {
    fullName: string;
    email: string;
    mobile: string;
    age: number;
    gender: string;
    city: string;
    tshirtSize: string;
    emergencyContact: string;
  };
}

const STEPS = [
  { id: 1 as const, label: "1. Runner Details", sub: "Profile & distance" },
  { id: 2 as const, label: "2. Payment & Confirmation", sub: "Review & mock checkout" },
  { id: 3 as const, label: "3. Race Pass", sub: "Bib & pass issued" },
];

export function RegistrationForm({
  remainingCapacity,
  maxCapacity,
  initialCategory = "5k",
}: {
  remainingCapacity: number;
  maxCapacity: number;
  initialCategory?: PackageType;
}) {
  const [step, setStep] = useState<WizardStep>(1);
  const [serverError, setServerError] = useState<string | null>(null);
  const [showWaiver, setShowWaiver] = useState(false);
  const [sameAsMobile, setSameAsMobile] = useState(true);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [createdState, setCreatedState] = useState<CreatedRegistrationState | null>(null);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [simulatingPayment, setSimulatingPayment] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<RegistrationInput, unknown, ValidatedRegistration>({
    resolver: zodResolver(registrationSchema),
    defaultValues: {
      fullName: "",
      age: undefined,
      gender: "Male",
      mobile: "",
      whatsapp: "",
      email: "",
      city: "",
      emergencyContact: "",
      tshirtSize: "M",
      packageId: initialCategory,
      privacyConsent: undefined,
      turnstileToken: "",
    },
  });

  const watched = watch();
  const selectedPackageKey: PackageType =
    watched.packageId && watched.packageId in PACKAGES
      ? (watched.packageId as PackageType)
      : "5k";
  const selectedPkg = PACKAGES[selectedPackageKey];

  const handleTurnstileToken = useCallback(
    (token: string) => {
      setValue("turnstileToken", token, { shouldValidate: false });
    },
    [setValue]
  );

  const handleCopy = async (label: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(label);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  const onSubmit = async (data: ValidatedRegistration) => {
    setServerError(null);
    try {
      const response = await fetch("/api/registrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      const payload = (await response.json()) as {
        error?: string;
        mode?: "api" | "bulk" | "mock";
        registration?: SanitizedPublicStatus;
      };

      if (!response.ok || !payload.registration) {
        setServerError(payload.error || "Unable to complete registration.");
        return;
      }

      setCreatedState({
        mode: payload.mode ?? "mock",
        registration: payload.registration,
        runnerSnapshot: {
          fullName: data.fullName,
          email: data.email,
          mobile: data.mobile,
          age: data.age,
          gender: data.gender,
          city: data.city,
          tshirtSize: data.tshirtSize,
          emergencyContact: data.emergencyContact,
        },
      });
      setStep(2);
      setShowPaymentModal(true);
    } catch {
      setServerError("Network error while submitting registration. Please try again.");
    }
  };

  const handleMockCompletePayment = async () => {
    if (!createdState) return;
    setSimulatingPayment(true);
    setServerError(null);

    try {
      const res = await fetch("/api/mock-phonepe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          merchantReferenceId: createdState.registration.merchantReferenceId,
          outcome: "paid",
        }),
      });

      if (res.ok) {
        setCreatedState({
          ...createdState,
          registration: {
            ...createdState.registration,
            paymentStatus: "paid",
          },
        });
      }
      setShowPaymentModal(false);
      setStep(3);
    } catch {
      setServerError("Unable to process mock payment confirmation.");
    } finally {
      setSimulatingPayment(false);
    }
  };

  const handleReset = () => {
    reset();
    setSameAsMobile(true);
    setCreatedState(null);
    setShowPaymentModal(false);
    setServerError(null);
    setStep(1);
  };

  if (remainingCapacity <= 0 && !createdState) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-sm">
        <h2 className="text-xl font-bold text-[#0C2D48]">Marathon Registrations Full</h2>
        <p className="mt-2 text-sm text-[#475569]">
          All {maxCapacity.toLocaleString("en-IN")} runner slots have been claimed. Already
          registered? Check your race pass below.
        </p>
        <Link
          href="/payment/status"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#FF5722] px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#e64a19]"
        >
          Check Race Pass Status
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Step-Progress Header */}
      <nav
        aria-label="Registration progress"
        className="rounded-2xl border border-sky-200 bg-[#E0F2FE]/55 p-4 shadow-xs sm:px-6"
      >
        <ol className="grid gap-3 sm:grid-cols-3">
          {STEPS.map((item, idx) => {
            const isCompleted = step > item.id;
            const isActive = step === item.id;
            return (
              <li
                key={item.id}
                className={`flex items-center gap-3 rounded-xl border px-3.5 py-2.5 transition ${
                  isActive
                    ? "border-[#38BDF8] bg-[#FFFFFF] shadow-xs"
                    : isCompleted
                    ? "border-[#10B981]/50 bg-emerald-50"
                    : "border-sky-100 bg-white/70"
                }`}
              >
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    isActive
                      ? "bg-[#38BDF8] text-[#0C2D48]"
                      : isCompleted
                      ? "bg-[#10B981] text-white"
                      : "bg-slate-200 text-[#475569]"
                  }`}
                >
                  {isCompleted ? <Check className="h-4 w-4" /> : idx + 1}
                </span>
                <div className="min-w-0">
                  <p
                    className={`truncate text-xs font-bold ${
                      isActive || isCompleted ? "text-[#0C2D48]" : "text-[#475569]"
                    }`}
                  >
                    {item.label}
                  </p>
                  <p className="truncate text-[11px] text-[#475569]">{item.sub}</p>
                </div>
              </li>
            );
          })}
        </ol>
      </nav>

      {/* STEP 1: TWO-COLUMN RUNNER REGISTRATION & LIVE SUMMARY */}
      {step === 1 && (
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="grid gap-6 lg:grid-cols-12 lg:items-start"
          noValidate
        >
          {/* LEFT CARD: Runner Registration Form (#FFFFFF) */}
          <section className="rounded-2xl border border-sky-200 bg-[#FFFFFF] p-6 shadow-sm sm:p-7 lg:col-span-7">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-2 border-b border-sky-100 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E0F2FE] text-[#0C2D48]">
                  <User className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#0C2D48]">Runner Details</h2>
                  <p className="text-xs text-[#475569]">
                    Fill in your participant profile and race distance.
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-[#10B981]/15 px-3 py-1 text-xs font-bold text-[#10B981]">
                {remainingCapacity.toLocaleString("en-IN")} /{" "}
                {maxCapacity.toLocaleString("en-IN")} slots left
              </span>
            </div>

            {serverError && (
              <div
                role="alert"
                className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800"
              >
                {serverError}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="fullName" className="block text-xs font-semibold text-[#0C2D48]">
                  Full Name *
                </label>
                <input
                  id="fullName"
                  type="text"
                  autoComplete="name"
                  placeholder="e.g. Aarav Sharma"
                  {...register("fullName")}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0C2D48] outline-none transition focus:border-[#38BDF8] focus:ring-2 focus:ring-[#E0F2FE]"
                />
                {errors.fullName && (
                  <p className="mt-1 text-xs text-rose-600">{errors.fullName.message}</p>
                )}
              </div>

              <div>
                <label htmlFor="email" className="block text-xs font-semibold text-[#0C2D48]">
                  Email Address *
                </label>
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="runner@example.com"
                  {...register("email")}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0C2D48] outline-none transition focus:border-[#38BDF8] focus:ring-2 focus:ring-[#E0F2FE]"
                />
                {errors.email && (
                  <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="mobile" className="block text-xs font-semibold text-[#0C2D48]">
                    Mobile Number *
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-[#0C2D48]">
                    <input
                      type="checkbox"
                      checked={sameAsMobile}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setSameAsMobile(checked);
                        if (checked) {
                          setValue("whatsapp", watched.mobile || "", {
                            shouldValidate: Boolean(watched.mobile),
                          });
                        }
                      }}
                      className="rounded border-slate-300 text-[#10B981]"
                    />
                    WhatsApp same
                  </label>
                </div>
                <input
                  id="mobile"
                  type="tel"
                  inputMode="numeric"
                  placeholder="9876543210"
                  {...register("mobile", {
                    onChange: (e) => {
                      if (sameAsMobile) {
                        setValue("whatsapp", e.target.value, { shouldValidate: false });
                      }
                    },
                  })}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0C2D48] outline-none transition focus:border-[#38BDF8] focus:ring-2 focus:ring-[#E0F2FE]"
                />
                {errors.mobile && (
                  <p className="mt-1 text-xs text-rose-600">{errors.mobile.message}</p>
                )}
              </div>

              {!sameAsMobile && (
                <div className="sm:col-span-2">
                  <label htmlFor="whatsapp" className="block text-xs font-semibold text-[#0C2D48]">
                    WhatsApp Number *
                  </label>
                  <input
                    id="whatsapp"
                    type="tel"
                    inputMode="numeric"
                    placeholder="9876543210"
                    {...register("whatsapp")}
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0C2D48] outline-none transition focus:border-[#38BDF8] focus:ring-2 focus:ring-[#E0F2FE]"
                  />
                  {errors.whatsapp && (
                    <p className="mt-1 text-xs text-rose-600">{errors.whatsapp.message}</p>
                  )}
                </div>
              )}

              <div>
                <label htmlFor="age" className="block text-xs font-semibold text-[#0C2D48]">
                  Age *
                </label>
                <input
                  id="age"
                  type="number"
                  min={10}
                  max={100}
                  placeholder="24"
                  {...register("age")}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0C2D48] outline-none transition focus:border-[#38BDF8] focus:ring-2 focus:ring-[#E0F2FE]"
                />
                {errors.age && (
                  <p className="mt-1 text-xs text-rose-600">{errors.age.message}</p>
                )}
              </div>

              <div>
                <label htmlFor="gender" className="block text-xs font-semibold text-[#0C2D48]">
                  Gender *
                </label>
                <select
                  id="gender"
                  {...register("gender")}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0C2D48] outline-none transition focus:border-[#38BDF8] focus:ring-2 focus:ring-[#E0F2FE]"
                >
                  {GENDERS.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
                {errors.gender && (
                  <p className="mt-1 text-xs text-rose-600">{errors.gender.message}</p>
                )}
              </div>

              <div>
                <label htmlFor="city" className="block text-xs font-semibold text-[#0C2D48]">
                  City *
                </label>
                <input
                  id="city"
                  type="text"
                  placeholder="e.g. Bengaluru"
                  {...register("city")}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0C2D48] outline-none transition focus:border-[#38BDF8] focus:ring-2 focus:ring-[#E0F2FE]"
                />
                {errors.city && (
                  <p className="mt-1 text-xs text-rose-600">{errors.city.message}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="emergencyContact"
                  className="block text-xs font-semibold text-[#0C2D48]"
                >
                  Emergency Contact *
                </label>
                <input
                  id="emergencyContact"
                  type="tel"
                  inputMode="numeric"
                  placeholder="9876543211"
                  {...register("emergencyContact")}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0C2D48] outline-none transition focus:border-[#38BDF8] focus:ring-2 focus:ring-[#E0F2FE]"
                />
                {errors.emergencyContact && (
                  <p className="mt-1 text-xs text-rose-600">
                    {errors.emergencyContact.message}
                  </p>
                )}
              </div>
            </div>

            {/* Race Category Cards */}
            <div className="mt-6">
              <span className="block text-xs font-semibold text-[#0C2D48]">
                Race Category *
              </span>
              <div className="mt-2 grid gap-3">
                {(Object.keys(PACKAGES) as PackageType[]).map((pkgKey) => {
                  const pkg = PACKAGES[pkgKey];
                  const isSelected = selectedPackageKey === pkgKey;
                  return (
                    <label
                      key={pkgKey}
                      className={`flex cursor-pointer items-center justify-between gap-4 rounded-xl border p-4 transition ${
                        isSelected
                          ? "border-[#38BDF8] bg-[#E0F2FE] ring-2 ring-[#38BDF8]/30"
                          : "border-slate-200 bg-white hover:border-[#38BDF8]"
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <input
                          type="radio"
                          value={pkgKey}
                          {...register("packageId")}
                          className="mt-1 h-4 w-4 text-[#0C2D48]"
                        />
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-[#0C2D48]">
                              {pkg.label}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold text-white ${
                                isSelected ? "bg-[#0C2D48]" : "bg-[#475569]"
                              }`}
                            >
                              {pkg.distanceTag}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-[#475569]">{pkg.description}</p>
                        </div>
                      </div>
                      <span className="shrink-0 text-base font-extrabold text-[#0C2D48]">
                        ₹{pkg.amountInr.toLocaleString("en-IN")}
                      </span>
                    </label>
                  );
                })}
              </div>
              {errors.packageId && (
                <p className="mt-1 text-xs text-rose-600">{errors.packageId.message}</p>
              )}
            </div>

            {/* T-Shirt Size Pill Selector */}
            <div className="mt-6">
              <span className="block text-xs font-semibold text-[#0C2D48]">
                Official Dry-Fit T-Shirt Size *
              </span>
              <div className="mt-2 grid grid-cols-4 gap-2.5">
                {TSHIRT_SIZES.map((size) => {
                  const isSelected = watched.tshirtSize === size;
                  return (
                    <label
                      key={size}
                      className={`flex cursor-pointer items-center justify-center rounded-xl border py-2.5 text-sm font-bold transition ${
                        isSelected
                          ? "border-[#10B981] bg-emerald-50 text-[#0C2D48] ring-2 ring-[#10B981]/30"
                          : "border-slate-200 bg-white text-[#475569] hover:border-[#38BDF8]"
                      }`}
                    >
                      <input
                        type="radio"
                        value={size}
                        {...register("tshirtSize")}
                        className="sr-only"
                      />
                      {size}
                    </label>
                  );
                })}
              </div>
              {errors.tshirtSize && (
                <p className="mt-1 text-xs text-rose-600">{errors.tshirtSize.message}</p>
              )}
            </div>

            {/* Terms & Waiver */}
            <div className="mt-6 rounded-xl border border-sky-200 bg-[#E0F2FE]/45 p-4">
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  {...register("privacyConsent")}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#10B981]"
                />
                <span className="text-xs leading-relaxed text-[#475569]">
                  I agree to the{" "}
                  <strong className="text-[#0C2D48]">
                    Marathon Terms, Medical & Safety Waiver
                  </strong>{" "}
                  and consent to storing my emergency contact & registration details for race-day
                  safety and timing verification.{" "}
                  <button
                    type="button"
                    onClick={() => setShowWaiver((prev) => !prev)}
                    className="inline-flex items-center gap-1 font-semibold text-[#0C2D48] underline"
                  >
                    <Info className="h-3.5 w-3.5 text-[#38BDF8]" />
                    Read Waiver & Policy
                  </button>
                </span>
              </label>
              {errors.privacyConsent && (
                <p className="mt-1.5 text-xs text-rose-600">
                  {errors.privacyConsent.message}
                </p>
              )}

              {showWaiver && (
                <div className="mt-3 rounded-lg border border-sky-200 bg-white p-3 text-xs leading-relaxed text-[#475569]">
                  <strong className="text-[#0C2D48]">Runner Waiver & Data Privacy:</strong> By
                  registering, you confirm you are medically fit to participate in your chosen
                  race distance (5 KM or 10 KM) at MES Ground, Bengaluru. Emergency contact and
                  mobile details remain strictly confidential with race organizers and medical
                  teams, and all participant data is stored only until{" "}
                  <strong className="text-[#0C2D48]">February 20, 2027</strong>, after which it
                  is automatically deleted.
                </div>
              )}
            </div>

            <div className="mt-5">
              <TurnstileWidget onToken={handleTurnstileToken} />
            </div>
          </section>

          {/* RIGHT CARD: Live Registration Summary */}
          <aside className="rounded-2xl border border-[#38BDF8]/50 bg-[#FFFFFF] shadow-sm lg:sticky lg:top-20 lg:col-span-5">
            <div className="rounded-t-2xl bg-[#0C2D48] px-6 py-5 text-white">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#38BDF8]">
                  Registration Summary
                </p>
                <span className="rounded-full bg-[#38BDF8] px-2.5 py-0.5 text-xs font-bold text-[#0C2D48]">
                  {selectedPkg.distanceTag}
                </span>
              </div>
              <h3 className="mt-1 text-xl font-extrabold">{selectedPkg.label}</h3>
            </div>

            <div className="p-6">
              {/* Live Runner Preview */}
              <div className="space-y-2.5 rounded-xl border border-sky-200 bg-[#E0F2FE]/60 p-4 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#475569]">Runner</span>
                  <span className="font-bold text-[#0C2D48]">
                    {watched.fullName?.trim() || "—"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#475569]">Email</span>
                  <span className="truncate font-medium text-[#0C2D48]">
                    {watched.email?.trim() || "—"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#475569]">Mobile</span>
                  <span className="font-mono font-medium text-[#0C2D48]">
                    {watched.mobile?.trim() || "—"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#475569]">Age / Gender</span>
                  <span className="font-medium text-[#0C2D48]">
                    {watched.age ? `${watched.age} yrs` : "—"} / {watched.gender || "—"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1 text-[#475569]">
                    <MapPin className="h-3.5 w-3.5 text-[#10B981]" /> City
                  </span>
                  <span className="font-medium text-[#0C2D48]">
                    {watched.city?.trim() || "—"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1 text-[#475569]">
                    <Shirt className="h-3.5 w-3.5 text-[#10B981]" /> T-Shirt Size
                  </span>
                  <span className="rounded-md bg-[#10B981] px-2 py-0.5 font-bold text-white">
                    {watched.tshirtSize || "M"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1 text-[#475569]">
                    <Phone className="h-3.5 w-3.5 text-[#10B981]" /> Emergency Contact
                  </span>
                  <span className="font-mono font-medium text-[#0C2D48]">
                    {watched.emergencyContact?.trim() || "—"}
                  </span>
                </div>
              </div>

              {/* Dynamic Fee Breakdown */}
              <div className="mt-5 space-y-2.5 border-t border-sky-100 pt-4 text-xs">
                <div className="flex items-center justify-between text-[#475569]">
                  <span>{selectedPkg.label} Fee</span>
                  <span className="font-semibold text-[#0C2D48]">
                    ₹{selectedPkg.amountInr.toLocaleString("en-IN")}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[#475569]">
                  <span>T-Shirt, Bib & Refreshment</span>
                  <span className="font-bold text-[#10B981]">Inclusive</span>
                </div>
                <div className="flex items-center justify-between text-[#475569]">
                  <span>Platform Fee</span>
                  <span className="font-semibold text-[#0C2D48]">₹0</span>
                </div>
                <div className="flex items-center justify-between border-t border-sky-200 pt-3 text-base font-extrabold text-[#0C2D48]">
                  <span>Total Payable</span>
                  <span className="text-xl text-[#0C2D48]">
                    ₹{selectedPkg.amountInr.toLocaleString("en-IN")}
                  </span>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#FF5722] px-5 py-3.5 text-sm font-bold text-white shadow-md shadow-orange-500/20 transition hover:bg-[#e64a19] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Validating & Reserving Slot...
                  </>
                ) : (
                  <>
                    <CreditCard className="h-4 w-4" />
                    Proceed to Payment • ₹{selectedPkg.amountInr.toLocaleString("en-IN")}
                  </>
                )}
              </button>

              <div className="mt-3 flex items-start gap-2 rounded-xl border border-sky-100 bg-[#E0F2FE]/45 px-3 py-2.5 text-[11px] leading-relaxed text-[#475569]">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" />
                <span>
                  Mock/placeholder checkout enabled — live PhonePe payment gateway will be
                  connected here later.
                </span>
              </div>
            </div>
          </aside>
        </form>
      )}

      {/* STEP 2: INLINE PAYMENT & CONFIRMATION VIEW */}
      {step === 2 && createdState && (
        <section className="mx-auto max-w-2xl rounded-2xl border border-sky-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-sky-100 pb-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#38BDF8]">
                Slot Reserved • Step 2
              </p>
              <h2 className="mt-1 text-xl font-extrabold text-[#0C2D48]">
                Payment & Confirmation
              </h2>
            </div>
            <StatusBadge status={createdState.registration.paymentStatus} />
          </div>

          <div className="mt-5 grid gap-4 rounded-xl border border-sky-200 bg-[#E0F2FE]/55 p-4 sm:grid-cols-2">
            <div>
              <p className="text-xs text-[#475569]">Registration ID</p>
              <p className="mt-1 font-mono text-base font-bold text-[#0C2D48]">
                {createdState.registration.registrationId}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#475569]">Merchant Reference</p>
              <p className="mt-1 font-mono text-xs font-semibold text-[#0C2D48]">
                {createdState.registration.merchantReferenceId}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#475569]">Race Category</p>
              <p className="mt-1 text-sm font-semibold text-[#0C2D48]">
                {createdState.registration.packageLabel} (
                {formatInrFromPaise(createdState.registration.amountPaise)})
              </p>
            </div>
            <div>
              <p className="text-xs text-[#475569]">Runner / T-Shirt</p>
              <p className="mt-1 text-sm font-semibold text-[#0C2D48]">
                {createdState.runnerSnapshot.fullName} • Size{" "}
                {createdState.runnerSnapshot.tshirtSize}
              </p>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setShowPaymentModal(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-[#FF5722] px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#e64a19]"
            >
              <CreditCard className="h-4 w-4" />
              Open Mock Payment Confirmation
            </button>
            <Link
              href={createdState.registration.statusUrl.replace(/^https?:\/\/[^/]+/, "")}
              className="text-xs font-bold text-[#0C2D48] hover:underline"
            >
              View Payment Status Page →
            </Link>
          </div>
        </section>
      )}

      {/* STEP 3: OFFICIAL RACE PASS */}
      {step === 3 && createdState && (
        <section className="mx-auto max-w-2xl overflow-hidden rounded-2xl border border-sky-200 bg-white shadow-md">
          <div className="bg-[#0C2D48] px-6 py-6 text-white sm:px-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Ticket className="h-6 w-6 text-[#38BDF8]" />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#38BDF8]">
                    Run For A Healthier Bengaluru • MES Ground
                  </p>
                  <h2 className="text-xl font-extrabold">Official Runner Race Pass</h2>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#10B981] px-3 py-1 text-xs font-bold text-white">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Confirmed
              </span>
            </div>
          </div>

          <div className="p-6 sm:p-8">
            <div className="grid gap-4 rounded-xl border border-sky-200 bg-[#E0F2FE]/55 p-5 sm:grid-cols-2">
              <div>
                <p className="text-xs font-medium text-[#475569]">Runner Pass / Reg ID</p>
                <div className="mt-1 flex items-center gap-2">
                  <span className="font-mono text-lg font-extrabold text-[#0C2D48]">
                    {createdState.registration.registrationId}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy("passId", createdState.registration.registrationId)
                    }
                    className="inline-flex items-center gap-1 rounded-md border border-sky-200 bg-white px-2 py-1 text-xs font-medium text-[#0C2D48] hover:bg-[#E0F2FE]"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    {copiedKey === "passId" ? "Copied" : "Copy"}
                  </button>
                </div>
              </div>

              <div>
                <p className="text-xs font-medium text-[#475569]">Runner Name</p>
                <p className="mt-1 text-base font-bold text-[#0C2D48]">
                  {createdState.runnerSnapshot.fullName}
                </p>
              </div>

              <div>
                <p className="text-xs font-medium text-[#475569]">Race Category</p>
                <p className="mt-1 inline-flex items-center gap-1.5 text-sm font-bold text-[#0C2D48]">
                  <Award className="h-4 w-4 text-[#10B981]" />
                  {createdState.registration.packageLabel} (
                  {formatInrFromPaise(createdState.registration.amountPaise)})
                </p>
              </div>

              <div>
                <p className="text-xs font-medium text-[#475569]">T-Shirt Size & City</p>
                <p className="mt-1 text-sm font-semibold text-[#0C2D48]">
                  Size {createdState.runnerSnapshot.tshirtSize} •{" "}
                  {createdState.runnerSnapshot.city}
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-sky-100 pt-5">
              <Link
                href={createdState.registration.statusUrl.replace(/^https?:\/\/[^/]+/, "")}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0C2D48] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-95"
              >
                Open Live Pass Status
              </Link>
              <button
                type="button"
                onClick={handleReset}
                className="text-xs font-bold text-[#FF5722] hover:underline"
              >
                Register Another Runner
              </button>
            </div>
          </div>
        </section>
      )}

      {/* CONFIRMATION & MOCK PAYMENT MODAL */}
      {showPaymentModal && createdState && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="mock-checkout-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C2D48]/65 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-sky-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between bg-[#0C2D48] px-6 py-4 text-white">
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-[#38BDF8]" />
                <h2 id="mock-checkout-title" className="text-base font-bold">
                  Mock PhonePe Checkout
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowPaymentModal(false)}
                className="rounded-lg p-1 text-white/80 hover:bg-white/15 hover:text-white"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 p-6">
              <div className="rounded-xl border border-[#38BDF8]/40 bg-[#E0F2FE] p-4 text-xs text-[#0C2D48]">
                <p className="font-bold">Runner Slot Reserved!</p>
                <p className="mt-1 text-[#475569]">
                  Your Registration ID{" "}
                  <strong className="font-mono text-[#0C2D48]">
                    {createdState.registration.registrationId}
                  </strong>{" "}
                  has been created. PhonePe Gateway will be connected here later; click below
                  to test completing your mock payment and issuing your Race Pass.
                </p>
              </div>

              <div className="space-y-2 rounded-xl border border-sky-100 bg-slate-50 p-4 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#475569]">Runner</span>
                  <span className="font-semibold text-[#0C2D48]">
                    {createdState.runnerSnapshot.fullName}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#475569]">Category</span>
                  <span className="font-semibold text-[#0C2D48]">
                    {createdState.registration.packageLabel}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#475569]">Merchant Ref</span>
                  <span className="font-mono text-[#0C2D48]">
                    {createdState.registration.merchantReferenceId}
                  </span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-extrabold text-[#0C2D48]">
                  <span>Amount</span>
                  <span>{formatInrFromPaise(createdState.registration.amountPaise)}</span>
                </div>
              </div>

              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  disabled={simulatingPayment}
                  onClick={handleMockCompletePayment}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#FF5722] px-4 py-3 text-sm font-bold text-white shadow-sm hover:bg-[#e64a19] disabled:opacity-60"
                >
                  {simulatingPayment ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Confirming Mock Payment...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      Simulate Payment Success & Get Race Pass
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setShowPaymentModal(false)}
                  className="w-full rounded-xl border border-sky-200 px-4 py-2.5 text-xs font-semibold text-[#475569] hover:bg-[#E0F2FE]/50"
                >
                  Keep Pending & Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
