import type { Metadata } from "next";
import { CalendarDays, MapPin, ShieldCheck } from "lucide-react";
import { GlitchLines } from "@/components/animations/glitch-reveal";
import { SiteFooter } from "@/components/site-footer";
import { SiteNavbar } from "@/components/site-navbar";
import { VenueInteractive } from "@/components/venue-interactive";
import { EVENT_DETAILS } from "@/lib/constants";

export const metadata: Metadata = {
  title: "Interactive Venue Guide | THE STAGE 1 — MES Ground, Bengaluru",
  description:
    "Explore MES Ground, Bengaluru zones, wave start schedule, bib collection, hydration stations, and route map for Run For A Healthier Bengaluru.",
  alternates: {
    canonical: "/venue",
  },
};

export default function VenuePage() {
  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#0C2D48]">
      <SiteNavbar />

      <main className="mx-auto max-w-[1380px] space-y-6 px-4 py-6 sm:space-y-8 sm:px-6 sm:py-10 lg:px-7 lg:py-12">
        <header className="rounded-2xl border border-sky-200 bg-[#FFFFFF] p-5 shadow-sm sm:rounded-3xl sm:p-8">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0">
              <span className="animate-fade-up inline-flex items-center gap-1.5 rounded-full bg-[#10B981] px-3 py-1 text-xs font-bold text-white">
                <MapPin className="h-3.5 w-3.5" />
                Official Race Venue & Guide
              </span>
              <GlitchLines
                as="h1"
                trigger="mount"
                baseDelayMs={120}
                staggerMs={120}
                className="mt-2.5 text-[clamp(28px,7vw,36px)] leading-[0.98] text-[#0C2D48] sm:text-5xl"
                lines={[
                  { text: "MES GROUND," },
                  { text: "BENGALURU.", accentClassName: "text-[#38BDF8]" },
                ]}
              />
              <p
                className="animate-fade-up mt-3 max-w-2xl text-sm text-[#475569]"
                style={{ animationDelay: "340ms" }}
              >
                Everything runners need for race morning at {EVENT_DETAILS.venueName}: wave
                schedules, interactive ground zones, hydration & medical points, and live map
                directions.
              </p>
            </div>

            <div
              className="animate-fade-up flex flex-wrap gap-3"
              style={{ animationDelay: "380ms" }}
            >
              <div className="flex items-center gap-2 rounded-xl border border-sky-200 bg-[#E0F2FE]/65 px-4 py-3 text-xs">
                <CalendarDays className="h-4 w-4 text-[#0C2D48]" />
                <div>
                  <p className="text-[10px] font-semibold uppercase text-[#475569]">
                    Event Date
                  </p>
                  <p className="font-bold text-[#0C2D48]">{EVENT_DETAILS.eventShortDate}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 rounded-xl border border-sky-200 bg-[#E0F2FE]/65 px-4 py-3 text-xs">
                <ShieldCheck className="h-4 w-4 text-[#10B981]" />
                <div>
                  <p className="text-[10px] font-semibold uppercase text-[#475569]">
                    Included
                  </p>
                  <p className="font-bold text-[#0C2D48]">
                    T-Shirt • Bib • Medal • Cert • Food
                  </p>
                </div>
              </div>
            </div>
          </div>
        </header>

        <VenueInteractive />
      </main>

      <SiteFooter />
    </div>
  );
}
