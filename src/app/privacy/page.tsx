import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Lock, ShieldCheck } from "lucide-react";
import { SiteFooter } from "@/components/site-footer";
import { SiteNavbar } from "@/components/site-navbar";
import { DATA_RETENTION_LABEL, EVENT_DETAILS } from "@/lib/constants";

export const metadata: Metadata = {
  title: "Privacy & Data Retention Policy | THE STAGE 1",
  description:
    "Learn how THE STAGE 1 protects runner registration data, restricts access, and automatically deletes participant records after February 20, 2027.",
  alternates: {
    canonical: "/privacy",
  },
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#0C2D48]">
      <SiteNavbar />

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-6 sm:space-y-8 sm:px-6 sm:py-10 lg:py-14">
        <header className="rounded-2xl border border-sky-200 bg-[#FFFFFF] p-5 shadow-sm sm:rounded-3xl sm:p-10">
          <p className="text-xs font-bold uppercase tracking-wider text-[#38BDF8]">
            Privacy &amp; Security Policy
          </p>
          <h1 className="mt-2 text-[clamp(24px,4.5vw,32px)] font-extrabold tracking-tight text-[#0C2D48]">
            Privacy &amp; Data Retention Policy
          </h1>
          <p className="mt-2 text-sm text-[#475569]">
            How {EVENT_DETAILS.brandName} collects, protects, and deletes participant data for{" "}
            {EVENT_DETAILS.eventTitle}.
          </p>
        </header>

        <section className="space-y-6 rounded-3xl border border-sky-200 bg-[#FFFFFF] p-6 shadow-sm sm:p-8">
          <div className="space-y-2">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#0C2D48]">
              <Lock className="h-5 w-5 text-[#38BDF8]" />
              1. Information We Collect
            </h2>
            <p className="text-sm leading-relaxed text-[#475569]">
              We collect only the registration details necessary for marathon operations: full name,
              age, gender, mobile and WhatsApp number, email address, city, emergency contact
              number, T-shirt size, and race category (`5 KM` or `10 KM`). Payment transactions are
              processed over HTTPS via authorized payment gateway partners (Cashfree).
            </p>
          </div>

          <div className="space-y-2 border-t border-sky-100 pt-6">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#0C2D48]">
              <ShieldCheck className="h-5 w-5 text-[#10B981]" />
              2. Access Restriction &amp; Data Retention ({DATA_RETENTION_LABEL})
            </h2>
            <p className="text-sm leading-relaxed text-[#475569]">
              Access to participant records (including mobile and emergency contact numbers) is
              strictly restricted to authorized event administrators via authenticated role-protected
              controls. Public Race Pass lookups require both a valid Registration ID and matching
              registered mobile number or signed link token.
            </p>
            <p className="text-sm leading-relaxed text-[#475569]">
              All participant personal registration records are retained only until{" "}
              <strong className="text-[#0C2D48]">{DATA_RETENTION_LABEL}</strong>, after which they
              are automatically deleted from the database.
            </p>
          </div>

          <div className="space-y-2 border-t border-sky-100 pt-6">
            <h2 className="text-lg font-extrabold text-[#0C2D48]">3. Privacy Enquiries</h2>
            <p className="text-sm leading-relaxed text-[#475569]">
              For data correction or deletion requests prior to {DATA_RETENTION_LABEL}, contact{" "}
              <strong className="text-[#0C2D48]">{EVENT_DETAILS.organiser.name}</strong> at{" "}
              <a
                href={`mailto:${EVENT_DETAILS.organiser.email}`}
                className="font-semibold text-[#0C2D48] underline"
              >
                {EVENT_DETAILS.organiser.email}
              </a>{" "}
              or{" "}
              <a
                href={`tel:+91${EVENT_DETAILS.organiser.mobile}`}
                className="font-semibold text-[#0C2D48] underline"
              >
                +91 {EVENT_DETAILS.organiser.mobile}
              </a>
              .
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-sky-100 pt-6">
            <Link
              href="/terms"
              className="text-xs font-bold text-[#0C2D48] underline underline-offset-4 hover:text-[#38BDF8]"
            >
              Read Terms of Use &amp; Safety Waiver →
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF5722] px-4 py-2 text-xs font-bold text-white hover:bg-[#e64a19]"
            >
              Register Now
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
