"use client";

import { useState } from "react";
import {
  Award,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  HeartHandshake,
  Lightbulb,
  Layers,
} from "lucide-react";

const DIFFERENTIATORS = [
  {
    id: "creative",
    title: "Creative Thinking",
    description:
      "We approach every event with fresh ideas and thoughtful concepts.",
    detail:
      "From themed community runs to high-energy brand activations, every touchpoint is crafted to feel distinctive and memorable.",
    icon: Lightbulb,
  },
  {
    id: "planning",
    title: "Professional Planning",
    description:
      "We believe successful events begin with organised planning and attention to detail.",
    detail:
      "Structured timelines, vendor coordination, capacity controls, and clear communication keep every milestone predictable.",
    icon: ClipboardCheck,
  },
  {
    id: "execution",
    title: "Seamless Execution",
    description:
      "We coordinate people, resources and operations to bring every plan to life.",
    detail:
      "On-ground stage, registration, safety, and operations teams move in sync so guests experience effortless flow.",
    icon: Layers,
  },
  {
    id: "client",
    title: "Client-Focused Approach",
    description:
      "Every event is different. We shape our approach around your goals and expectations.",
    detail:
      "We listen first, tailor the format around your audience, and align every decision to the outcome you want to achieve.",
    icon: HeartHandshake,
  },
  {
    id: "quality",
    title: "Commitment to Quality",
    description:
      "We focus on delivering experiences that reflect professionalism and excellence.",
    detail:
      "High standards across registration, venue readiness, partner management, and attendee care ensure lasting credibility.",
    icon: Award,
  },
] as const;

export function AboutInteractive() {
  const [selectedId, setSelectedId] = useState<string>(DIFFERENTIATORS[0].id);
  const active =
    DIFFERENTIATORS.find((item) => item.id === selectedId) ?? DIFFERENTIATORS[0];
  const ActiveIcon = active.icon;

  return (
    <section className="rounded-3xl border border-sky-200 bg-[#FFFFFF] p-6 shadow-sm sm:p-8">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#38BDF8]">
            What Makes Us Different?
          </p>
          <h2 className="mt-1 text-2xl font-extrabold text-[#0C2D48]">
            Five Pillars of THE STAGE 1
          </h2>
        </div>
        <p className="text-xs text-[#475569]">Click any pillar to explore how we deliver</p>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <div className="grid gap-2.5 lg:col-span-6">
          {DIFFERENTIATORS.map((item) => {
            const Icon = item.icon;
            const isSelected = item.id === active.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedId(item.id)}
                className={`flex items-start gap-3.5 rounded-2xl border p-4 text-left transition ${
                  isSelected
                    ? "border-[#38BDF8] bg-[#E0F2FE] ring-2 ring-[#38BDF8]/30"
                    : "border-slate-200 bg-white hover:border-[#38BDF8]/60"
                }`}
              >
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                    isSelected
                      ? "bg-[#0C2D48] text-white"
                      : "bg-[#E0F2FE] text-[#0C2D48]"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-bold text-[#0C2D48]">{item.title}</p>
                  <p className="mt-0.5 text-xs text-[#475569]">{item.description}</p>
                </div>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-sky-200 bg-[#E0F2FE]/55 p-6 lg:col-span-6">
          <div>
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#0C2D48] text-white shadow-sm">
              <ActiveIcon className="h-5 w-5 text-[#38BDF8]" />
            </div>
            <p className="mt-4 text-xs font-bold uppercase tracking-wider text-[#0C2D48]">
              Selected Principle
            </p>
            <h3 className="mt-1 text-xl font-extrabold text-[#0C2D48]">{active.title}</h3>
            <p className="mt-3 text-sm leading-relaxed text-[#0C2D48]">
              {active.description}
            </p>
            <p className="mt-3 text-sm leading-relaxed text-[#475569]">{active.detail}</p>
          </div>

          <div className="mt-6 flex items-center gap-2 rounded-xl border border-[#10B981]/30 bg-white px-4 py-3 text-xs font-semibold text-[#0C2D48]">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#10B981]" />
            <span>
              Applied across corporate gatherings, educational events, sports activities,
              shows, and brand activations.
            </span>
          </div>
        </div>
      </div>

      {/* Our Belief Banner */}
      <div className="mt-8 rounded-2xl bg-[#0C2D48] p-6 text-white sm:p-8">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#38BDF8]">
          <Compass className="h-4 w-4" />
          Our Belief
        </div>
        <p className="mt-2 text-base font-medium leading-relaxed text-sky-100">
          Every event deserves the right planning, the right people and the right execution. At{" "}
          <strong className="text-white">THE STAGE 1</strong>, we turn possibilities into
          experiences and ideas into memorable moments.
        </p>
        <p className="mt-4 text-lg font-extrabold tracking-wide text-white sm:text-xl">
          YOUR VISION. OUR STAGE. ONE UNFORGETTABLE EXPERIENCE.
        </p>
        <p className="mt-1 text-xs font-semibold text-[#38BDF8]">
          Let&apos;s create something extraordinary together. • THE STAGE 1 – Where Every Event
          Begins With Possibility.
        </p>
      </div>
    </section>
  );
}
