"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { CreditCard, LayoutDashboard, LogOut, Search, Users } from "lucide-react";
import { AdminUiProvider, useAdminUi } from "./admin-ui-context";
import { RunnerDetailDrawer, RunnerQuickSearchModal } from "./runner-detail-drawer";

interface AdminShellProps {
  adminEmail: string;
  title: string;
  subtitle: string;
  badgeCounts?: {
    pendingProofs?: number;
    unsentFollowUps?: number;
  };
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { href: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/participants", label: "Participants", icon: Users },
  { href: "/admin/payments", label: "Payments", icon: CreditCard },
];

function AdminShellInner({
  adminEmail,
  title,
  subtitle,
  badgeCounts,
  children,
}: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { openQuickSearch } = useAdminUi();

  const handleLogout = async () => {
    await fetch("/api/admin/logout", { method: "POST" });
    router.push("/admin/login");
    router.refresh();
  };

  const pendingBadge =
    (badgeCounts?.pendingProofs ?? 0) + (badgeCounts?.unsentFollowUps ?? 0);

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100">
      <header className="sticky top-0 z-40 border-b border-[#1E1E1E] bg-[#0D0D0D]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center gap-4 sm:gap-6">
            <Link href="/admin/dashboard" className="text-base font-extrabold text-white">
              TheStage1 <span className="text-[#FF5656]">Admin</span>
            </Link>
            <nav className="flex items-center gap-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                const showDashboardBadge =
                  item.href === "/admin/dashboard" && pendingBadge > 0;
                const showPaymentsBadge =
                  item.href === "/admin/payments" && (badgeCounts?.pendingProofs ?? 0) > 0;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? "border-[#FF5656]/40 bg-[#FF5656]/15 text-[#FF5656]"
                        : "border-transparent text-zinc-400 hover:bg-white/5 hover:text-white"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {item.label}
                    {showDashboardBadge && (
                      <span className="rounded-full bg-amber-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-300 tabular-nums">
                        {pendingBadge}
                      </span>
                    )}
                    {showPaymentsBadge && (
                      <span className="rounded-full bg-rose-500/25 px-1.5 py-0.5 font-mono text-[10px] font-bold text-rose-300 tabular-nums">
                        {badgeCounts?.pendingProofs}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={openQuickSearch}
              className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-[#141414] px-2.5 py-1.5 text-xs text-zinc-400 transition hover:border-[#FF5656]/50 hover:text-white"
              title="Quick Runner Lookup (Ctrl+K)"
            >
              <Search className="h-3.5 w-3.5 text-[#FF5656]" />
              <span className="hidden sm:inline">Lookup Runner</span>
              <kbd className="hidden rounded border border-white/10 bg-[#0D0D0D] px-1.5 py-0.5 font-mono text-[10px] text-zinc-500 md:inline">
                Ctrl+K
              </kbd>
            </button>
            <span className="hidden font-mono text-xs text-zinc-400 lg:inline">
              {adminEmail}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#141414] px-3 py-1.5 text-xs font-semibold text-zinc-200 transition hover:border-[#FF5656]/50 hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
        <div className="mb-6">
          <h1 className="text-2xl font-extrabold tracking-tight text-white">{title}</h1>
          <p className="mt-1 text-sm text-zinc-400">{subtitle}</p>
        </div>
        {children}
      </main>

      <RunnerQuickSearchModal />
      <RunnerDetailDrawer onMutated={() => router.refresh()} />
    </div>
  );
}

export function AdminShell(props: AdminShellProps) {
  return (
    <AdminUiProvider>
      <AdminShellInner {...props} />
    </AdminUiProvider>
  );
}
