import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  Building2,
  CalendarDays,
  CheckCircle2,
  HelpCircle,
  Mail,
  MapPin,
  Medal,
  Phone,
  Shirt,
  Ticket,
  Trophy,
  Utensils,
} from "lucide-react";
import { BengaluruRouteGlobe } from "@/components/animations/bengaluru-route-globe";
import { GlitchLines } from "@/components/animations/glitch-reveal";
import { HorizonGlow } from "@/components/animations/horizon-glow";
import { PinnedMarathonStats } from "@/components/animations/pinned-marathon-stats";
import { RaceJourneyStrip } from "@/components/animations/race-journey-strip";
import { CollaborationPartners } from "@/components/collaboration-partners";
import { CountdownTimer } from "@/components/countdown-timer";
import { SiteFooter } from "@/components/site-footer";
import { SiteNavbar } from "@/components/site-navbar";
import { StructuredData } from "@/components/structured-data";
import { EVENT_DETAILS, PACKAGES, type PackageType } from "@/lib/constants";

export const metadata: Metadata = {
  alternates: {
    canonical: "/",
  },
};

const FAQS = [
  {
    q: "What is included in the 5 KM and 10 KM registration fee?",
    a: "Every confirmed runner receives an official dry-fit T-shirt (S, M, L, XL), race bib, finisher medal, participant certificate, on-course hydration support, and post-finish refreshments.",
  },
  {
    q: "Where is the marathon held and what time should runners report?",
    a: "The race takes place at MES Ground, Bengaluru on Jan 10th. Gates open at 5:15 AM for bib verification and warm-up before the 6:00 AM flag-off.",
  },
  {
    q: "Where is THE STAGE 1 organizer office located?",
    a: `For organizer inquiries and support, visit THE STAGE 1 at ${EVENT_DETAILS.officeAddress}.`,
  },
  {
    q: "How do I check my Race Pass or payment status after registering?",
    a: "Visit the Race Pass page anytime and enter your Registration ID (TS1-XXXXXX) along with your registered 10-digit mobile number.",
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#0C2D48]">
      <StructuredData faqs={FAQS} />
      <SiteNavbar />
      <HorizonGlow />

      <main>
        {/* 1. Animated Globe Hero Section */}
        <section
          id="top"
          className="relative overflow-hidden border-b border-sky-100 bg-[#FFFFFF]"
        >
          <div className="h-1.5 w-full bg-gradient-to-r from-[#38BDF8] via-[#10B981] to-[#38BDF8]" />

          {/* Subtle Live 3D Dotted Route Globe Canvas on the Right */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 hidden w-[56%] opacity-80 lg:block"
          >
            <BengaluruRouteGlobe />
          </div>

          <div className="relative z-10 mx-auto grid max-w-[1380px] gap-8 px-4 py-8 sm:gap-10 sm:px-6 sm:py-12 lg:grid-cols-12 lg:items-center lg:px-7 lg:py-16">
            <div className="min-w-0 space-y-5 sm:space-y-6 lg:col-span-7">
              <div
                className="animate-fade-up flex flex-wrap items-center gap-2.5"
                style={{ animationDelay: "60ms" }}
              >
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#10B981] px-3.5 py-1 text-xs font-bold text-white shadow-xs">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Registration Open
                </span>
              </div>

              <div>
                <p
                  className="animate-fade-up text-xs font-bold uppercase tracking-wider text-[#38BDF8]"
                  style={{ animationDelay: "120ms" }}
                >
                  Presented by {EVENT_DETAILS.brandName}
                </p>

                <GlitchLines
                  as="h1"
                  trigger="mount"
                  baseDelayMs={200}
                  staggerMs={130}
                  className="mt-1.5 text-[clamp(30px,8vw,40px)] leading-[0.95] tracking-tight text-[#0C2D48] sm:text-[clamp(48px,4.8vw,68px)]"
                  lines={[
                    { text: "RUN FOR A" },
                    { text: "HEALTHIER", accentClassName: "text-[#38BDF8]" },
                    { text: "BENGALURU" },
                  ]}
                />

                <p
                  className="animate-fade-up mt-4 max-w-xl text-sm leading-relaxed text-[#475569] sm:text-base"
                  style={{ animationDelay: "520ms" }}
                >
                  Join Bengaluru’s morning fitness run at{" "}
                  <strong className="text-[#0C2D48]">{EVENT_DETAILS.venueFull}</strong>. Choose{" "}
                  <strong className="text-[#0C2D48]">5 KM (₹799)</strong> or{" "}
                  <strong className="text-[#0C2D48]">10 KM (₹999)</strong> — T-Shirt, Race Bib,
                  Medal, Certificate &amp; Refreshments included.
                </p>
              </div>

              <div
                className="animate-fade-up grid gap-3 sm:grid-cols-3"
                style={{ animationDelay: "620ms" }}
              >
                <div className="flex items-center gap-3 rounded-xl border border-sky-200 bg-[#E0F2FE]/65 p-3.5 backdrop-blur-xs">
                  <CalendarDays className="h-5 w-5 shrink-0 text-[#0C2D48]" />
                  <div>
                    <p className="text-[11px] font-semibold uppercase text-[#475569]">Date</p>
                    <p className="text-sm font-bold text-[#0C2D48]">
                      {EVENT_DETAILS.eventShortDate} • 6:00 AM
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 rounded-xl border border-sky-200 bg-[#E0F2FE]/65 p-3.5 backdrop-blur-xs">
                  <MapPin className="h-5 w-5 shrink-0 text-[#10B981]" />
                  <div>
                    <p className="text-[11px] font-semibold uppercase text-[#475569]">
                      Race Venue
                    </p>
                    <p className="text-sm font-bold text-[#0C2D48]">
                      {EVENT_DETAILS.venueName}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 rounded-xl border border-sky-200 bg-[#E0F2FE]/65 p-3.5 backdrop-blur-xs">
                  <Trophy className="h-5 w-5 shrink-0 text-[#FF5722]" />
                  <div>
                    <p className="text-[11px] font-semibold uppercase text-[#475569]">
                      Inclusive Kit
                    </p>
                    <p className="text-sm font-bold text-[#0C2D48]">
                      T-Shirt, Bib, Medal &amp; Cert
                    </p>
                  </div>
                </div>
              </div>

              <div className="animate-fade-up" style={{ animationDelay: "720ms" }}>
                <p className="mb-2 font-mono text-xs font-bold uppercase tracking-wider text-[#475569]">
                  Countdown to Flag-Off
                </p>
                <CountdownTimer />
              </div>

              <div
                className="animate-fade-up flex flex-col gap-3 pt-1 sm:flex-row sm:flex-wrap sm:items-center"
                style={{ animationDelay: "820ms" }}
              >
                <Link
                  href="/register"
                  className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-[#FF5722] px-6 py-3 font-mono text-xs font-bold uppercase tracking-wider text-white shadow-md shadow-orange-500/20 transition hover:bg-[#e64a19] sm:w-auto"
                >
                  Register Now
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/venue"
                  className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full border border-[#38BDF8] bg-[#FFFFFF]/90 px-5 py-3 font-mono text-xs font-bold uppercase tracking-wider text-[#0C2D48] transition hover:bg-[#E0F2FE] sm:w-auto"
                >
                  <MapPin className="h-4 w-4 text-[#10B981]" />
                  Explore Venue
                </Link>
              </div>
            </div>

            {/* Official Event Poster Card */}
            <div
              className="animate-fade-up min-w-0 lg:col-span-5"
              style={{ animationDelay: "380ms" }}
            >
              <div className="overflow-hidden rounded-2xl border-2 border-[#38BDF8]/40 bg-white/95 p-2.5 shadow-xl backdrop-blur-xs sm:rounded-3xl sm:p-3">
                <img
                  src="/images/event-poster.jpg"
                  alt="Run For A Healthier Bengaluru Official Poster"
                  className="w-full rounded-xl object-cover sm:rounded-2xl"
                />
              </div>
            </div>
          </div>

          {/* Mobile Globe Preview */}
          <div className="relative h-64 w-full border-t border-sky-100 lg:hidden">
            <BengaluruRouteGlobe />
          </div>
        </section>

        {/* 2. Official Collaboration Partners */}
        <CollaborationPartners variant="full" />

        {/* 3. Pinned Left Headline + Counting Marathon Stats */}
        <PinnedMarathonStats />

        {/* 4. Alternating Morning Sky Blue (#E0F2FE): Race Categories */}
        <section className="relative z-30 border-b border-sky-200 bg-[#E0F2FE] py-8 sm:py-12 lg:py-14">
          <div className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-7">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#0C2D48]">
                  Choose Your Distance
                </p>
                <h2 className="font-display mt-1 text-[clamp(24px,3.2vw,40px)] uppercase leading-tight text-[#0C2D48]">
                  Official Race Categories
                </h2>
              </div>
              <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[#10B981] px-3 py-1 text-xs font-bold text-white">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                {EVENT_DETAILS.inclusions}
              </span>
            </div>

            <div className="mt-6 grid gap-4 sm:mt-7 sm:gap-6 md:grid-cols-2">
              {(Object.keys(PACKAGES) as PackageType[]).map((key) => {
                const pkg = PACKAGES[key];
                const is10k = key === "10k";
                return (
                  <div
                    key={key}
                    className="flex min-w-0 flex-col justify-between rounded-2xl border border-[#38BDF8]/40 bg-[#FFFFFF] p-5 shadow-sm transition sm:p-6 lg:hover:-translate-y-0.5 lg:hover:shadow-md"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <span
                            className={`inline-flex rounded-full px-3 py-1 font-mono text-xs font-bold text-white ${
                              is10k ? "bg-[#0C2D48]" : "bg-[#10B981]"
                            }`}
                          >
                            {pkg.distanceTag}
                          </span>
                          <h3 className="font-display mt-3 text-2xl uppercase text-[#0C2D48]">
                            {pkg.label}
                          </h3>
                        </div>
                        <div className="text-right">
                          <p className="text-xs font-medium text-[#475569]">Entry Fee</p>
                          <p className="font-display text-3xl text-[#0C2D48]">
                            ₹{pkg.amountInr}
                          </p>
                        </div>
                      </div>

                      <p className="mt-3 text-sm text-[#475569]">{pkg.description}</p>

                      <ul className="mt-5 grid grid-cols-2 gap-2.5 border-t border-slate-100 pt-4 text-xs font-semibold text-[#0C2D48] sm:grid-cols-3">
                        <li className="flex items-center gap-1.5">
                          <Shirt className="h-4 w-4 text-[#10B981]" />
                          T-Shirt
                        </li>
                        <li className="flex items-center gap-1.5">
                          <Ticket className="h-4 w-4 text-[#10B981]" />
                          Race Bib
                        </li>
                        <li className="flex items-center gap-1.5">
                          <Medal className="h-4 w-4 text-[#10B981]" />
                          Finisher Medal
                        </li>
                        <li className="flex items-center gap-1.5">
                          <Award className="h-4 w-4 text-[#10B981]" />
                          Certificate
                        </li>
                        <li className="flex items-center gap-1.5">
                          <Utensils className="h-4 w-4 text-[#10B981]" />
                          Refreshment
                        </li>
                      </ul>
                    </div>

                    <Link
                      href={`/register?category=${key}`}
                      className="mt-6 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-[#FF5722] px-5 py-3 font-mono text-xs font-bold uppercase tracking-wider text-white shadow-sm transition hover:bg-[#e64a19]"
                    >
                      Register Now • ₹{pkg.amountInr}
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 4. Scroll-Linked Race Experience Strip & Pace Readout */}
        <RaceJourneyStrip />

        {/* 5. Crisp White (#FFFFFF): About Us, Office Address & FAQs */}
        <section className="relative z-30 mx-auto max-w-[1380px] space-y-8 px-4 py-8 sm:space-y-12 sm:px-6 sm:py-12 lg:px-7 lg:py-14">
          <div className="grid gap-4 sm:gap-6 lg:grid-cols-2">
            <div className="flex min-w-0 flex-col justify-between rounded-2xl border border-sky-200 bg-[#FFFFFF] p-5 shadow-xs sm:p-7">
              <div>
                <div className="flex items-center gap-3">
                  <img
                    src="/images/thestage1-logo.jpg"
                    alt="THE STAGE 1 Logo"
                    className="h-12 w-12 rounded-full border border-sky-200 object-cover"
                  />
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-[#FF5722]">
                      About THE STAGE 1
                    </p>
                    <h3 className="text-lg font-extrabold text-[#0C2D48]">
                      We Don&apos;t Just Organise Events. We Create Experiences.
                    </h3>
                  </div>
                </div>
                <p className="mt-4 text-sm leading-relaxed text-[#475569]">
                  At THE STAGE 1, we believe every great event begins with an idea and becomes
                  memorable through creativity, planning, and execution — from sports
                  activities and community runs to corporate gatherings and brand activations.
                </p>
                <div className="mt-4 flex items-start gap-2 rounded-xl border border-sky-100 bg-[#E0F2FE]/50 p-3 text-xs text-[#475569]">
                  <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0C2D48]" />
                  <span>
                    <strong className="text-[#0C2D48]">Office:</strong>{" "}
                    {EVENT_DETAILS.officeAddress}
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap gap-3 text-xs">
                  <a
                    href={`mailto:${EVENT_DETAILS.organiser.email}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-[#E0F2FE]/35 px-3 py-1.5 font-semibold text-[#0C2D48] hover:border-[#38BDF8]"
                  >
                    <Mail className="h-3.5 w-3.5 text-[#38BDF8]" />
                    {EVENT_DETAILS.organiser.email}
                  </a>
                  <a
                    href={`tel:+91${EVENT_DETAILS.organiser.mobile}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-[#E0F2FE]/35 px-3 py-1.5 font-semibold text-[#0C2D48] hover:border-[#38BDF8]"
                  >
                    <Phone className="h-3.5 w-3.5 text-[#10B981]" />
                    +91 {EVENT_DETAILS.organiser.mobile}
                  </a>
                </div>
              </div>

              <Link
                href="/about"
                className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-[#0C2D48] hover:text-[#FF5722]"
              >
                Read Our Story, Vision & Mission
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-sky-200 bg-[#FFFFFF] p-7 shadow-xs">
              <div>
                <div className="flex items-center gap-3">
                  <img
                    src="/images/event-emblem.jpg"
                    alt="Run For A Healthier Bengaluru"
                    className="h-12 w-16 rounded-xl border border-sky-200 bg-[#FFFFFF] object-contain p-1"
                  />
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-[#10B981]">
                      Race Venue & Schedule
                    </p>
                    <h3 className="text-lg font-extrabold text-[#0C2D48]">
                      {EVENT_DETAILS.venueFull}
                    </h3>
                  </div>
                </div>
                <p className="mt-4 text-sm leading-relaxed text-[#475569]">
                  View wave start times for the 5 KM &amp; 10 KM runs, interactive ground zones
                  (Bib &amp; T-Shirt desk, Hydration &amp; Medical aid, Finisher Medal,
                  Certificate &amp; Refreshment pavilion), and live map directions to MES Ground.
                </p>
              </div>

              <Link
                href="/venue"
                className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-[#10B981] hover:underline"
              >
                Open Interactive Venue Guide
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="rounded-3xl border border-sky-100 bg-[#FFFFFF] p-6 shadow-xs sm:p-8">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="max-w-xl">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E0F2FE] px-3 py-1 text-xs font-bold text-[#0C2D48]">
                  <Ticket className="h-3.5 w-3.5 text-[#FF5722]" />
                  Already Registered?
                </span>
                <h2 className="font-display mt-2 text-[clamp(24px,3vw,32px)] uppercase text-[#0C2D48]">
                  Check Payment &amp; Download Race Pass
                </h2>
                <p className="mt-1.5 text-sm text-[#475569]">
                  Enter your Registration ID and registered 10-digit mobile number to view your
                  payment confirmation or download your Official Runner Pass (PNG / PDF).
                </p>
              </div>

              <form
                action="/payment/status"
                method="GET"
                toolname="check_registration_status"
                tooldescription="Look up THE STAGE 1 Bengaluru Marathon registration, payment verification status, and Official Race Pass download link using Registration ID and 10-digit mobile number."
                className="grid w-full gap-3 sm:grid-cols-3 lg:max-w-xl"
              >
                <div>
                  <label
                    htmlFor="home-ref"
                    className="block text-[11px] font-bold uppercase tracking-wider text-[#475569]"
                  >
                    Registration ID
                  </label>
                  <input
                    id="home-ref"
                    name="ref"
                    type="text"
                    required
                    placeholder="TS1-AB12CD"
                    toolparamdescription="Participant Registration ID in TS1-XXXXXX format"
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-sky-200 bg-white px-3 py-2 font-mono text-base uppercase text-[#0C2D48] outline-none focus:border-[#38BDF8] sm:text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="home-mobile"
                    className="block text-[11px] font-bold uppercase tracking-wider text-[#475569]"
                  >
                    Mobile Number
                  </label>
                  <input
                    id="home-mobile"
                    name="mobile"
                    type="tel"
                    inputMode="numeric"
                    required
                    placeholder="9876543210"
                    toolparamdescription="Registered 10-digit Indian mobile number"
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-sky-200 bg-white px-3 py-2 text-base text-[#0C2D48] outline-none focus:border-[#38BDF8] sm:text-sm"
                  />
                </div>
                <div className="flex items-end">
                  <button
                    type="submit"
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#0C2D48] px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-white transition hover:bg-[#144266]"
                  >
                    Check Pass
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </form>
            </div>
          </div>

          <div className="rounded-3xl border border-sky-100 bg-[#FFFFFF] p-6 shadow-xs sm:p-8">
            <div className="flex items-center gap-2">
              <HelpCircle className="h-5 w-5 text-[#38BDF8]" />
              <h2 className="font-display text-[clamp(24px,3vw,32px)] uppercase text-[#0C2D48]">
                Marathon Race Details &amp; FAQs
              </h2>
            </div>
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {FAQS.map((item) => (
                <div
                  key={item.q}
                  className="rounded-2xl border border-sky-100 bg-[#E0F2FE]/35 p-4"
                >
                  <h3 className="text-sm font-bold text-[#0C2D48]">{item.q}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#475569]">{item.a}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
