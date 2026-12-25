"use client";

import { useMemo, useState } from "react";
import { MAX_PARTICIPANTS, PACKAGES } from "@/lib/constants";

type CategoryMix = "5k" | "10k" | "both";
type VenueTier = "standard" | "enhanced" | "premium";

function formatInr(amount: number): string {
  const rounded = Math.round(amount);
  const absFormatted = Math.abs(rounded).toLocaleString("en-IN");
  return rounded < 0 ? `-₹${absFormatted}` : `₹${absFormatted}`;
}

export function EventEstimationCalculator({
  livePaidCount = 0,
}: {
  livePaidCount?: number;
}) {
  const [categoryMix, setCategoryMix] = useState<CategoryMix>("both");
  const [runners, setRunners] = useState<number>(800);
  const [includeKits, setIncludeKits] = useState<boolean>(true);
  const [includeRefreshments, setIncludeRefreshments] = useState<boolean>(true);
  const [venueTier, setVenueTier] = useState<VenueTier>("standard");

  const projection = useMemo(() => {
    const avgTicket =
      categoryMix === "5k"
        ? PACKAGES["5k"].amountInr
        : categoryMix === "10k"
        ? PACKAGES["10k"].amountInr
        : Math.round(PACKAGES["5k"].amountInr * 0.6 + PACKAGES["10k"].amountInr * 0.4);

    const grossRevenue = runners * avgTicket;
    const gatewayFee = Math.round(grossRevenue * 0.02); // ~2% Cashfree PG fee

    const perRunnerKitCost = (includeKits ? 220 : 0) + (includeRefreshments ? 110 : 0);
    const variableCost = runners * perRunnerKitCost;

    const fixedVenueCost =
      venueTier === "standard" ? 85_000 : venueTier === "enhanced" ? 160_000 : 245_000;

    const totalCost = fixedVenueCost + variableCost + gatewayFee;
    const netSurplus = grossRevenue - totalCost;
    const marginPct =
      grossRevenue > 0 ? Math.round((netSurplus / grossRevenue) * 100) : 0;

    return {
      avgTicket,
      grossRevenue,
      gatewayFee,
      totalCost,
      netSurplus,
      marginPct,
      remainingSpots: Math.max(0, MAX_PARTICIPANTS - runners),
    };
  }, [categoryMix, runners, includeKits, includeRefreshments, venueTier]);

  const sliderPct = ((runners - 100) / (MAX_PARTICIPANTS - 100)) * 100;

  return (
    <section
      id="calculator-section"
      className="mx-auto w-full max-w-7xl rounded-3xl border border-white/10 bg-[#080808] px-4 py-12 md:px-10 md:py-16"
    >
      {/* Centered Header */}
      <div className="mx-auto mb-10 max-w-2xl text-center">
        <p className="font-mono text-xs uppercase tracking-widest text-zinc-400">
          Try event estimation calculator
        </p>
        <h2 className="mt-3 text-3xl font-normal tracking-tight text-white md:text-4xl">
          Plan marathon capacity, costs &amp; net revenue
        </h2>
      </div>

      {/* 2-Column Split Card */}
      <div className="grid grid-cols-1 overflow-hidden rounded-2xl border border-white/10 lg:grid-cols-2">
        {/* LEFT COLUMN (Calculator Controls) */}
        <div className="divide-y divide-[#1E1E1E] bg-[#0D0D0D] p-7 sm:p-8 lg:p-10">
          {/* 1. Category Mix (Radio Buttons) */}
          <div className="pb-6">
            <h3 className="text-base font-semibold text-white">
              Which race category mix are you projecting?
            </h3>
            <div className="mt-4 space-y-3">
              {[
                {
                  id: "5k" as const,
                  label: "5 KM Fun Run Only (₹799 / runner)",
                },
                {
                  id: "10k" as const,
                  label: "10 KM Fitness Run Only (₹999 / runner)",
                },
                {
                  id: "both" as const,
                  label: "Mixed 5 KM + 10 KM (60 / 40 split, avg ₹879)",
                },
              ].map((opt) => {
                const active = categoryMix === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setCategoryMix(opt.id)}
                    className="flex w-full items-center gap-3 text-left text-sm text-zinc-200 transition hover:text-white"
                  >
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition ${
                        active ? "border-[#FF5656]" : "border-zinc-600"
                      }`}
                    >
                      {active && <span className="h-2 w-2 rounded-full bg-[#FF5656]" />}
                    </span>
                    <span className={active ? "font-medium text-white" : "text-zinc-300"}>
                      {opt.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Expected Paid Participants (Slider) */}
          <div className="py-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-white">
                Expected Paid Participants:{" "}
                <span className="font-mono text-[#FF5656]">
                  {runners.toLocaleString("en-IN")}
                </span>
              </h3>
              {livePaidCount > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setRunners(
                      Math.min(
                        MAX_PARTICIPANTS,
                        Math.max(100, Math.round(livePaidCount / 50) * 50)
                      )
                    )
                  }
                  className="rounded-lg border border-white/10 bg-[#161616] px-2.5 py-1 text-[11px] font-medium text-zinc-300 hover:border-[#FF5656]/50 hover:text-white"
                >
                  Sync Live ({livePaidCount})
                </button>
              )}
            </div>

            <div className="mt-5">
              <input
                type="range"
                min={100}
                max={MAX_PARTICIPANTS}
                step={50}
                value={runners}
                onChange={(e) => setRunners(Number(e.target.value))}
                aria-label="Expected paid participants"
                style={{
                  background: `linear-gradient(to right, #FF5656 0%, #FF5656 ${sliderPct}%, #27272A ${sliderPct}%, #27272A 100%)`,
                }}
                className="h-2 w-full cursor-pointer appearance-none rounded-full outline-none [&::-moz-range-thumb]:h-5 [&::-moz-range-thumb]:w-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-white [&::-moz-range-thumb]:bg-[#FF5656] [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:bg-[#FF5656]"
              />
              <div className="mt-2 flex justify-between font-mono text-xs text-zinc-500">
                <span>100</span>
                <span>2,000</span>
              </div>
            </div>
          </div>

          {/* 3. Per-Runner Operations & Kit Add-ons (Checkboxes) */}
          <div className="py-6">
            <h3 className="text-base font-semibold text-white">
              Runner Kit &amp; On-Course Inclusions
            </h3>
            <div className="mt-4 space-y-3.5">
              <button
                type="button"
                onClick={() => setIncludeKits((prev) => !prev)}
                className="flex w-full items-center justify-between gap-3 text-left text-sm"
              >
                <span className="flex items-center gap-3 text-zinc-200">
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border-2 transition ${
                      includeKits
                        ? "border-[#FF5656] bg-[#FF5656]"
                        : "border-zinc-600 bg-transparent"
                    }`}
                  >
                    {includeKits && (
                      <svg
                        viewBox="0 0 12 10"
                        fill="none"
                        className="h-3 w-3 text-white"
                        aria-hidden="true"
                      >
                        <path
                          d="M1 5L4.5 8.5L11 1.5"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    )}
                  </span>
                  <span>Dry-fit T-Shirt + Race Bib Kit</span>
                </span>
                <span className="shrink-0 font-mono text-xs font-semibold text-[#FF5656]">
                  +₹220/runner
                </span>
              </button>

              <button
                type="button"
                onClick={() => setIncludeRefreshments((prev) => !prev)}
                className="flex w-full items-center justify-between gap-3 text-left text-sm"
              >
                <span className="flex items-center gap-3 text-zinc-200">
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border-2 transition ${
                      includeRefreshments
                        ? "border-[#FF5656] bg-[#FF5656]"
                        : "border-zinc-600 bg-transparent"
                    }`}
                  >
                    {includeRefreshments && (
                      <svg
                        viewBox="0 0 12 10"
                        fill="none"
                        className="h-3 w-3 text-white"
                        aria-hidden="true"
                      >
                        <path
                          d="M1 5L4.5 8.5L11 1.5"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    )}
                  </span>
                  <span>Hydration, Refreshments &amp; Medical Aid</span>
                </span>
                <span className="shrink-0 font-mono text-xs font-semibold text-[#FF5656]">
                  +₹110/runner
                </span>
              </button>
            </div>
          </div>

          {/* 4. Venue & Production Tier (Radio Buttons) */}
          <div className="pt-6">
            <h3 className="text-base font-semibold text-white">
              MES Ground Production Scale
            </h3>
            <div className="mt-4 space-y-3">
              {[
                {
                  id: "standard" as const,
                  label: "Standard Community Setup (MES Ground Base)",
                  cost: "₹85,000",
                },
                {
                  id: "enhanced" as const,
                  label: "Enhanced Stage, Sound & Timing Arch",
                  cost: "₹1,60,000",
                },
                {
                  id: "premium" as const,
                  label: "Full Expo Booths, Pacers & Broadcast",
                  cost: "₹2,45,000",
                },
              ].map((opt) => {
                const active = venueTier === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setVenueTier(opt.id)}
                    className="flex w-full items-center justify-between gap-3 text-left text-sm text-zinc-200 transition hover:text-white"
                  >
                    <span className="flex items-center gap-3">
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition ${
                          active ? "border-[#FF5656]" : "border-zinc-600"
                        }`}
                      >
                        {active && (
                          <span className="h-2 w-2 rounded-full bg-[#FF5656]" />
                        )}
                      </span>
                      <span className={active ? "font-medium text-white" : "text-zinc-300"}>
                        {opt.label}
                      </span>
                    </span>
                    <span className="shrink-0 font-mono text-xs font-semibold text-[#FF5656]">
                      {opt.cost}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN (Estimated Revenue & Net Surplus) */}
        <div className="flex flex-col justify-between border-t border-white/10 bg-[#09090B] p-7 sm:p-8 lg:border-t-0 lg:border-l lg:p-10">
          <div>
            <h3 className="text-2xl font-bold text-white">Estimated Event P&amp;L</h3>
            <p className="mt-2 text-sm leading-relaxed text-zinc-400">
              Live ₹ INR projection for Run For A Healthier Bengaluru using your active
              ₹799 / ₹999 entry fees, ~2% Cashfree gateway charges, runner kits, and MES
              Ground production.
            </p>
          </div>

          <div className="mt-6 space-y-4">
            {/* Card 1: Gross Revenue */}
            <div className="space-y-2 rounded-2xl border border-white/10 bg-white/[0.04] p-6">
              <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
                Gross Ticket Collections ({runners.toLocaleString("en-IN")} runners)
              </p>
              <p className="text-3xl font-bold text-white sm:text-4xl">
                {formatInr(projection.grossRevenue)}
              </p>
              <p className="text-xs text-zinc-400">
                Weighted average {formatInr(projection.avgTicket)} per participant
              </p>
            </div>

            {/* Card 2: Total Cost */}
            <div className="space-y-2 rounded-2xl border border-white/10 bg-white/[0.04] p-6">
              <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
                Estimated Venue, Kits &amp; Cashfree PG Cost
              </p>
              <p className="text-3xl font-bold text-white sm:text-4xl">
                {formatInr(projection.totalCost)}
              </p>
              <p className="text-xs text-zinc-400">
                Includes ~2% Cashfree gateway fee ({formatInr(projection.gatewayFee)})
              </p>
            </div>

            {/* Card 3: Net Surplus Gradient Card */}
            <div className="space-y-2 rounded-2xl bg-gradient-to-r from-pink-500 to-orange-500 p-6 text-white shadow-lg">
              <p className="text-xs font-semibold uppercase tracking-wider text-white/90">
                Projected Net Surplus • THE STAGE 1
              </p>
              <p className="text-4xl font-bold sm:text-5xl">
                {formatInr(projection.netSurplus)}
              </p>
              <p className="text-xs font-medium text-white/90">
                {projection.marginPct}% net margin •{" "}
                {projection.remainingSpots.toLocaleString("en-IN")} of{" "}
                {MAX_PARTICIPANTS.toLocaleString("en-IN")} spots unallocated
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
