"use client";

import { useEffect, useRef } from "react";

const GLITCH_KEYFRAMES: Keyframe[] = [
  {
    offset: 0,
    opacity: 0,
    clipPath: "inset(0 100% 0 0)",
    transform: "translateX(-0.05em)",
    textShadow:
      "-0.12em 0 0 rgba(56, 189, 248, 0.85), 0.07em 0 0 rgba(12, 45, 72, 0.28)",
  },
  {
    offset: 0.3,
    opacity: 1,
    clipPath: "inset(0 38% 0 0)",
    transform: "translateX(0.035em)",
    textShadow:
      "0.09em 0 0 rgba(56, 189, 248, 0.72), -0.05em 0 0 rgba(12, 45, 72, 0.3)",
  },
  {
    offset: 0.55,
    opacity: 0.85,
    clipPath: "inset(0 0 0 0)",
    transform: "translateX(-0.018em)",
    textShadow:
      "-0.045em 0 0 rgba(255, 87, 34, 0.5), 0.025em 0 0 rgba(12, 45, 72, 0.2)",
  },
  {
    offset: 0.78,
    opacity: 1,
    clipPath: "inset(0 0 0 0)",
    transform: "translateX(0.008em)",
    textShadow: "0.015em 0 0 rgba(56, 189, 248, 0.35)",
  },
  {
    offset: 1,
    opacity: 1,
    clipPath: "inset(0 0 0 0)",
    transform: "none",
    textShadow: "none",
  },
];

export function playGlitchReveal(
  el: HTMLElement,
  delayMs = 0,
  durationMs = 900
): void {
  if (typeof window === "undefined") return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    el.style.opacity = "1";
    return;
  }
  if (typeof el.animate !== "function") {
    el.style.opacity = "1";
    return;
  }

  const anim = el.animate(GLITCH_KEYFRAMES, {
    duration: durationMs,
    delay: delayMs,
    easing: "steps(14, end)",
    fill: "backwards",
  });
  anim.onfinish = () => {
    el.style.opacity = "1";
  };
}

export function GlitchLines({
  lines,
  as = "h1",
  className = "",
  lineClassName = "",
  baseDelayMs = 180,
  staggerMs = 130,
  trigger = "mount",
}: {
  lines: Array<{ text: string; accentClassName?: string }>;
  as?: "h1" | "h2" | "h3" | "div";
  className?: string;
  lineClassName?: string;
  baseDelayMs?: number;
  staggerMs?: number;
  trigger?: "mount" | "view";
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const playedRef = useRef(false);

  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;

    const run = () => {
      if (playedRef.current) return;
      playedRef.current = true;
      const spans = root.querySelectorAll<HTMLElement>("[data-glitch-line]");
      spans.forEach((span, idx) => {
        playGlitchReveal(span, baseDelayMs + idx * staggerMs, 900);
      });
    };

    if (trigger === "mount") {
      run();
      return;
    }

    if (typeof IntersectionObserver === "undefined") {
      run();
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          run();
          observer.disconnect();
        }
      },
      { threshold: 0.1, rootMargin: "0px 0px -12% 0px" }
    );

    observer.observe(root);
    return () => observer.disconnect();
  }, [baseDelayMs, staggerMs, trigger]);

  const Tag = as;

  return (
    <div ref={containerRef}>
      <Tag className={`font-display uppercase ${className}`}>
        {lines.map((line) => (
          <span
            key={line.text}
            data-glitch-line
            className={`block ${lineClassName} ${line.accentClassName ?? ""}`}
          >
            {line.text}
          </span>
        ))}
      </Tag>
    </div>
  );
}
