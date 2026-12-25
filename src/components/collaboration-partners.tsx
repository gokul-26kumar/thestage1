"use client";

import { useEffect, useRef, useState } from "react";

export interface CollaborationPartner {
  id: string;
  name: string;
  logo: string;
  alt: string;
  width: number;
  height: number;
}

export const collaborationPartners: CollaborationPartner[] = [
  {
    id: "beda-bro",
    name: "Beda Bro",
    logo: "/images/partners/beda-bro.webp",
    alt: "Beda Bro — Say No to Drugs",
    width: 636,
    height: 847,
  },
  {
    id: "manipal-hospitals",
    name: "Manipal Hospitals",
    logo: "/images/partners/manipal-hospitals.webp",
    alt: "Manipal Hospitals logo",
    width: 1370,
    height: 277,
  },
  {
    id: "indian-police-tv",
    name: "Indian Police TV",
    logo: "/images/partners/indian-police-tv.webp",
    alt: "Indian Police TV logo",
    width: 1173,
    height: 313,
  },
];

export function CollaborationPartners({
  variant = "full",
}: {
  variant?: "full" | "compact";
}) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (variant !== "full") return;

    const el = sectionRef.current;
    if (!el) return;

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reducedMotion || typeof IntersectionObserver === "undefined") {
      const immediate = window.setTimeout(() => setVisible(true), 0);
      return () => window.clearTimeout(immediate);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.08, rootMargin: "0px 0px -4% 0px" }
    );

    observer.observe(el);

    // Fallback safety reveal so logos are always visible after paint even in unusual scroll contexts
    const fallbackTimer = window.setTimeout(() => setVisible(true), 1200);

    return () => {
      observer.disconnect();
      window.clearTimeout(fallbackTimer);
    };
  }, [variant]);

  if (variant === "compact") {
    return (
      <section
        aria-labelledby="footer-collaboration-heading"
        className="footer-collaboration-strip"
      >
        <h2
          id="footer-collaboration-heading"
          className="footer-collaboration-heading"
        >
          IN COLLABORATION WITH
        </h2>
        <div className="footer-collaboration-logos">
          {collaborationPartners.map((partner) => (
            <div key={partner.id} className="footer-collaboration-item">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={partner.logo}
                alt={partner.alt}
                width={partner.width}
                height={partner.height}
                loading="lazy"
                decoding="async"
              />
            </div>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section
      ref={sectionRef}
      id="collaboration"
      aria-labelledby="collaboration-heading"
      className="collaboration-section relative z-30"
    >
      <div className="collaboration-container">
        <header className="collaboration-header">
          <p className="collaboration-eyebrow">
            <span className="collaboration-eyebrow-dot" aria-hidden="true" />
            <span>TOGETHER FOR A BETTER BENGALURU</span>
            <span
              className="h-1.5 w-1.5 rounded-full bg-[#10B981]"
              aria-hidden="true"
            />
          </p>
          <h2 id="collaboration-heading" className="font-display collaboration-title">
            IN COLLABORATION WITH
          </h2>
          <p className="collaboration-description">
            United for health, awareness and community well-being.
          </p>
        </header>

        <div className="partners-grid">
          {collaborationPartners.map((partner, index) => (
            <article
              key={partner.id}
              className={`partner-card${visible ? " is-visible" : ""}`}
              style={{
                transitionDelay: visible ? `${index * 100}ms` : "0ms",
              }}
            >
              <div className="partner-logo">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={partner.logo}
                  alt={partner.alt}
                  width={partner.width}
                  height={partner.height}
                  loading="lazy"
                  decoding="async"
                />
              </div>
              <p className="partner-name">{partner.name}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
