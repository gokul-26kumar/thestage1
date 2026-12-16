"use client";

import { useEffect } from "react";
import { DATA_RETENTION_LABEL, EVENT_DETAILS, MAX_PARTICIPANTS, PACKAGES } from "@/lib/constants";

interface WebMcpToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  execute: (args: Record<string, unknown>) => Promise<unknown> | unknown;
}

interface ModelContextLike {
  registerTool?: (tool: WebMcpToolDefinition) => void;
  unregisterTool?: (name: string) => void;
}

declare global {
  interface Window {
    __stage1WebMcpRegistered?: boolean;
  }
}

export function WebMcpProvider() {
  useEffect(() => {
    if (typeof window === "undefined" || typeof navigator === "undefined") return;
    if (window.__stage1WebMcpRegistered) return;

    const nav = navigator as Navigator & { modelContext?: ModelContextLike };
    const modelContext = nav.modelContext;
    if (!modelContext || typeof modelContext.registerTool !== "function") {
      return;
    }

    const tools: WebMcpToolDefinition[] = [
      {
        name: "get_event_details",
        description:
          "Get official marathon details, race categories (5 KM INR 799, 10 KM INR 999), venue, organizer contact, and registration URL for THE STAGE 1.",
        inputSchema: {
          type: "object",
          properties: {},
          additionalProperties: false,
        },
        execute: () => ({
          brandName: EVENT_DETAILS.brandName,
          eventTitle: EVENT_DETAILS.eventTitle,
          eventDate: EVENT_DETAILS.eventDateLabel,
          venue: EVENT_DETAILS.venueFull,
          officeAddress: EVENT_DETAILS.officeAddress,
          organiser: EVENT_DETAILS.organiser,
          maxParticipants: MAX_PARTICIPANTS,
          dataRetentionUntil: DATA_RETENTION_LABEL,
          packages: PACKAGES,
          registrationUrl: "https://thestage1.com/register",
          statusUrl: "https://thestage1.com/payment/status",
        }),
      },
      {
        name: "get_registration_capacity",
        description:
          "Check live remaining runner registration spots out of the 2,000 participant capacity.",
        inputSchema: {
          type: "object",
          properties: {},
          additionalProperties: false,
        },
        execute: async () => {
          const res = await fetch("/api/registrations", { cache: "no-store" });
          return await res.json();
        },
      },
      {
        name: "check_registration_status",
        description:
          "Look up payment status and Race Pass availability by Registration ID (TS1-XXXXXX) and registered 10-digit mobile number.",
        inputSchema: {
          type: "object",
          properties: {
            registrationId: {
              type: "string",
              description: "Unique Registration ID, e.g. TS1-AB12CD",
            },
            mobile: {
              type: "string",
              description: "Registered 10-digit Indian mobile number",
            },
          },
          required: ["registrationId", "mobile"],
        },
        execute: async (args) => {
          const ref = encodeURIComponent(String(args?.registrationId || "").trim());
          const mobile = encodeURIComponent(String(args?.mobile || "").trim());
          const res = await fetch(`/api/payment-status?ref=${ref}&mobile=${mobile}`, {
            cache: "no-store",
          });
          return await res.json();
        },
      },
    ];

    try {
      for (const tool of tools) {
        modelContext.registerTool(tool);
      }
      window.__stage1WebMcpRegistered = true;
    } catch {
      // Ignore if browser modelContext disallows duplicate or restricted registration
    }
  }, []);

  return null;
}
