import Link from "next/link";
import { CollaborationPartners } from "@/components/collaboration-partners";
import { EVENT_DETAILS } from "@/lib/constants";

const EVENT_INSTAGRAM_URL =
  "https://www.instagram.com/the_stage_1?knvt=eHBsNnp2bDVnZ2R";

const HARA_INSTAGRAM_URL =
  "https://www.instagram.com/hara_adventures?knvt=MWs2NmZibDBqajhudw==";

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
              href="/contact"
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
          <Link
            href="/terms"
            className="text-white underline underline-offset-4 transition hover:text-[#38BDF8]"
          >
            Terms of Use
          </Link>
          ,{" "}
          <Link
            href="/terms#waiver"
            className="text-white underline underline-offset-4 transition hover:text-[#38BDF8]"
          >
            Waiver
          </Link>
          , and{" "}
          <Link
            href="/privacy"
            className="text-white underline underline-offset-4 transition hover:text-[#38BDF8]"
          >
            Privacy Policy
          </Link>
          .
        </p>

        {/* Compact Official Collaboration Partners Strip */}
        <CollaborationPartners variant="compact" />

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
    </footer>
  );
}
