import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, FileCheck2, ShieldAlert } from "lucide-react";
import { SiteFooter } from "@/components/site-footer";
import { SiteNavbar } from "@/components/site-navbar";
import { EVENT_DETAILS, PACKAGES } from "@/lib/constants";

export const metadata: Metadata = {
  title: "Terms of Use & Participant Waiver | THE STAGE 1",
  description:
    "Official Terms of Use, Participant Safety Waiver, and Refund/Cancellation guidelines for THE STAGE 1 — Run For A Healthier Bengaluru.",
  alternates: {
    canonical: "/terms",
  },
};

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#0C2D48]">
      <SiteNavbar />

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-6 sm:space-y-8 sm:px-6 sm:py-10 lg:py-14">
        <header className="rounded-2xl border border-sky-200 bg-[#FFFFFF] p-5 shadow-sm sm:rounded-3xl sm:p-10">
          <p className="text-xs font-bold uppercase tracking-wider text-[#38BDF8]">
            Legal &amp; Participation Guidelines
          </p>
          <h1 className="mt-2 text-[clamp(24px,4.5vw,32px)] font-extrabold tracking-tight text-[#0C2D48]">
            Terms of Use &amp; Participant Safety Waiver
          </h1>
          <p className="mt-2 text-sm text-[#475569]">
            Applies to all registrations for {EVENT_DETAILS.eventTitle} organized by{" "}
            {EVENT_DETAILS.brandName} at {EVENT_DETAILS.venueFull}.
          </p>
        </header>

        <section className="space-y-6 rounded-3xl border border-sky-200 bg-[#FFFFFF] p-6 shadow-sm sm:p-8">
          <div className="space-y-2">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#0C2D48]">
              <FileCheck2 className="h-5 w-5 text-[#38BDF8]" />
              1. Terms of Use &amp; Registration Rules
            </h2>
            <p className="text-sm leading-relaxed text-[#475569]">
              By registering for {EVENT_DETAILS.eventTitle} ({PACKAGES["5k"].label} at ₹
              {PACKAGES["5k"].amountInr} or {PACKAGES["10k"].label} at ₹
              {PACKAGES["10k"].amountInr}), participants agree to follow all event marshals, wave
              start timings, medical instructions, and route guidelines issued by{" "}
              {EVENT_DETAILS.brandName}. Event schedules, routes, and guidelines may be adjusted
              for participant safety.
            </p>
            <p className="text-sm leading-relaxed text-[#475569]">
              Each confirmed registration issues a unique Registration ID (`TS1-XXXXXX`) and
              Official Runner Pass once payment verification succeeds. Registrations and bibs are
              personal to the registered runner.
            </p>
          </div>

          <div id="waiver" className="space-y-2 border-t border-sky-100 pt-6">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#0C2D48]">
              <ShieldAlert className="h-5 w-5 text-[#10B981]" />
              2. Participant Safety &amp; Medical Waiver
            </h2>
            <p className="text-sm leading-relaxed text-[#475569]">
              By participating in the 5 KM or 10 KM run, you confirm that you are medically fit,
              adequately prepared, and at least 10 years old (with guardian consent if a minor) to
              complete your chosen race category. You assume personal responsibility for physical
              exertion during the event and authorize emergency medical personnel on-site to render
              first aid if needed.
            </p>
          </div>

          <div className="space-y-2 border-t border-sky-100 pt-6">
            <h2 className="text-lg font-extrabold text-[#0C2D48]">
              3. Fees, Cancellations &amp; Refunds
            </h2>
            <p className="text-sm leading-relaxed text-[#475569]">
              Registration fees (₹799 for 5 KM and ₹999 for 10 KM, inclusive of T-shirt, race bib,
              finisher medal, participant certificate, and refreshments) are non-refundable once confirmed, except in the event of full event
              cancellation without rescheduling. For duplicate payment or transaction issues, contact{" "}
              <a
                href={`mailto:${EVENT_DETAILS.organiser.email}`}
                className="font-semibold text-[#0C2D48] underline"
              >
                {EVENT_DETAILS.organiser.email}
              </a>{" "}
              or call{" "}
              <a
                href={`tel:+91${EVENT_DETAILS.organiser.mobile}`}
                className="font-semibold text-[#0C2D48] underline"
              >
                {EVENT_DETAILS.organiser.mobile}
              </a>
              .
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-sky-100 pt-6">
            <Link
              href="/privacy"
              className="text-xs font-bold text-[#0C2D48] underline underline-offset-4 hover:text-[#38BDF8]"
            >
              Read Privacy &amp; Data Retention Policy →
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF5722] px-4 py-2 text-xs font-bold text-white hover:bg-[#e64a19]"
            >
              Proceed to Registration
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
