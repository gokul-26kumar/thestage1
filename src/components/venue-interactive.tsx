"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  Car,
  CheckSquare,
  Clock,
  Droplets,
  ExternalLink,
  Flag,
  HeartPulse,
  MapPin,
  Shirt,
  Square,
  Utensils,
} from "lucide-react";
import { EVENT_DETAILS } from "@/lib/constants";

type WaveFilter = "all" | "5k" | "10k";

const SCHEDULE_ITEMS: Array<{
  time: string;
  title: string;
  detail: string;
  wave: WaveFilter;
}> = [
  {
    time: "05:15 AM",
    title: "Gates Open & Bib Verification",
    detail: "Report at MES Ground main gate; baggage counter & kit desk open.",
    wave: "all",
  },
  {
    time: "05:40 AM",
    title: "Zumba Warm-Up & Route Briefing",
    detail: "Guided group warm-up and safety announcement at the Main Stage.",
    wave: "all",
  },
  {
    time: "06:00 AM",
    title: "10 KM Run Flag-Off",
    detail: "Official 10 KM wave start from the North Start/Finish Arch.",
    wave: "10k",
  },
  {
    time: "06:20 AM",
    title: "5 KM Run Flag-Off",
    detail: "Community 5 KM wave start from the Start/Finish Arch.",
    wave: "5k",
  },
  {
    time: "07:15 AM",
    title: "Medal, Certificate & Finisher Refreshments",
    detail:
      "Collect your official Finisher Medal & Certificate alongside healthy post-run refreshments, hydration & photo wall.",
    wave: "all",
  },
];

const VENUE_ZONES = [
  {
    id: "start-arch",
    name: "Start & Finish Arch",
    badge: "Main Track",
    summary: "Central staging corral for 10 KM (6:00 AM) and 5 KM (6:20 AM) waves.",
    notes:
      "Line up 15 minutes prior to your wave start time. Pacers and marshals will guide runners along the marked loop.",
    icon: Flag,
  },
  {
    id: "kit-desk",
    name: "Bib & T-Shirt Desk",
    badge: "Ground Entry",
    summary: "Present your TS1 Registration ID to verify Bib & Dry-Fit T-Shirt sizing.",
    notes:
      "T-Shirts (S, M, L, XL) and official race bibs are inclusive with every confirmed 5 KM and 10 KM pass.",
    icon: Shirt,
  },
  {
    id: "hydration",
    name: "Hydration & Medical Aid",
    badge: "On-Course & Base",
    summary: "Water stations, electrolyte support, and trained first-aid responders.",
    notes:
      "Emergency contact records submitted during registration are accessible immediately by race medical marshals if needed.",
    icon: HeartPulse,
  },
  {
    id: "refreshments",
    name: "Medal, Certificate & Refreshment Pavilion",
    badge: "Post-Finish",
    summary:
      "Collect your Finisher Medal, Certificate, and inclusive post-race refreshments.",
    notes:
      "Show your race bib at the Finisher Pavilion after crossing the finish line to receive your medal, certificate, and refreshments.",
    icon: Utensils,
  },
  {
    id: "parking",
    name: "Parking & Transit Access",
    badge: "Bengaluru",
    summary: "Accessible via main Bengaluru roads, BMTC bus routes & Metro.",
    notes:
      "Arrive by 5:15 AM for smooth entry. Two-wheeler and car parking bays are available near the ground perimeter.",
    icon: Car,
  },
] as const;

const CHECKLIST_ITEMS = [
  "Registration Pass ID (TS1-XXXXXX)",
  "Official Race Bib & Safety Pins",
  "Event Dry-Fit T-Shirt",
  "Valid Photo ID for check-in",
];

export function VenueInteractive() {
  const [waveFilter, setWaveFilter] = useState<WaveFilter>("all");
  const [activeZoneId, setActiveZoneId] = useState<string>(VENUE_ZONES[0].id);
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});

  const visibleSchedule = SCHEDULE_ITEMS.filter(
    (item) => waveFilter === "all" || item.wave === "all" || item.wave === waveFilter
  );
  const activeZone =
    VENUE_ZONES.find((z) => z.id === activeZoneId) ?? VENUE_ZONES[0];
  const ActiveZoneIcon = activeZone.icon;

  const completedCount = CHECKLIST_ITEMS.filter((item) => checkedItems[item]).length;

  return (
    <div className="space-y-8">
      {/* Interactive Schedule (#E0F2FE Morning Sky Blue section) & Ground Zone Explorer (#FFFFFF) */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Race-Day Schedule */}
        <section className="rounded-2xl border border-[#38BDF8]/40 bg-[#E0F2FE] p-6 shadow-sm lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sky-200 pb-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#0C2D48]">
                Jan 10th • Race Morning
              </p>
              <h2 className="text-lg font-extrabold text-[#0C2D48]">
                Interactive Race Schedule
              </h2>
            </div>

            <div className="inline-flex rounded-xl border border-sky-200 bg-white p-1 text-xs font-semibold">
              {[
                { id: "all" as const, label: "All" },
                { id: "5k" as const, label: "5 KM" },
                { id: "10k" as const, label: "10 KM" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setWaveFilter(tab.id)}
                  className={`rounded-lg px-3 py-1 transition ${
                    waveFilter === tab.id
                      ? "bg-[#0C2D48] text-white shadow-xs"
                      : "text-[#475569] hover:text-[#0C2D48]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <ol className="mt-5 space-y-3">
            {visibleSchedule.map((item) => (
              <li
                key={item.time + item.title}
                className="flex items-start gap-3.5 rounded-xl border border-sky-200 bg-[#FFFFFF] p-3.5"
              >
                <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#0C2D48] px-2.5 py-1 font-mono text-xs font-bold text-[#38BDF8]">
                  <Clock className="h-3 w-3" />
                  {item.time}
                </span>
                <div>
                  <p className="text-sm font-bold text-[#0C2D48]">{item.title}</p>
                  <p className="mt-0.5 text-xs text-[#475569]">{item.detail}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        {/* Ground Zones Explorer (Crisp White) */}
        <section className="rounded-2xl border border-sky-200 bg-[#FFFFFF] p-6 shadow-sm lg:col-span-6">
          <div className="border-b border-sky-100 pb-4">
            <p className="text-xs font-bold uppercase tracking-wider text-[#10B981]">
              MES Ground Map Guide
            </p>
            <h2 className="text-lg font-extrabold text-[#0C2D48]">
              Explore Venue Zones & Facilities
            </h2>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {VENUE_ZONES.map((zone) => {
              const selected = zone.id === activeZone.id;
              return (
                <button
                  key={zone.id}
                  type="button"
                  onClick={() => setActiveZoneId(zone.id)}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                    selected
                      ? "border-[#38BDF8] bg-[#E0F2FE] text-[#0C2D48] ring-2 ring-[#38BDF8]/30"
                      : "border-slate-200 bg-white text-[#475569] hover:border-[#38BDF8]"
                  }`}
                >
                  {zone.name}
                </button>
              );
            })}
          </div>

          <div className="mt-5 rounded-2xl border border-sky-200 bg-[#E0F2FE]/55 p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#10B981] text-white">
                  <ActiveZoneIcon className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-base font-extrabold text-[#0C2D48]">
                    {activeZone.name}
                  </h3>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#475569]">
                    {activeZone.badge}
                  </span>
                </div>
              </div>
              <Droplets className="h-5 w-5 text-[#38BDF8]" />
            </div>

            <p className="mt-4 text-sm font-medium text-[#0C2D48]">
              {activeZone.summary}
            </p>
            <p className="mt-2 text-xs leading-relaxed text-[#475569]">
              {activeZone.notes}
            </p>
          </div>

          {/* Interactive Runner Checklist */}
          <div className="mt-5 rounded-2xl border border-sky-100 bg-[#FFFFFF] p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-[#0C2D48]">
                Race-Day Checklist
              </p>
              <span className="rounded-full bg-[#10B981] px-2.5 py-0.5 text-[11px] font-bold text-white">
                {completedCount} / {CHECKLIST_ITEMS.length} Ready
              </span>
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {CHECKLIST_ITEMS.map((item) => {
                const checked = Boolean(checkedItems[item]);
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() =>
                      setCheckedItems((prev) => ({ ...prev, [item]: !prev[item] }))
                    }
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs transition ${
                      checked
                        ? "border-[#10B981] bg-emerald-50 font-semibold text-[#0C2D48]"
                        : "border-slate-200 bg-slate-50 text-[#475569] hover:bg-[#E0F2FE]/40"
                    }`}
                  >
                    {checked ? (
                      <CheckSquare className="h-4 w-4 shrink-0 text-[#10B981]" />
                    ) : (
                      <Square className="h-4 w-4 shrink-0 text-[#475569]" />
                    )}
                    <span>{item}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      </div>

      {/* Race Venue Map (MES Ground) */}
      <section className="overflow-hidden rounded-2xl border border-[#38BDF8]/40 bg-[#FFFFFF] shadow-sm">
        <div className="h-1 w-full bg-[#38BDF8]" />
        <div className="flex flex-col justify-between gap-4 border-b border-sky-100 p-6 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-[#10B981]">
              <MapPin className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-[#0C2D48]">
                {EVENT_DETAILS.venueFull}
              </h2>
              <p className="text-xs text-[#475569]">
                Official Race Venue for Run For A Healthier Bengaluru • Jan 10th
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <a
              href="https://www.google.com/maps/search/?api=1&query=MES+Ground+Bengaluru"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#38BDF8] bg-white px-4 py-2 text-xs font-bold text-[#0C2D48] hover:bg-[#E0F2FE]"
            >
              Open Venue in Maps
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <Link
              href="/register"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF5722] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#e64a19]"
            >
              Register Now
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        <div className="h-[340px] w-full bg-[#E0F2FE]">
          <iframe
            title="MES Ground Bengaluru Map"
            src="https://maps.google.com/maps?q=MES%20Ground%20Bengaluru&t=&z=15&ie=UTF8&iwloc=&output=embed"
            className="h-full w-full border-0"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        </div>
      </section>

      {/* THE STAGE 1 Office & Contact Location */}
      <section className="flex flex-col justify-between gap-4 rounded-2xl border border-sky-200 bg-[#E0F2FE]/60 p-6 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0C2D48] text-white">
            <Building2 className="h-5 w-5 text-[#38BDF8]" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#0C2D48]">
              THE STAGE 1 Office & Contact Address
            </p>
            <p className="mt-1 text-sm font-semibold text-[#0C2D48]">
              {EVENT_DETAILS.officeAddress}
            </p>
            <p className="mt-0.5 text-xs text-[#475569]">
              Reach out to our organizing team for sponsor, partner, or participant support.
            </p>
          </div>
        </div>

        <a
          href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
            EVENT_DETAILS.officeAddress
          )}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#38BDF8] bg-white px-4 py-2 text-xs font-bold text-[#0C2D48] hover:bg-[#E0F2FE]"
        >
          Open Office in Maps
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </section>
    </div>
  );
}
