"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

export type AdminToastKind = "success" | "error" | "info";

export interface AdminToastItem {
  id: string;
  kind: AdminToastKind;
  title: string;
  detail?: string;
}

interface AdminUiContextValue {
  pushToast: (toast: Omit<AdminToastItem, "id">) => void;
  drawerTargetId: string | null;
  openRunnerDrawer: (idOrRegId: string) => void;
  closeRunnerDrawer: () => void;
  quickSearchOpen: boolean;
  openQuickSearch: () => void;
  closeQuickSearch: () => void;
  drawerRevision: number;
  bumpDrawerRevision: () => void;
}

const AdminUiContext = createContext<AdminUiContextValue | null>(null);

export function useAdminUi(): AdminUiContextValue {
  const ctx = useContext(AdminUiContext);
  if (!ctx) {
    return {
      pushToast: () => {},
      drawerTargetId: null,
      openRunnerDrawer: () => {},
      closeRunnerDrawer: () => {},
      quickSearchOpen: false,
      openQuickSearch: () => {},
      closeQuickSearch: () => {},
      drawerRevision: 0,
      bumpDrawerRevision: () => {},
    };
  }
  return ctx;
}

export function AdminUiProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<AdminToastItem[]>([]);
  const [drawerTargetId, setDrawerTargetId] = useState<string | null>(null);
  const [quickSearchOpen, setQuickSearchOpen] = useState(false);
  const [drawerRevision, setDrawerRevision] = useState(0);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<AdminToastItem, "id">) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      const ttl = toast.kind === "error" ? 7500 : 4500;
      setTimeout(() => removeToast(id), ttl);
    },
    [removeToast]
  );

  const openRunnerDrawer = useCallback((idOrRegId: string) => {
    setQuickSearchOpen(false);
    setDrawerTargetId(idOrRegId);
  }, []);

  const closeRunnerDrawer = useCallback(() => {
    setDrawerTargetId(null);
  }, []);

  const openQuickSearch = useCallback(() => {
    setQuickSearchOpen(true);
  }, []);

  const closeQuickSearch = useCallback(() => {
    setQuickSearchOpen(false);
  }, []);

  const bumpDrawerRevision = useCallback(() => {
    setDrawerRevision((r) => r + 1);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setQuickSearchOpen((open) => !open);
      } else if (event.key === "Escape") {
        if (quickSearchOpen) setQuickSearchOpen(false);
        else if (drawerTargetId) setDrawerTargetId(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawerTargetId, quickSearchOpen]);

  const value = useMemo<AdminUiContextValue>(
    () => ({
      pushToast,
      drawerTargetId,
      openRunnerDrawer,
      closeRunnerDrawer,
      quickSearchOpen,
      openQuickSearch,
      closeQuickSearch,
      drawerRevision,
      bumpDrawerRevision,
    }),
    [
      pushToast,
      drawerTargetId,
      openRunnerDrawer,
      closeRunnerDrawer,
      quickSearchOpen,
      openQuickSearch,
      closeQuickSearch,
      drawerRevision,
      bumpDrawerRevision,
    ]
  );

  return (
    <AdminUiContext.Provider value={value}>
      {children}

      {/* Floating Bottom-Right Toast Stack */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="pointer-events-none fixed bottom-4 right-4 z-[80] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2"
        >
          {toasts.map((item) => {
            const borderClass =
              item.kind === "success"
                ? "border-emerald-500/40 bg-[#0D1914] text-emerald-100"
                : item.kind === "error"
                ? "border-rose-500/45 bg-[#1C0E12] text-rose-100"
                : "border-sky-500/40 bg-[#0D1520] text-sky-100";
            return (
              <div
                key={item.id}
                role="status"
                className={`pointer-events-auto flex items-start gap-2.5 rounded-xl border px-3.5 py-3 shadow-2xl backdrop-blur ${borderClass}`}
              >
                {item.kind === "success" ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                ) : item.kind === "error" ? (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                ) : (
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold leading-snug">{item.title}</p>
                  {item.detail && (
                    <p className="mt-0.5 break-words text-[11px] opacity-85">
                      {item.detail}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => removeToast(item.id)}
                  className="rounded p-0.5 opacity-70 hover:bg-white/10 hover:opacity-100"
                  aria-label="Dismiss notification"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </AdminUiContext.Provider>
  );
}
