"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { GlitchLines, playGlitchReveal } from "./glitch-reveal";

interface StatDef {
  id: string;
  target?: number;
  decimals?: number;
  format: (val: number) => string;
  initialText: string;
  finalText: string;
  caption: string;
}

const MARATHON_STATS: StatDef[] = [
  {
    id: "cap",
    target: 2000,
    decimals: 0,
    format: (v) =>
      Math.round(v)
        .toString()
        .replace(/\B(?=(\d{3})+(?!\d))/g, "\u2009"),
    initialText: "0",
    finalText: "2\u2009000",
    caption: "Maximum runners across 5 KM & 10 KM waves",
  },
  {
    id: "tenk",
    target: 10,
    decimals: 1,
    format: (v) => `${v.toFixed(1)} KM`,
    initialText: "0.0 KM",
    finalText: "10.0 KM",
    caption: "10 KM fitness route • ₹999 all-inclusive",
  },
  {
    id: "fivek",
    target: 5,
    decimals: 1,
    format: (v) => `${v.toFixed(1)} KM`,
    initialText: "0.0 KM",
    finalText: "5.0 KM",
    caption: "Community fun run • ₹799 all-inclusive",
  },
  {
    id: "kit",
    target: 100,
    decimals: 0,
    format: (v) => `${Math.round(v)}%`,
    initialText: "0%",
    finalText: "100%",
    caption: "T-Shirt, Race Bib, Medal, Certificate & Refreshments",
  },
  {
    id: "date",
    format: () => "JAN 10",
    initialText: "JAN 10",
    finalText: "JAN 10",
    caption: "Flag-off morning at MES Ground, Bengaluru",
  },
];

function StatRow({ stat, index }: { stat: StatDef; index: number }) {
  const rowRef = useRef<HTMLLIElement | null>(null);
  const numRef = useRef<HTMLParagraphElement | null>(null);
  const lineRef = useRef<HTMLDivElement | null>(null);
  const [display, setDisplay] = useState<string>(stat.initialText);
  const startedRef = useRef(false);

  useEffect(() => {
    const row = rowRef.current;
    const numEl = numRef.current;
    const lineEl = lineRef.current;
    if (!row || !numEl) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const trigger = () => {
      if (startedRef.current) return;
      startedRef.current = true;

      if (reducedMotion) {
        setDisplay(stat.finalText);
        if (lineEl) lineEl.style.transform = "scaleX(1)";
        return;
      }

      playGlitchReveal(numEl, 60, 850);

      if (lineEl && typeof lineEl.animate === "function") {
        lineEl.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], {
          duration: 900,
          delay: 60,
          easing: "cubic-bezier(0.7, 0, 0.2, 1)",
          fill: "forwards",
        });
      }

      if (stat.target === undefined) {
        setDisplay(stat.finalText);
        return;
      }

      const start = performance.now();
      const duration = 1600;
      const target = stat.target;

      const tick = (now: number) => {
        const k = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - k, 3);
        setDisplay(stat.format(target * eased));
        if (k < 1) {
          window.requestAnimationFrame(tick);
        } else {
          setDisplay(stat.finalText);
        }
      };
      window.requestAnimationFrame(tick);
    };

    if (typeof IntersectionObserver === "undefined") {
      trigger();
      return;
    }

    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          trigger();
          obs.disconnect();
        }
      },
      { threshold: 0.1, rootMargin: "0px 0px -15% 0px" }
    );
    obs.observe(row);
    return () => obs.disconnect();
  }, [stat]);

  return (
    <li ref={rowRef} className="py-6">
      {index > 0 && (
        <div
          ref={lineRef}
          className="mb-6 h-px w-full origin-left bg-[#38BDF8]/45"
          style={{ transform: "scaleX(0)" }}
        />
      )}
      <p
        ref={numRef}
        className="font-display text-5xl leading-none tracking-tight text-[#0C2D48] tabular-nums sm:text-6xl"
      >
        {display}
      </p>
      <p className="mt-2 text-sm text-[#475569]">{stat.caption}</p>
    </li>
  );
}

export function PinnedMarathonStats() {
  const photoBoxRef = useRef<HTMLDivElement | null>(null);
  const photoImgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    const box = photoBoxRef.current;
    const img = photoImgRef.current;
    if (!box || !img) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion || typeof IntersectionObserver === "undefined") return;

    let played = false;
    const obs = new IntersectionObserver(
      (entries) => {
        if (played || !entries.some((e) => e.isIntersecting)) return;
        played = true;

        if (typeof box.animate === "function") {
          box.animate(
            [{ clipPath: "inset(100% 0 0 0)" }, { clipPath: "inset(0 0 0 0)" }],
            {
              duration: 1100,
              easing: "cubic-bezier(0.7, 0, 0.2, 1)",
              fill: "forwards",
            }
          );
        }
        if (typeof img.animate === "function") {
          img.animate([{ transform: "scale(1.12)" }, { transform: "scale(1)" }], {
            duration: 1600,
            easing: "cubic-bezier(0.2, 0.7, 0.2, 1)",
            fill: "forwards",
          });
        }
        obs.disconnect();
      },
      { threshold: 0.1, rootMargin: "0px 0px -15% 0px" }
    );

    obs.observe(box);
    return () => obs.disconnect();
  }, []);

  return (
    <section
      id="about-stats"
      className="relative z-30 border-y border-sky-100 bg-white py-8 sm:py-12 lg:py-20"
    >
      <div className="mx-auto grid max-w-[1380px] gap-8 px-4 sm:gap-10 sm:px-6 lg:grid-cols-12 lg:px-7">
        {/* Pinned Left Column */}
        <div className="lg:col-span-5">
          <div className="space-y-6 lg:sticky lg:top-24">
            <div
              ref={photoBoxRef}
              className="overflow-hidden rounded-2xl border border-sky-200 bg-[#E0F2FE] shadow-sm"
            >
              <img
                ref={photoImgRef}
                src="/images/event-emblem.jpg"
                alt="Run For A Healthier Bengaluru Emblem"
                className="h-52 w-full bg-white object-contain p-4"
              />
            </div>

            <GlitchLines
              as="h2"
              trigger="view"
              baseDelayMs={80}
              staggerMs={130}
              className="text-[clamp(26px,5vw,38px)] leading-[0.95] text-[#0C2D48] sm:text-5xl lg:text-[3.35rem]"
              lines={[
                { text: "WE RUN" },
                { text: "BENGALURU." },
                { text: "WE OWN", accentClassName: "text-[#38BDF8]" },
                { text: "THE FINISH.", accentClassName: "text-[#10B981]" },
              ]}
            />
          </div>
        </div>

        {/* Scrolling Right Column */}
        <div className="lg:col-span-7 lg:pl-8">
          <div className="max-w-xl space-y-4">
            <p className="text-base leading-relaxed text-[#475569] sm:text-lg">
              With every detail organised under{" "}
              <strong className="text-[#0C2D48]">THE STAGE 1</strong>, your race morning moves
              with energy, precision, and community spirit.
            </p>
            <p className="text-sm leading-relaxed text-[#475569] sm:text-base">
              From bib verification and warm-up sessions to finisher medals, certificates,
              hydration zones, and refreshments at{" "}
              <strong className="text-[#0C2D48]">MES Ground, Bengaluru</strong>, every checkpoint
              is built for an unforgettable run.
            </p>
            <div className="flex flex-wrap gap-6 pt-2 text-sm font-bold text-[#0C2D48]">
              <Link
                href="/venue"
                className="inline-flex items-center gap-1 underline decoration-[#38BDF8] underline-offset-4 hover:text-[#FF5722]"
              >
                Explore Venue & Schedule
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/about"
                className="inline-flex items-center gap-1 underline decoration-[#10B981] underline-offset-4 hover:text-[#FF5722]"
              >
                About THE STAGE 1
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <ul className="mt-10">
            {MARATHON_STATS.map((stat, idx) => (
              <StatRow key={stat.id} stat={stat} index={idx} />
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
