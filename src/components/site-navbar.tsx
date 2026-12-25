"use client";

import { useEffect, useState } from "react";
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

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <header className="sticky top-0 z-40 border-b border-sky-100 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-[1380px] items-center justify-between gap-2 px-4 py-2.5 sm:gap-4 sm:px-6 lg:px-7">
        <Link href="/" className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/thestage1-logo.jpg"
            alt="THE STAGE 1 Logo"
            width={44}
            height={44}
            className="h-10 w-10 shrink-0 rounded-full border border-sky-200 object-cover shadow-xs sm:h-11 sm:w-11"
          />
          <div className="min-w-0">
            <p className="truncate text-sm font-extrabold tracking-tight text-[#0C2D48] sm:text-base">
              THE STAGE <span className="text-[#FF5722]">1</span>
            </p>
            <p className="hidden truncate text-[11px] font-medium text-[#475569] sm:block">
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
                className={`inline-flex min-h-[40px] items-center rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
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
            className="ml-2 inline-flex min-h-[40px] items-center rounded-xl bg-[#FF5722] px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#e64a19]"
          >
            Register Now
          </Link>
        </nav>

        {/* Mobile Nav Controls */}
        <div className="flex shrink-0 items-center gap-2 md:hidden">
          <Link
            href="/register"
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#FF5722] px-3 text-xs font-bold text-white shadow-xs hover:bg-[#e64a19]"
          >
            Register Now
          </Link>
          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-sky-200 text-[#0C2D48] transition hover:bg-[#E0F2FE]"
            aria-label={open ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={open}
            aria-controls="mobile-primary-nav"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer & Backdrop */}
      {open && (
        <>
          <div
            className="fixed inset-x-0 top-[65px] bottom-0 z-30 bg-[#0C2D48]/35 backdrop-blur-[1px] md:hidden"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
          <nav
            id="mobile-primary-nav"
            aria-label="Mobile navigation"
            className="relative z-40 border-t border-sky-100 bg-white px-4 py-3 shadow-lg md:hidden"
          >
            <div className="flex flex-col gap-1.5">
              {NAV_LINKS.map((link) => {
                const active = pathname === link.href;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setOpen(false)}
                    className={`flex min-h-[44px] items-center rounded-xl px-3.5 text-sm font-semibold ${
                      active
                        ? "bg-[#E0F2FE] text-[#0C2D48]"
                        : "text-[#475569] hover:bg-[#E0F2FE]/50"
                    }`}
                  >
                    {link.label}
                  </Link>
                );
              })}
              <Link
                href="/contact"
                onClick={() => setOpen(false)}
                className={`flex min-h-[44px] items-center rounded-xl px-3.5 text-sm font-semibold ${
                  pathname === "/contact"
                    ? "bg-[#E0F2FE] text-[#0C2D48]"
                    : "text-[#475569] hover:bg-[#E0F2FE]/50"
                }`}
              >
                Contact
              </Link>
              <Link
                href="/register"
                onClick={() => setOpen(false)}
                className="mt-1 flex min-h-[46px] items-center justify-center rounded-xl bg-[#FF5722] px-4 text-sm font-bold text-white hover:bg-[#e64a19]"
              >
                Register Now
              </Link>
            </div>
          </nav>
        </>
      )}
    </header>
  );
}
