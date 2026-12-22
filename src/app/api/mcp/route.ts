import { NextResponse } from "next/server";
import { MCP_TOOLS } from "@/app/.well-known/mcp/server-card.json/route";
import { DATA_RETENTION_LABEL, EVENT_DETAILS, MAX_PARTICIPANTS, PACKAGES } from "@/lib/constants";
import { getRemainingCapacitySummary, lookupPublicStatus } from "@/lib/data/repository";
import { stripDangerousKeys } from "@/lib/security/prototype-guard";
import { statusLookupSchema } from "@/lib/validation/registration";

interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}

export async function GET() {
  return NextResponse.json(
    {
      name: "thestage1-mcp",
      version: "1.0.0",
      transport: "streamable-http",
      tools: MCP_TOOLS,
    },
    {
      headers: {
        "Access-Control-Allow-Origin": "*",
      },
    }
  );
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Accept",
    },
  });
}

export async function POST(request: Request) {
  let req: JsonRpcRequest;
  try {
    req = stripDangerousKeys((await request.json()) as JsonRpcRequest);
  } catch {
    return NextResponse.json(
      { jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } },
      { status: 400 }
    );
  }

  const id = req.id ?? null;
  const method = req.method || "";

  if (method === "initialize") {
    return NextResponse.json({
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: "2025-03-26",
        capabilities: { tools: {} },
        serverInfo: { name: "thestage1-mcp", version: "1.0.0" },
      },
    });
  }

  if (method === "notifications/initialized" || method === "ping") {
    return NextResponse.json({ jsonrpc: "2.0", id, result: {} });
  }

  if (method === "tools/list") {
    return NextResponse.json({
      jsonrpc: "2.0",
      id,
      result: { tools: MCP_TOOLS },
    });
  }

  if (method === "tools/call") {
    const toolName = String(req.params?.name || "");
    const rawParams = req.params && Object.hasOwn(req.params, "arguments") ? req.params.arguments : {};
    const args = stripDangerousKeys((rawParams ?? {}) as Record<string, unknown>);

    if (toolName === "get_event_details") {
      const payload = {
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
      };
      return NextResponse.json({
        jsonrpc: "2.0",
        id,
        result: {
          content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
        },
      });
    }

    if (toolName === "get_registration_capacity") {
      const capacity = await getRemainingCapacitySummary();
      return NextResponse.json({
        jsonrpc: "2.0",
        id,
        result: {
          content: [{ type: "text", text: JSON.stringify(capacity, null, 2) }],
        },
      });
    }

    if (toolName === "check_registration_status") {
      const parsed = statusLookupSchema.safeParse({
        registrationId: String(args.registrationId ?? ""),
        mobile: String(args.mobile ?? ""),
      });
      if (!parsed.success) {
        return NextResponse.json({
          jsonrpc: "2.0",
          id,
          result: {
            isError: true,
            content: [
              {
                type: "text",
                text: parsed.error.issues[0]?.message || "Invalid Registration ID or mobile.",
              },
            ],
          },
        });
      }
      const status = await lookupPublicStatus({
        registrationId: parsed.data.registrationId,
        mobile: parsed.data.mobile,
        validToken: false,
      });
      return NextResponse.json({
        jsonrpc: "2.0",
        id,
        result: {
          content: [
            {
              type: "text",
              text: status
                ? JSON.stringify(status, null, 2)
                : "No matching registration found.",
            },
          ],
        },
      });
    }

    return NextResponse.json({
      jsonrpc: "2.0",
      id,
      error: { code: -32601, message: `Unknown tool: ${toolName}` },
    });
  }

  return NextResponse.json({
    jsonrpc: "2.0",
    id,
    error: { code: -32601, message: `Method not found: ${method}` },
  });
}
