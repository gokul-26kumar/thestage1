"use client";

import { useState } from "react";
import { ClipboardCheck, Ticket } from "lucide-react";
import type { PackageType } from "@/lib/constants";
import type { PhonePeMode } from "@/lib/env";
import { PaymentStatusClient } from "./payment-status-client";
import { RegistrationForm } from "./registration-form";

export function RegisterPageTabs({
  remainingCapacity,
  maxCapacity,
  initialCategory,
  paymentMode,
  defaultView = "register",
}: {
  remainingCapacity: number;
  maxCapacity: number;
  initialCategory: PackageType;
  paymentMode: PhonePeMode;
  defaultView?: "register" | "status";
}) {
  const [activeTab, setActiveTab] = useState<"register" | "status">(defaultView);

  return (
    <div className="space-y-6">
      {/* Mode Switcher Tabs on /register */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-200 bg-[#E0F2FE]/55 p-2">
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap">
          <button
            type="button"
            onClick={() => setActiveTab("register")}
            className={`inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition sm:w-auto ${
              activeTab === "register"
                ? "bg-[#0C2D48] text-white shadow-xs"
                : "bg-white/80 text-[#0C2D48] hover:bg-white"
            }`}
          >
            <ClipboardCheck className="h-4 w-4 text-[#38BDF8]" />
            New Runner Registration
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("status")}
            className={`inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition sm:w-auto ${
              activeTab === "status"
                ? "bg-[#0C2D48] text-white shadow-xs"
                : "bg-white/80 text-[#0C2D48] hover:bg-white"
            }`}
          >
            <Ticket className="h-4 w-4 text-[#10B981]" />
            Check Status &amp; Race Pass
          </button>
        </div>

        <p className="px-2 text-xs text-[#475569]">
          {activeTab === "register" ? (
            <>
              Already registered?{" "}
              <button
                type="button"
                onClick={() => setActiveTab("status")}
                className="font-bold text-[#FF5722] hover:underline"
              >
                Check Status / Download Pass →
              </button>
            </>
          ) : (
            <>
              Need a new entry?{" "}
              <button
                type="button"
                onClick={() => setActiveTab("register")}
                className="font-bold text-[#FF5722] hover:underline"
              >
                Open Registration Form →
              </button>
            </>
          )}
        </p>
      </div>

      {activeTab === "register" ? (
        <RegistrationForm
          remainingCapacity={remainingCapacity}
          maxCapacity={maxCapacity}
          initialCategory={initialCategory}
          paymentMode={paymentMode}
        />
      ) : (
        <div id="check-status" className="mx-auto max-w-2xl">
          <PaymentStatusClient
            initialStatus={null}
            initialRef=""
            initialToken=""
            isQrMode={paymentMode === "qr"}
            isCashfreeMode={paymentMode === "cashfree"}
            isPayuMode={paymentMode === "payu"}
            isMockMode={paymentMode === "mock" && process.env.NODE_ENV !== "production"}
            showBackToRegister={false}
          />
        </div>
      )}
    </div>
  );
}
