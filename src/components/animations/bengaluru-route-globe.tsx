"use client";

import { useEffect, useRef } from "react";

interface SphereDot {
  x: number;
  y: number;
  z: number;
}

interface PinDef {
  label: string;
  latDeg: number;
  lonDeg: number;
  color: string;
}

const PINS: PinDef[] = [
  { label: "MES GROUND • BENGALURU", latDeg: 13.0, lonDeg: 77.57, color: "#FF5722" },
  { label: "5 KM ROUTE", latDeg: 28.61, lonDeg: 77.21, color: "#10B981" },
  { label: "10 KM FITNESS", latDeg: 1.35, lonDeg: 103.82, color: "#38BDF8" },
];

const ARCS: Array<[number, number]> = [
  [0, 1],
  [0, 2],
  [1, 2],
];

function toUnitVector(latDeg: number, lonDeg: number): SphereDot {
  const lat = (latDeg * Math.PI) / 180;
  const lon = (lonDeg * Math.PI) / 180;
  return {
    x: Math.cos(lat) * Math.sin(lon),
    y: Math.sin(lat),
    z: Math.cos(lat) * Math.cos(lon),
  };
}

function buildDottedSphere(): SphereDot[] {
  const dots: SphereDot[] = [];
  let rowIdx = 0;
  for (let lat = -58; lat <= 78; lat += 4.2) {
    const latRad = (lat * Math.PI) / 180;
    const count = Math.max(8, Math.round((360 * Math.cos(latRad)) / 4.6));
    const offset = rowIdx % 2 === 1 ? 180 / count : 0;
    for (let i = 0; i < count; i += 1) {
      const lon = -180 + (360 * i) / count + offset;
      // Emphasize realistic landmass clusters around South/Southeast Asia, Europe & Africa
      const inEurasia =
        lat >= 6 && lat <= 68 && lon >= -10 && lon <= 140 && (lat < 55 || lon < 120);
      const inAfrica = lat >= -34 && lat <= 35 && lon >= -16 && lon <= 50;
      const inAustralia = lat >= -38 && lat <= -11 && lon >= 113 && lon <= 152;
      const inAmericas =
        (lat >= 15 && lat <= 64 && lon >= -130 && lon <= -58) ||
        (lat >= -50 && lat <= 12 && lon >= -80 && lon <= -35);

      if (inEurasia || inAfrica || inAustralia || inAmericas) {
        dots.push(toUnitVector(lat, lon));
      }
    }
    rowIdx += 1;
  }
  return dots;
}

const SPHERE_DOTS = buildDottedSphere();
const PIN_VECTORS = PINS.map((p) => toUnitVector(p.latDeg, p.lonDeg));

function rotatePoint(p: SphereDot, lonRad: number, tiltRad: number): SphereDot {
  const cosL = Math.cos(lonRad);
  const sinL = Math.sin(lonRad);
  const x1 = p.x * cosL - p.z * sinL;
  const z1 = p.x * sinL + p.z * cosL;

  const cosT = Math.cos(tiltRad);
  const sinT = Math.sin(tiltRad);
  const y2 = p.y * cosT - z1 * sinT;
  const z2 = p.y * sinT + z1 * cosT;

  return { x: x1, y: y2, z: z2 };
}

function slerp(a: SphereDot, b: SphereDot, t: number): SphereDot {
  const dot = Math.min(1, Math.max(-1, a.x * b.x + a.y * b.y + a.z * b.z));
  const omega = Math.acos(dot);
  if (omega < 0.001) return a;
  const sinO = Math.sin(omega);
  const w1 = Math.sin((1 - t) * omega) / sinO;
  const w2 = Math.sin(t * omega) / sinO;
  return {
    x: w1 * a.x + w2 * b.x,
    y: w1 * a.y + w2 * b.y,
    z: w1 * a.z + w2 * b.z,
  };
}

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v));
}

export function BengaluruRouteGlobe({ className = "" }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const startTime = performance.now();
    let rafId = 0;
    let isVisible = true;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener("resize", resize);

    const observer =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver((entries) => {
            isVisible = entries.some((e) => e.isIntersecting);
          })
        : null;
    observer?.observe(canvas);

    const draw = (now: number) => {
      if (isVisible) {
        const rect = canvas.getBoundingClientRect();
        const w = rect.width;
        const h = rect.height;
        const R = Math.min(w, h) * 0.42;

        if (w >= 10 && h >= 10 && R > 2) {
          const t = reducedMotion ? 3 : (now - startTime) / 1000;

          ctx.clearRect(0, 0, w, h);

          const introFade = reducedMotion ? 1 : 1 - Math.pow(1 - clamp01(t / 1.1), 3);
          ctx.save();
          ctx.globalAlpha = introFade;

          const cx = w * 0.52;
          const cy = h * 0.5;
        const tiltRad = (10 * Math.PI) / 180;
        const viewLonDeg = reducedMotion ? -72 : -72 - t * 2.4;
        const viewLonRad = (viewLonDeg * Math.PI) / 180;

        // 1. Soft Vibrant Sky Blue (#38BDF8) to Morning Sky Blue (#E0F2FE) outer haze
        const haze = ctx.createRadialGradient(
          cx - 0.05 * R,
          cy + 0.08 * R,
          0.9 * R,
          cx,
          cy,
          1.45 * R
        );
        haze.addColorStop(0, "rgba(56, 189, 248, 0.48)");
        haze.addColorStop(0.25, "rgba(56, 189, 248, 0.22)");
        haze.addColorStop(0.65, "rgba(224, 242, 254, 0.25)");
        haze.addColorStop(1, "rgba(255, 255, 255, 0)");
        ctx.fillStyle = haze;
        ctx.fillRect(0, 0, w, h);

        // 2. Sphere body (#FFFFFF -> #E0F2FE)
        const bodyGrad = ctx.createRadialGradient(
          cx + 0.3 * R,
          cy - 0.42 * R,
          0.05 * R,
          cx + 0.1 * R,
          cy - 0.15 * R,
          1.25 * R
        );
        bodyGrad.addColorStop(0, "#FFFFFF");
        bodyGrad.addColorStop(0.55, "#F5FAFF");
        bodyGrad.addColorStop(0.85, "#E0F2FE");
        bodyGrad.addColorStop(1, "#BAE6FD");

        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, Math.PI * 2);
        ctx.fillStyle = bodyGrad;
        ctx.fill();

        // 3. Clipped inner shading & depth-bucketed dots (#0C2D48)
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, Math.PI * 2);
        ctx.clip();

        const innerLimb = ctx.createRadialGradient(cx, cy, 0.78 * R, cx, cy, R);
        innerLimb.addColorStop(0, "rgba(56, 189, 248, 0)");
        innerLimb.addColorStop(0.75, "rgba(56, 189, 248, 0.12)");
        innerLimb.addColorStop(1, "rgba(12, 45, 72, 0.22)");
        ctx.fillStyle = innerLimb;
        ctx.fillRect(cx - R, cy - R, R * 2, R * 2);

        const buckets: Array<Array<{ sx: number; sy: number; r: number }>> = [
          [],
          [],
          [],
          [],
          [],
        ];
        for (const d of SPHERE_DOTS) {
          const rot = rotatePoint(d, viewLonRad, tiltRad);
          if (rot.z <= 0.02) continue;
          const sx = cx + R * rot.x;
          const sy = cy - R * rot.y;
          const dotR = Math.max(1, R * 0.0085) * (0.5 + 0.5 * Math.sqrt(rot.z));
          const b = Math.min(4, Math.floor(rot.z * 5.5));
          buckets[b].push({ sx, sy, r: dotR });
        }

        buckets.forEach((list, idx) => {
          if (list.length === 0) return;
          ctx.fillStyle = `rgba(12, 45, 72, ${(0.22 + idx * 0.18).toFixed(2)})`;
          ctx.beginPath();
          for (const pt of list) {
            ctx.moveTo(pt.sx + pt.r, pt.sy);
            ctx.arc(pt.sx, pt.sy, pt.r, 0, Math.PI * 2);
          }
          ctx.fill();
        });
        ctx.restore();

        // 4. Outer rim + top highlight arc
        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, Math.PI * 2);
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = "rgba(56, 189, 248, 0.55)";
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(cx, cy, R - 1, -2.4, -0.3);
        ctx.strokeStyle = "rgba(255, 255, 255, 0.9)";
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // 5. Raised great-circle route arcs
        ARCS.forEach(([iA, iB], idx) => {
          const progress = reducedMotion ? 1 : clamp01((t - (0.8 + idx * 0.18)) / 1.1);
          if (progress <= 0) return;

          const vA = PIN_VECTORS[iA];
          const vB = PIN_VECTORS[iB];
          const omega = Math.acos(
            Math.min(1, Math.max(-1, vA.x * vB.x + vA.y * vB.y + vA.z * vB.z))
          );
          const steps = 48;
          const maxStep = Math.floor(steps * progress);

          ctx.strokeStyle = "rgba(56, 189, 248, 0.85)";
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          let drawing = false;

          for (let s = 0; s <= maxStep; s += 1) {
            const frac = s / steps;
            const pt = slerp(vA, vB, frac);
            const lift = 1 + (0.07 + 0.35 * (omega / Math.PI)) * Math.sin(Math.PI * frac);
            const rot = rotatePoint(
              { x: pt.x * lift, y: pt.y * lift, z: pt.z * lift },
              viewLonRad,
              tiltRad
            );
            const radialSq = rot.x * rot.x + rot.y * rot.y;
            if (rot.z > 0 || radialSq > 1) {
              const sx = cx + R * rot.x;
              const sy = cy - R * rot.y;
              if (!drawing) {
                ctx.moveTo(sx, sy);
                drawing = true;
              } else {
                ctx.lineTo(sx, sy);
              }
            } else {
              drawing = false;
            }
          }
          ctx.stroke();
        });

        // 6. Marathon pins & mono labels
        PINS.forEach((pin, idx) => {
          const pinAlpha = reducedMotion ? 1 : clamp01((t - (0.65 + idx * 0.16)) / 0.6);
          const rot = rotatePoint(PIN_VECTORS[idx], viewLonRad, tiltRad);
          if (rot.z <= 0.04 || pinAlpha <= 0) return;

          const alpha = clamp01(rot.z * 5) * pinAlpha;
          const sx = cx + R * rot.x;
          const sy = cy - R * rot.y;

          ctx.save();
          ctx.globalAlpha = introFade * alpha;

          // White outer ring + brand pin dot
          ctx.beginPath();
          ctx.arc(sx, sy, 5.2, 0, Math.PI * 2);
          ctx.fillStyle = pin.color;
          ctx.fill();
          ctx.lineWidth = 1.8;
          ctx.strokeStyle = "#FFFFFF";
          ctx.stroke();

          ctx.font = "600 10px ui-monospace, SFMono-Regular, monospace";
          ctx.textAlign = "center";
          ctx.fillStyle = "#0C2D48";
          ctx.fillText(pin.label, sx, sy - 10);

          ctx.restore();
        });

          ctx.restore();
        }
      }

      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(draw);
      }
    };

    rafId = window.requestAnimationFrame(draw);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      observer?.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-label="Interactive rotating marathon route globe centered on Bengaluru"
      className={`h-full w-full ${className}`}
    />
  );
}
