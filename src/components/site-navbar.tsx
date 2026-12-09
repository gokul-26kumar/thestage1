"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About Us" },
  { href: "/venue", label: "Venue" },
  { href: "/payment/status", label: "Race Pass" },
];

export function SiteNavbar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-sky-100 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-3">
          <img
            src="/images/thestage1-logo.jpg"
            alt="THE STAGE 1 Logo"
            className="h-11 w-11 rounded-full border border-sky-200 object-cover shadow-xs"
          />
          <div>
            <p className="text-sm font-extrabold tracking-tight text-[#0C2D48] sm:text-base">
              THE STAGE <span className="text-[#FF5722]">1</span>
            </p>
            <p className="hidden text-[11px] font-medium text-[#475569] sm:block">
              Where Every Event Begins With Possibility
            </p>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-1 md:flex" aria-label="Primary navigation">
          {NAV_LINKS.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  active
                    ? "bg-[#E0F2FE] text-[#0C2D48]"
                    : "text-[#475569] hover:bg-[#E0F2FE]/60 hover:text-[#0C2D48]"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
          <Link
            href="/register"
            className="ml-2 rounded-xl bg-[#FF5722] px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#e64a19]"
          >
            Register Now
          </Link>
        </nav>

        {/* Mobile Menu Button */}
        <div className="flex items-center gap-2 md:hidden">
          <Link
            href="/register"
            className="rounded-lg bg-[#FF5722] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#e64a19]"
          >
            Register Now
          </Link>
          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            className="rounded-lg border border-sky-200 p-2 text-[#0C2D48] hover:bg-[#E0F2FE]"
            aria-label="Toggle navigation menu"
          >
            {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown */}
      {open && (
        <div className="border-t border-sky-100 bg-white px-4 py-3 md:hidden">
          <div className="flex flex-col gap-1">
            {NAV_LINKS.map((link) => {
              const active = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className={`rounded-xl px-3 py-2.5 text-sm font-semibold ${
                    active ? "bg-[#E0F2FE] text-[#0C2D48]" : "text-[#475569] hover:bg-[#E0F2FE]/50"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
            <Link
              href="/register"
              onClick={() => setOpen(false)}
              className="mt-1 rounded-xl bg-[#FF5722] px-3 py-2.5 text-center text-sm font-bold text-white hover:bg-[#e64a19]"
            >
              Register Now
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
