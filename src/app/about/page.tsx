import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  ExternalLink,
  Eye,
  Mail,
  MapPin,
  Phone,
  Rocket,
  Sparkles,
  Target,
  UserCheck,
} from "lucide-react";
import { AboutInteractive } from "@/components/about-interactive";
import { GlitchLines } from "@/components/animations/glitch-reveal";
import { SiteFooter } from "@/components/site-footer";
import { SiteNavbar } from "@/components/site-navbar";
import { EVENT_DETAILS } from "@/lib/constants";

export const metadata: Metadata = {
  title: "About Us | THE STAGE 1",
  description:
    "About THE STAGE 1 event management company in Bengaluru — our vision, mission, core pillars, and organizer contact details.",
  alternates: {
    canonical: "/about",
  },
};

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#0C2D48]">
      <SiteNavbar />

      <main className="space-y-8 py-6 sm:space-y-10 sm:py-10 lg:py-14">
        {/* Hero Card (Crisp White) */}
        <section className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-7">
          <div className="grid gap-6 rounded-2xl border border-sky-200 bg-[#FFFFFF] p-5 shadow-sm sm:gap-8 sm:rounded-3xl sm:p-10 lg:grid-cols-12 lg:items-center">
            <div className="min-w-0 space-y-4 lg:col-span-8">
              <span className="animate-fade-up inline-flex items-center gap-1.5 rounded-full bg-[#E0F2FE] px-3 py-1 text-xs font-bold text-[#0C2D48]">
                <Sparkles className="h-3.5 w-3.5 text-[#38BDF8]" />
                About Us • THE STAGE 1
              </span>
              <GlitchLines
                as="h1"
                trigger="mount"
                baseDelayMs={140}
                staggerMs={120}
                className="text-[clamp(26px,6.5vw,34px)] leading-[1.02] text-[#0C2D48] sm:text-5xl"
                lines={[
                  { text: "WE DON'T JUST ORGANISE EVENTS." },
                  { text: "WE CREATE EXPERIENCES.", accentClassName: "text-[#38BDF8]" },
                ]}
              />
              <p
                className="animate-fade-up text-sm leading-relaxed text-[#475569] sm:text-base"
                style={{ animationDelay: "360ms" }}
              >
                At <strong className="text-[#0C2D48]">THE STAGE 1</strong>, we believe every
                great event begins with an idea and becomes memorable through creativity,
                planning and execution.
              </p>
              <p
                className="animate-fade-up text-sm leading-relaxed text-[#475569] sm:text-base"
                style={{ animationDelay: "460ms" }}
              >
                We are an event management company dedicated to creating impactful, engaging and
                well-organised experiences. From corporate gatherings and educational events to
                sports activities, competitions, entertainment shows and brand activations, we
                bring ideas to life with passion and precision.
              </p>
              <p
                className="animate-fade-up text-sm font-semibold text-[#0C2D48]"
                style={{ animationDelay: "560ms" }}
              >
                Our focus is simple: understand your vision, plan every detail and deliver an
                experience that leaves a lasting impression.
              </p>
            </div>

            <div
              className="animate-fade-up flex flex-col items-center justify-center rounded-2xl border border-sky-200 bg-[#E0F2FE]/60 p-6 text-center lg:col-span-4"
              style={{ animationDelay: "260ms" }}
            >
              <img
                src="/images/thestage1-logo.jpg"
                alt="THE STAGE 1 Official Logo"
                className="h-40 w-40 rounded-full border-4 border-white object-cover shadow-md"
              />
              <p className="mt-4 text-sm font-extrabold text-[#0C2D48]">THE STAGE 1</p>
              <p className="mt-1 text-xs text-[#475569]">
                Where Every Event Begins With Possibility.
              </p>
            </div>
          </div>
        </section>

        {/* Alternating Sky Blue Section (#E0F2FE): Why We Started + Vision + Mission */}
        <section className="border-y border-sky-200 bg-[#E0F2FE] py-8 sm:py-12">
          <div className="mx-auto grid max-w-[1380px] gap-4 px-4 sm:gap-6 sm:px-6 lg:grid-cols-3 lg:px-7">
            <article className="rounded-2xl border border-sky-200 bg-[#FFFFFF] p-6 shadow-sm transition hover:-translate-y-0.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E0F2FE] text-[#0C2D48]">
                <Rocket className="h-5 w-5 text-[#38BDF8]" />
              </div>
              <h2 className="mt-4 text-lg font-extrabold text-[#0C2D48]">Why We Started</h2>
              <p className="mt-2 text-sm leading-relaxed text-[#475569]">
                THE STAGE 1 was started with a vision to bring creativity, professionalism and
                meaningful experiences into the world of event management.
              </p>
              <p className="mt-2 text-sm leading-relaxed text-[#475569]">
                We recognised that every event has a purpose — to connect people, celebrate
                achievements, create opportunities or bring communities together.
              </p>
              <p className="mt-2 text-sm leading-relaxed text-[#475569]">
                Our aim is to turn those purposes into well-executed experiences where every
                detail matters and every moment counts.
              </p>
            </article>

            <article className="rounded-2xl border border-sky-200 bg-[#FFFFFF] p-6 shadow-sm transition hover:-translate-y-0.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E0F2FE] text-[#0C2D48]">
                <Eye className="h-5 w-5 text-[#38BDF8]" />
              </div>
              <h2 className="mt-4 text-lg font-extrabold text-[#0C2D48]">Our Vision</h2>
              <p className="mt-2 text-sm leading-relaxed text-[#475569]">
                To become a trusted and recognised event management brand, known for creativity,
                innovation and delivering exceptional experiences.
              </p>
            </article>

            <article className="rounded-2xl border border-sky-200 bg-[#FFFFFF] p-6 shadow-sm transition hover:-translate-y-0.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-[#10B981]">
                <Target className="h-5 w-5" />
              </div>
              <h2 className="mt-4 text-lg font-extrabold text-[#0C2D48]">Our Mission</h2>
              <p className="mt-2 text-sm leading-relaxed text-[#475569]">
                To transform ideas into successful events through strategic planning, creative
                concepts, professional coordination and seamless execution.
              </p>
              <p className="mt-2 text-sm leading-relaxed text-[#475569]">
                We are committed to understanding every client&apos;s requirements and delivering
                experiences that create value and lasting memories.
              </p>
            </article>
          </div>
        </section>

        {/* Interactive Differentiators & Belief (Crisp White) */}
        <div className="mx-auto max-w-6xl space-y-8 px-4 sm:px-6">
          <AboutInteractive />

          {/* Event Organiser Contact Card */}
          <section className="rounded-2xl border border-sky-200 bg-[#FFFFFF] p-6 shadow-sm sm:p-8">
            <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#0C2D48] text-white shadow-xs">
                  <UserCheck className="h-6 w-6 text-[#38BDF8]" />
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#38BDF8]">
                    Event Organiser
                  </p>
                  <h2 className="mt-1 text-xl font-extrabold text-[#0C2D48]">
                    {EVENT_DETAILS.organiser.name}
                  </h2>
                  <p className="mt-1 text-xs text-[#475569]">
                    Direct point of contact for event enquiries, partnerships, and participant support.
                  </p>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <a
                  href={`mailto:${EVENT_DETAILS.organiser.email}`}
                  className="flex items-center gap-3 rounded-xl border border-sky-200 bg-[#E0F2FE]/45 px-4 py-3 transition hover:border-[#38BDF8] hover:bg-[#E0F2FE]"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-[#0C2D48] shadow-2xs">
                    <Mail className="h-4 w-4 text-[#38BDF8]" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#475569]">
                      Email
                    </p>
                    <p className="truncate text-sm font-bold text-[#0C2D48]">
                      {EVENT_DETAILS.organiser.email}
                    </p>
                  </div>
                </a>

                <a
                  href={`tel:+91${EVENT_DETAILS.organiser.mobile}`}
                  className="flex items-center gap-3 rounded-xl border border-sky-200 bg-[#E0F2FE]/45 px-4 py-3 transition hover:border-[#38BDF8] hover:bg-[#E0F2FE]"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-[#0C2D48] shadow-2xs">
                    <Phone className="h-4 w-4 text-[#10B981]" />
                  </span>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#475569]">
                      Mobile Number
                    </p>
                    <p className="text-sm font-bold text-[#0C2D48]">
                      {EVENT_DETAILS.organiser.mobile}
                    </p>
                  </div>
                </a>
              </div>
            </div>
          </section>

          {/* Office / Contact Address Card */}
          <section className="flex flex-col justify-between gap-4 rounded-2xl border border-sky-200 bg-[#E0F2FE]/60 p-6 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0C2D48] text-white">
                <Building2 className="h-5 w-5 text-[#38BDF8]" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#0C2D48]">
                  THE STAGE 1 Office & Contact Location
                </p>
                <p className="mt-1 text-sm font-semibold text-[#0C2D48]">
                  {EVENT_DETAILS.officeAddress}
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
              View Office on Maps
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </section>

          {/* CTA Strip */}
          <section className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-sky-200 bg-[#FFFFFF] p-6 shadow-xs sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-extrabold text-[#0C2D48]">
                Experience THE STAGE 1 at Run For A Healthier Bengaluru
              </p>
              <p className="text-xs text-[#475569]">
                Jan 10th • MES Ground, Bengaluru • 5 KM (₹799) & 10 KM (₹999)
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/venue"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#38BDF8] bg-white px-4 py-2.5 text-xs font-bold text-[#0C2D48] hover:bg-[#E0F2FE]"
              >
                <MapPin className="h-3.5 w-3.5 text-[#10B981]" />
                Explore Venue
              </Link>
              <Link
                href="/register"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF5722] px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#e64a19]"
              >
                Register Now
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </section>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
