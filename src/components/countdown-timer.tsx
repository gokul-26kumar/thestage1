"use client";

import { useEffect, useState } from "react";
import { EVENT_DETAILS } from "@/lib/constants";

interface TimeLeft {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

function calculateTimeLeft(targetMs: number): TimeLeft {
  const diff = Math.max(0, targetMs - Date.now());
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);
  return { days, hours, minutes, seconds };
}

export function CountdownTimer() {
  const targetMs = new Date(EVENT_DETAILS.eventIsoDate).getTime();
  const [timeLeft, setTimeLeft] = useState<TimeLeft | null>(null);

  useEffect(() => {
    const update = () => setTimeLeft(calculateTimeLeft(targetMs));
    const initTimer = setTimeout(update, 0);
    const timer = setInterval(update, 1000);
    return () => {
      clearTimeout(initTimer);
      clearInterval(timer);
    };
  }, [targetMs]);

  const items = [
    { label: "Days", value: timeLeft ? String(timeLeft.days).padStart(2, "0") : "--" },
    { label: "Hours", value: timeLeft ? String(timeLeft.hours).padStart(2, "0") : "--" },
    { label: "Mins", value: timeLeft ? String(timeLeft.minutes).padStart(2, "0") : "--" },
    { label: "Secs", value: timeLeft ? String(timeLeft.seconds).padStart(2, "0") : "--" },
  ];

  return (
    <div className="rounded-2xl border border-[#38BDF8]/40 bg-[#E0F2FE]/60 p-3 shadow-xs">
      <div className="grid grid-cols-4 gap-2 sm:gap-3">
        {items.map((item) => (
          <div
            key={item.label}
            className="rounded-xl border border-[#38BDF8]/30 bg-white px-2.5 py-2.5 text-center shadow-xs"
          >
            <p className="font-mono text-lg font-extrabold text-[#0C2D48] sm:text-xl">
              {item.value}
            </p>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[#475569]">
              {item.label}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
