"use client";

import { useEffect, useRef } from "react";

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v));
}

function easeInOutQuad(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

/**
 * Scroll-driven curved sky-blue "planet edge" glow bridging the Hero and Marathon Stats.
 */
export function HorizonGlow() {
  const glowRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = glowRef.current;
    if (!el) return;

    let rafId = 0;

    const update = () => {
      const vw = document.documentElement.clientWidth || window.innerWidth;
      const vh = document.documentElement.clientHeight || window.innerHeight;
      const scrollY = window.scrollY;

      // Edge position normalized to viewport height: starts near bottom and rises with scroll
      const rawE = 1.15 - scrollY / Math.max(vh, 1);

      if (rawE > 1.04) {
        el.style.display = "none";
        return;
      }

      const drawnEdge =
        rawE > 0.14 ? rawE : -0.02 + 0.16 * Math.exp((rawE - 0.14) / 0.18);
      const opacity = 1 - easeInOutQuad(clamp01((-0.14 - rawE) / 0.45));

      if (opacity <= 0.002) {
        el.style.display = "none";
        return;
      }

      const rx = Math.max(0.75 * vw, 0.9 * vh);
      const ry = 0.72 * vh;
      const centerY = drawnEdge * vh - ry;

      const s = (mult: number) => `${(rx * mult).toFixed(1)}px`;

      el.style.display = "block";
      el.style.opacity = opacity.toFixed(3);
      el.style.background = `radial-gradient(${rx.toFixed(0)}px ${ry.toFixed(
        0
      )}px at 50% ${centerY.toFixed(1)}px,
        rgba(255,255,255,0) 0px,
        rgba(224,242,254,0) ${s(0.985)},
        rgba(224,242,254,0.55) ${s(1.0)},
        rgba(125,211,252,0.55) ${s(1.07)},
        rgba(56,189,248,0.42) ${s(1.16)},
        rgba(125,211,252,0.22) ${s(1.32)},
        rgba(224,242,254,0.12) ${s(1.48)},
        rgba(255,255,255,0) ${s(1.64)}
      )`;
    };

    const onScroll = () => {
      window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <div
      ref={glowRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-20 hidden"
    />
  );
}
