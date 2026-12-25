"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Droplets,
  Flag,
  HeartPulse,
  Shirt,
  Ticket,
  Utensils,
} from "lucide-react";

const RACE_STAGES = [
  {
    code: "01",
    title: "BIB & KIT\nDESK",
    body: "Collect your official race bib and dry-fit T-shirt (S, M, L, XL) at MES Ground from 5:15 AM.",
    icon: Ticket,
    accent: "#38BDF8",
  },
  {
    code: "02",
    title: "ZUMBA &\nWARM-UP",
    body: "Join runners at the main stage at 5:40 AM for guided stretching, music, and wave briefing.",
    icon: Shirt,
    accent: "#10B981",
  },
  {
    code: "03",
    title: "5K & 10K\nFLAG-OFF",
    body: "10 KM Fitness Run flags off at 6:00 AM, followed by the 5 KM Community Run at 6:20 AM.",
    icon: Flag,
    accent: "#FF5722",
  },
  {
    code: "04",
    title: "HYDRATION\n& AID",
    body: "Chilled water stations, electrolytes, and medical first-aid marshals stationed along the loop.",
    icon: Droplets,
    accent: "#38BDF8",
  },
  {
    code: "05",
    title: "MEDAL, CERT &\nREFRESHMENT",
    body: "Collect your official finisher medal and certificate across the finish arch with healthy refreshments and photo zone.",
    icon: Utensils,
    accent: "#10B981",
  },
] as const;

export function RaceJourneyStrip() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const watermarkRef = useRef<HTMLParagraphElement | null>(null);
  const [speedKmh, setSpeedKmh] = useState(0);
  const [activeCard, setActiveCard] = useState(0);

  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isDesktop = window.matchMedia("(min-width: 768px)").matches;
    if (reducedMotion || !isDesktop) return;

    let lastY = window.scrollY;
    let lastTime = performance.now();
    let smoothedSpeed = 0;
    let rafId = 0;

    const tick = (now: number) => {
      const dt = Math.max(16, now - lastTime);
      const dy = Math.abs(window.scrollY - lastY);
      const pxPerSec = (dy / dt) * 1000;
      const instant = Math.min(99, pxPerSec / 32);
      smoothedSpeed += (instant - smoothedSpeed) * 0.14;
      setSpeedKmh(Math.round(smoothedSpeed));

      lastY = window.scrollY;
      lastTime = now;

      // Subtle scroll-linked horizontal drift on giant watermark letters
      const section = sectionRef.current;
      const watermark = watermarkRef.current;
      if (section && watermark) {
        const rect = section.getBoundingClientRect();
        const vh = window.innerHeight || 900;
        const progress = Math.min(1, Math.max(0, (vh - rect.top) / (vh + rect.height)));
        const shift = (0.5 - progress) * 18;
        watermark.style.transform = `translateX(${shift.toFixed(2)}%)`;
      }

      if (smoothedSpeed > 0.3 || dy > 0) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    };

    const onScroll = () => {
      if (!rafId) {
        lastTime = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return (
    <section
      ref={sectionRef}
      id="race-experience"
      className="relative z-30 overflow-hidden bg-[#0C2D48] py-10 text-white sm:py-16"
    >
      {/* Subtle Giant Watermark Letters */}
      <div className="pointer-events-none select-none overflow-hidden py-2">
        <p
          ref={watermarkRef}
          aria-hidden="true"
          className="font-display whitespace-nowrap text-center text-[15vw] leading-[0.82] tracking-tight text-white/5 sm:text-[9.5rem]"
        >
          RUN BENGALURU
        </p>
      </div>

      <div className="relative mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-7">
        <div className="flex flex-col gap-5 border-b border-white/15 pb-6 sm:gap-6 sm:pb-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#38BDF8]/40 bg-[#38BDF8]/15 px-3 py-1 font-mono text-xs font-bold text-[#38BDF8]">
                PACE READOUT: {String(speedKmh).padStart(2, "0")} KM/H
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#10B981]/20 px-3 py-1 text-xs font-bold text-[#10B981]">
                <HeartPulse className="h-3.5 w-3.5" />
                5 Stages • MES Ground
              </span>
            </div>

            <h2 className="font-display mt-4 text-[clamp(26px,4.5vw,44px)] uppercase leading-[0.95] text-white sm:text-5xl">
              EVERYTHING YOUR{" "}
              <span className="text-[#38BDF8]">RACE DAY NEEDS.</span>
            </h2>
          </div>

          <p className="max-w-md text-sm leading-relaxed text-sky-100/80">
            From your morning bib check-in at MES Ground to hydration points, finisher medals,
            certificates, and refreshments — THE STAGE 1 runs every stage as one seamless
            experience.
          </p>
        </div>

        {/* 5-Stage Experience Cards */}
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {RACE_STAGES.map((stage, idx) => {
            const Icon = stage.icon;
            const isActive = activeCard === idx;
            return (
              <button
                key={stage.code}
                type="button"
                onMouseEnter={() => setActiveCard(idx)}
                onClick={() => setActiveCard(idx)}
                className={`group flex flex-col justify-between rounded-2xl border p-5 text-left transition ${
                  isActive
                    ? "border-[#38BDF8] bg-white/10 shadow-lg shadow-sky-950/40"
                    : "border-white/12 bg-white/[0.04] hover:border-[#38BDF8]/60 hover:bg-white/[0.07]"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span
                      className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10"
                      style={{ color: stage.accent }}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="font-mono text-xs font-bold text-sky-200/70">
                      {stage.code}
                    </span>
                  </div>

                  <h3 className="font-display mt-5 whitespace-pre-line text-2xl leading-[1.02] text-white">
                    {stage.title}
                  </h3>
                  <p className="mt-3 text-xs leading-relaxed text-sky-100/75">
                    {stage.body}
                  </p>
                </div>

                <div
                  className={`mt-5 h-0.5 w-full origin-left rounded-full transition-transform duration-300 ${
                    isActive ? "scale-x-100 bg-[#38BDF8]" : "scale-x-25 bg-white/20"
                  }`}
                />
              </button>
            );
          })}
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
          <Link
            href="/venue"
            className="inline-flex items-center gap-2 rounded-full border border-white/40 px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white transition hover:border-[#38BDF8] hover:text-[#38BDF8]"
          >
            Full Venue & Map Guide
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <Link
            href="/register"
            className="inline-flex items-center gap-2 rounded-full bg-[#FF5722] px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-white shadow-md transition hover:bg-[#e64a19]"
          >
            Register Now
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </section>
  );
}
