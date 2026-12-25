import Link from "next/link";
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
      aria-hidden="true"
    >
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}

export function SiteFooter() {
  return (
    <footer className="bg-[#0F2A3D] text-white">
      <div className="mx-auto flex max-w-[1200px] flex-col items-center space-y-5 px-4 py-6 text-center sm:space-y-6 sm:px-6 sm:py-9">
        {/* Top Row: Event Social Icon + Compact Navigation Links */}
        <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 sm:gap-x-7">
          <a
            href={EVENT_INSTAGRAM_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="THE STAGE 1 on Instagram"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-white transition duration-200 hover:-translate-y-0.5 hover:text-[#38BDF8]"
          >
            <InstagramIcon className="h-6 w-6" />
          </a>

          <span className="hidden h-4 w-px bg-white/25 sm:inline-block" aria-hidden="true" />

          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center justify-center gap-x-6 gap-y-1 text-xs font-bold tracking-wider uppercase sm:gap-x-8"
          >
            <Link
              href="/about"
              className="inline-flex min-h-[44px] items-center text-white transition hover:text-[#38BDF8]"
            >
              ABOUT
            </Link>
            <Link
              href="/venue"
              className="inline-flex min-h-[44px] items-center text-white transition hover:text-[#38BDF8]"
            >
              RACE INFO
            </Link>
            <Link
              href="/contact"
              className="inline-flex min-h-[44px] items-center text-white transition hover:text-[#38BDF8]"
            >
              CONTACT
            </Link>
          </nav>
        </div>

        {/* Event Disclaimer & Legal Links */}
        <p className="max-w-[850px] text-xs leading-relaxed text-[#CBD5E1] sm:text-[13px]">
          Event schedules, routes, and guidelines are subject to change for participant
          safety. By registering, you agree to our{" "}
          <Link
            href="/terms"
            className="inline-flex min-h-[32px] items-center text-white underline underline-offset-4 transition hover:text-[#38BDF8]"
          >
            Terms of Use
          </Link>
          ,{" "}
          <Link
            href="/terms#waiver"
            className="inline-flex min-h-[32px] items-center text-white underline underline-offset-4 transition hover:text-[#38BDF8]"
          >
            Waiver
          </Link>
          , and{" "}
          <Link
            href="/privacy"
            className="inline-flex min-h-[32px] items-center text-white underline underline-offset-4 transition hover:text-[#38BDF8]"
          >
            Privacy Policy
          </Link>
          .
        </p>

        {/* Bottom Copyright & Powered By */}
        <div className="flex w-full max-w-[850px] flex-col items-center gap-1.5 border-t border-white/15 pt-4 text-[13px] leading-relaxed text-[#CBD5E1] sm:flex-row sm:flex-wrap sm:justify-center sm:gap-2 sm:pt-5 sm:text-sm">
          <span>
            Copyright © 2026 {EVENT_DETAILS.brandName}. All Rights Reserved.
          </span>
          <span className="hidden text-white/40 sm:inline" aria-hidden="true">
            |
          </span>
          <span className="inline-flex flex-wrap items-center justify-center gap-1">
            <span>Website Powered by</span>
            <a
              href={HARA_INSTAGRAM_URL}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="inline-flex min-h-[44px] items-center gap-1 font-bold text-white underline underline-offset-4 transition hover:text-[#38BDF8] sm:min-h-0"
            >
              <span>Hara Adventures</span>
              <InstagramIcon className="h-3.5 w-3.5" />
            </a>
          </span>
        </div>
      </div>
    </footer>
  );
}
