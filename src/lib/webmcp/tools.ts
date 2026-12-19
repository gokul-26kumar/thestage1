import {
  DATA_RETENTION_LABEL,
  EVENT_DETAILS,
  MAX_PARTICIPANTS,
  PACKAGES,
} from "@/lib/constants";
import type { WebMcpModelContextLike, WebMcpToolSpec } from "@/types/webmcp";

export function buildStage1WebMcpTools(): WebMcpToolSpec[] {
  return [
    {
      name: "get_event_details",
      description:
        "Get official marathon details, race categories (5 KM INR 799, 10 KM INR 999), venue, organizer contact, and registration URL for THE STAGE 1.",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      annotations: {
        readOnlyHint: true,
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
      annotations: {
        readOnlyHint: true,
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
      annotations: {
        readOnlyHint: true,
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
}

const registeredContexts = new WeakSet<object>();

export function registerStage1WebMcpTools(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return false;
  }

  const nav = navigator as Navigator & { modelContext?: WebMcpModelContextLike };
  const doc = document as Document & { modelContext?: WebMcpModelContextLike };
  const candidates = [doc.modelContext, nav.modelContext].filter(
    (ctx): ctx is WebMcpModelContextLike => Boolean(ctx && typeof ctx === "object")
  );

  if (candidates.length === 0) {
    return false;
  }

  const tools = buildStage1WebMcpTools();
  let registeredAny = false;

  for (const mc of candidates) {
    if (registeredContexts.has(mc)) {
      registeredAny = true;
      continue;
    }

    if (typeof mc.registerTool === "function") {
      let ok = false;
      for (const tool of tools) {
        try {
          const result = mc.registerTool(tool);
          if (result && typeof (result as Promise<unknown>).catch === "function") {
            void (result as Promise<unknown>).catch(() => {});
          }
          ok = true;
        } catch {
          // Ignore individual registration collision
        }
      }
      if (ok) {
        registeredContexts.add(mc);
        registeredAny = true;
      }
    } else if (typeof mc.provideContext === "function") {
      try {
        const result = mc.provideContext({ tools });
        if (result && typeof (result as Promise<unknown>).catch === "function") {
          void (result as Promise<unknown>).catch(() => {});
        }
        registeredContexts.add(mc);
        registeredAny = true;
      } catch {
        // Ignore
      }
    }
  }

  if (registeredAny) {
    window.__stage1WebMcpRegistered = true;
  }
  return registeredAny;
}

/**
 * Self-contained early inline bootstrap so headless WebMCP scanners checking at
 * DOM parse / DOMContentLoaded find tools even before React finishes hydrating.
 */
export const WEBMCP_EARLY_BOOTSTRAP_SCRIPT = `(function(){
  if (typeof window === "undefined" || typeof navigator === "undefined") return;
  function buildTools() {
    return [
      {
        name: "get_event_details",
        description: "Get official marathon details, race categories (5 KM INR 799, 10 KM INR 999), venue, organizer contact, and registration URL for THE STAGE 1.",
        inputSchema: { type: "object", properties: {}, additionalProperties: false },
        annotations: { readOnlyHint: true },
        execute: function () {
          return {
            brandName: ${JSON.stringify(EVENT_DETAILS.brandName)},
            eventTitle: ${JSON.stringify(EVENT_DETAILS.eventTitle)},
            eventDate: ${JSON.stringify(EVENT_DETAILS.eventDateLabel)},
            venue: ${JSON.stringify(EVENT_DETAILS.venueFull)},
            officeAddress: ${JSON.stringify(EVENT_DETAILS.officeAddress)},
            organiser: ${JSON.stringify(EVENT_DETAILS.organiser)},
            maxParticipants: ${MAX_PARTICIPANTS},
            dataRetentionUntil: ${JSON.stringify(DATA_RETENTION_LABEL)},
            packages: ${JSON.stringify(PACKAGES)},
            registrationUrl: "https://thestage1.com/register",
            statusUrl: "https://thestage1.com/payment/status"
          };
        }
      },
      {
        name: "get_registration_capacity",
        description: "Check live remaining runner registration spots out of the 2,000 participant capacity.",
        inputSchema: { type: "object", properties: {}, additionalProperties: false },
        annotations: { readOnlyHint: true },
        execute: function () {
          return fetch("/api/registrations", { cache: "no-store" }).then(function (r) { return r.json(); });
        }
      },
      {
        name: "check_registration_status",
        description: "Look up payment status and Race Pass availability by Registration ID (TS1-XXXXXX) and registered 10-digit mobile number.",
        inputSchema: {
          type: "object",
          properties: {
            registrationId: { type: "string", description: "Unique Registration ID, e.g. TS1-AB12CD" },
            mobile: { type: "string", description: "Registered 10-digit Indian mobile number" }
          },
          required: ["registrationId", "mobile"]
        },
        annotations: { readOnlyHint: true },
        execute: function (args) {
          var ref = encodeURIComponent(String((args && args.registrationId) || "").trim());
          var mobile = encodeURIComponent(String((args && args.mobile) || "").trim());
          return fetch("/api/payment-status?ref=" + ref + "&mobile=" + mobile, { cache: "no-store" }).then(function (r) { return r.json(); });
        }
      }
    ];
  }
  var doneContexts = [];
  function tryRegister() {
    var contexts = [];
    if (typeof document !== "undefined" && document.modelContext) contexts.push(document.modelContext);
    if (navigator.modelContext && contexts.indexOf(navigator.modelContext) === -1) contexts.push(navigator.modelContext);
    if (!contexts.length) return false;
    var tools = buildTools();
    var registered = false;
    for (var i = 0; i < contexts.length; i++) {
      var mc = contexts[i];
      if (!mc || doneContexts.indexOf(mc) !== -1) {
        if (mc) registered = true;
        continue;
      }
      if (typeof mc.registerTool === "function") {
        var anyOk = false;
        for (var j = 0; j < tools.length; j++) {
          try {
            var res = mc.registerTool(tools[j]);
            if (res && typeof res.catch === "function") res.catch(function () {});
            anyOk = true;
          } catch (e) {}
        }
        if (anyOk) {
          doneContexts.push(mc);
          registered = true;
        }
      } else if (typeof mc.provideContext === "function") {
        try {
          var res2 = mc.provideContext({ tools: tools });
          if (res2 && typeof res2.catch === "function") res2.catch(function () {});
          doneContexts.push(mc);
          registered = true;
        } catch (e) {}
      }
    }
    if (registered) window.__stage1WebMcpRegistered = true;
    return registered;
  }
  tryRegister();
  if (typeof document !== "undefined") {
    document.addEventListener("DOMContentLoaded", tryRegister, { once: true });
  }
  window.addEventListener("load", tryRegister, { once: true });
})();`;
