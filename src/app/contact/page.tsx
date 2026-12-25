import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  ExternalLink,
  Mail,
  MapPin,
  Phone,
  UserCheck,
} from "lucide-react";
import { SiteFooter } from "@/components/site-footer";
import { SiteNavbar } from "@/components/site-navbar";
import { EVENT_DETAILS } from "@/lib/constants";

export const metadata: Metadata = {
  title: "Contact Us | THE STAGE 1",
  description:
    "Contact THE STAGE 1 event organiser Akshay Kumar, view office location in Jayanagar, Bengaluru, and get marathon support for Run For A Healthier Bengaluru.",
  alternates: {
    canonical: "/contact",
  },
};

export default function ContactPage() {
  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#0C2D48]">
      <SiteNavbar />

      <main className="mx-auto max-w-[1200px] space-y-6 px-4 py-6 sm:space-y-8 sm:px-6 sm:py-10 lg:py-14">
        <header className="rounded-2xl border border-sky-200 bg-[#FFFFFF] p-5 shadow-sm sm:rounded-3xl sm:p-10">
          <p className="text-xs font-bold uppercase tracking-wider text-[#38BDF8]">
            Contact • {EVENT_DETAILS.brandName}
          </p>
          <h1 className="mt-2 text-[clamp(24px,5vw,38px)] font-extrabold tracking-tight text-[#0C2D48]">
            Event Organiser &amp; Support Contact
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#475569]">
            Reach out directly for marathon registration enquiries, group entries, partnerships, or
            Race Pass assistance for {EVENT_DETAILS.eventTitle}.
          </p>
        </header>

        <section className="grid gap-6 md:grid-cols-2">
          <article className="rounded-2xl border border-sky-200 bg-[#FFFFFF] p-6 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0C2D48] text-white">
                <UserCheck className="h-5 w-5 text-[#38BDF8]" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#38BDF8]">
                  Event Organiser
                </p>
                <h2 className="text-xl font-extrabold text-[#0C2D48]">
                  {EVENT_DETAILS.organiser.name}
                </h2>
              </div>
            </div>

            <div className="mt-5 space-y-3 text-sm">
              <a
                href={`mailto:${EVENT_DETAILS.organiser.email}`}
                className="flex min-h-[48px] items-center gap-3 rounded-xl border border-sky-200 bg-[#E0F2FE]/45 px-4 py-3 transition hover:border-[#38BDF8] hover:bg-[#E0F2FE]"
              >
                <Mail className="h-4 w-4 shrink-0 text-[#38BDF8]" />
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase text-[#475569]">Email</p>
                  <p className="break-all font-bold text-[#0C2D48]">{EVENT_DETAILS.organiser.email}</p>
                </div>
              </a>

              <a
                href={`tel:+91${EVENT_DETAILS.organiser.mobile}`}
                className="flex min-h-[48px] items-center gap-3 rounded-xl border border-sky-200 bg-[#E0F2FE]/45 px-4 py-3 transition hover:border-[#38BDF8] hover:bg-[#E0F2FE]"
              >
                <Phone className="h-4 w-4 shrink-0 text-[#10B981]" />
                <div>
                  <p className="text-[11px] font-bold uppercase text-[#475569]">Mobile Number</p>
                  <p className="font-bold text-[#0C2D48]">+91 {EVENT_DETAILS.organiser.mobile}</p>
                </div>
              </a>
            </div>
          </article>

          <article className="flex flex-col justify-between rounded-2xl border border-sky-200 bg-[#E0F2FE]/45 p-6 shadow-sm">
            <div>
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0C2D48] text-white">
                  <Building2 className="h-5 w-5 text-[#38BDF8]" />
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#0C2D48]">
                    Office Address
                  </p>
                  <h2 className="text-lg font-extrabold text-[#0C2D48]">
                    {EVENT_DETAILS.brandName} Bengaluru
                  </h2>
                </div>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-[#475569]">
                {EVENT_DETAILS.officeAddress}
              </p>
              <p className="mt-3 flex items-center gap-2 text-xs font-semibold text-[#0C2D48]">
                <MapPin className="h-4 w-4 text-[#10B981]" />
                Race Venue: {EVENT_DETAILS.venueFull} ({EVENT_DETAILS.eventDateLabel})
              </p>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                  EVENT_DETAILS.officeAddress
                )}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#38BDF8] bg-white px-4 py-2 text-xs font-bold text-[#0C2D48] hover:bg-[#E0F2FE]"
              >
                Open Office in Google Maps
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <Link
                href="/register"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF5722] px-4 py-2 text-xs font-bold text-white hover:bg-[#e64a19]"
              >
                Register Now
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </article>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
