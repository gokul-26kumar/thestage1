"use client";

import { useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { DATA_RETENTION_LABEL, EVENT_DETAILS } from "@/lib/constants";

type PolicyDocKey = "terms" | "waiver" | "privacy" | null;

const EVENT_INSTAGRAM_URL =
  "https://www.instagram.com/the_stage_1?knvt=eHBsNnp2bDVnZ2R";

const HARA_INSTAGRAM_URL =
  "https://www.instagram.com/hara_adventures?knvt=MWs2NmZibDBqajhudw==";

const POLICY_DOCS: Record<
  Exclude<PolicyDocKey, null>,
  { title: string; body: string }
> = {
  terms: {
    title: "Terms of Use",
    body: `By registering for ${EVENT_DETAILS.eventTitle} at ${EVENT_DETAILS.venueFull}, participants agree to follow all event marshals, wave start timings, and route guidelines issued by ${EVENT_DETAILS.brandName}. Event schedules, routes, and guidelines may be adjusted for runner safety.`,
  },
  waiver: {
    title: "Participant Safety Waiver",
    body: "By participating in the 5 KM or 10 KM marathon, you confirm that you are medically fit and adequately trained to complete your selected distance, and you assume personal responsibility for physical exertion during the event.",
  },
  privacy: {
    title: "Privacy & Data Retention Policy",
    body: `Participant registration details (including mobile and emergency contact numbers) are restricted to authorized event administrators for race check-in, kit sizing, payment verification, and safety support. All participant data is retained only until ${DATA_RETENTION_LABEL}, after which it is automatically deleted.`,
  },
};

function InstagramIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}

export function SiteFooter() {
  const [activeDoc, setActiveDoc] = useState<PolicyDocKey>(null);

  return (
    <footer className="bg-[#0C2D48] text-white">
      <div className="mx-auto flex max-w-5xl flex-col items-center space-y-6 px-4 py-10 text-center sm:px-6">
        {/* Top Row: Client Event Social Icons + Uppercase Navigation Links */}
        <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-4">
          <div className="flex items-center">
            <a
              href={EVENT_INSTAGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="THE STAGE 1 on Instagram"
              className="text-white transition duration-200 hover:-translate-y-0.5 hover:text-[#38BDF8]"
            >
              <InstagramIcon className="h-6 w-6" />
            </a>
          </div>

          <span className="hidden h-4 w-px bg-white/25 sm:inline-block" aria-hidden="true" />

          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center justify-center gap-6 text-xs font-bold tracking-wider uppercase"
          >
            <Link
              href="/about"
              className="text-white transition hover:text-[#38BDF8]"
            >
              ABOUT
            </Link>
            <Link
              href="/venue"
              className="text-white transition hover:text-[#38BDF8]"
            >
              RACE INFO
            </Link>
            <Link
              href="/about"
              className="text-white transition hover:text-[#38BDF8]"
            >
              CONTACT
            </Link>
          </nav>
        </div>

        {/* Middle Section: Client Event Info & Disclaimer */}
        <p className="max-w-2xl text-xs leading-relaxed text-[#CBD5E1]">
          Event schedules, routes, and guidelines are subject to change for participant
          safety. By registering, you agree to our{" "}
          <a
            href="#terms-of-use"
            onClick={(e) => {
              e.preventDefault();
              setActiveDoc("terms");
            }}
            className="text-white underline underline-offset-4 transition hover:text-[#38BDF8]"
          >
            Terms of Use
          </a>
          ,{" "}
          <a
            href="#waiver"
            onClick={(e) => {
              e.preventDefault();
              setActiveDoc("waiver");
            }}
            className="text-white underline underline-offset-4 transition hover:text-[#38BDF8]"
          >
            Waiver
          </a>
          , and{" "}
          <a
            href="#privacy-policy"
            onClick={(e) => {
              e.preventDefault();
              setActiveDoc("privacy");
            }}
            className="text-white underline underline-offset-4 transition hover:text-[#38BDF8]"
          >
            Privacy Policy
          </a>
          .
        </p>

        {/* Bottom Row: Client Copyright + Agency Credit */}
        <p className="w-full max-w-3xl border-t border-white/15 pt-5 text-xs leading-relaxed text-[#CBD5E1]">
          Copyright © 2026 {EVENT_DETAILS.brandName}. All Rights Reserved. | Website
          Powered by{" "}
          <a
            href={HARA_INSTAGRAM_URL}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="inline-flex items-center gap-1 font-bold text-white underline underline-offset-4 transition hover:text-[#38BDF8]"
          >
            <span>Hara Adventures</span>
            <InstagramIcon className="h-3.5 w-3.5" />
          </a>
        </p>
      </div>

      {/* Policy Modal */}
      {activeDoc && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="footer-policy-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-sky-200 bg-white p-6 text-left text-[#0C2D48] shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-sky-100 pb-3">
              <h3 id="footer-policy-title" className="text-base font-extrabold">
                {POLICY_DOCS[activeDoc].title}
              </h3>
              <button
                type="button"
                onClick={() => setActiveDoc(null)}
                aria-label="Close policy dialog"
                className="rounded-lg p-1 text-[#475569] hover:bg-[#E0F2FE] hover:text-[#0C2D48]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-4 text-xs leading-relaxed text-[#475569]">
              {POLICY_DOCS[activeDoc].body}
            </p>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setActiveDoc(null)}
                className="rounded-xl bg-[#0C2D48] px-4 py-2 text-xs font-bold text-white hover:opacity-90"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </footer>
  );
}
