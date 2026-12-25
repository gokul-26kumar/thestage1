import type { Metadata } from "next";
import { CheckCircle2 } from "lucide-react";
import { RegisterPageTabs } from "@/components/register-page-tabs";
import { SiteFooter } from "@/components/site-footer";
import { SiteNavbar } from "@/components/site-navbar";
import { EVENT_DETAILS, PACKAGES, type PackageType } from "@/lib/constants";
import { getRemainingCapacitySummary } from "@/lib/data/repository";
import { getPhonePeMode } from "@/lib/env";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Runner Registration & Status | THE STAGE 1",
  description:
    "Register online for THE STAGE 1 — Run For A Healthier Bengaluru (5 KM ₹799 or 10 KM ₹999) or verify your payment and download your Official Race Pass.",
  alternates: {
    canonical: "/register",
  },
};

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; view?: string }>;
}) {
  const [capacity, params] = await Promise.all([
    getRemainingCapacitySummary(),
    searchParams,
  ]);

  const rawCategory = (params.category || "").toLowerCase();
  const initialCategory: PackageType =
    rawCategory in PACKAGES ? (rawCategory as PackageType) : "5k";
  const defaultView = params.view === "status" ? "status" : "register";

  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#0C2D48]">
      <SiteNavbar />

      <main className="bg-[#FFFFFF] px-4 py-6 sm:px-6 sm:py-8 lg:px-7 lg:py-10">
        <div className="mx-auto max-w-[1380px]">
          <header className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#10B981] px-3 py-1 text-xs font-bold text-white shadow-xs">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Registration Open • {EVENT_DETAILS.eventShortDate}
              </span>
              <h1 className="mt-2.5 text-[clamp(24px,3.2vw,34px)] font-extrabold tracking-tight text-[#0C2D48]">
                {EVENT_DETAILS.eventTitle} — Runner Registration
              </h1>
              <p className="mt-1 text-sm text-[#475569]">
                {EVENT_DETAILS.venueName} • {EVENT_DETAILS.inclusions}
              </p>
            </div>
          </header>

          <RegisterPageTabs
            remainingCapacity={capacity.remainingCapacity}
            maxCapacity={capacity.maxCapacity}
            initialCategory={initialCategory}
            paymentMode={getPhonePeMode()}
            defaultView={defaultView}
          />
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
