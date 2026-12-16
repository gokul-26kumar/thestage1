import { NextResponse } from "next/server";

export const MCP_TOOLS = [
  {
    name: "get_event_details",
    description:
      "Retrieve official event details, race categories (5 KM ₹799, 10 KM ₹999), venue location, organizer contact details, and registration URL for THE STAGE 1 — Run For A Healthier Bengaluru.",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: "get_registration_capacity",
    description:
      "Retrieve live remaining marathon registration spots out of the 2,000 participant limit.",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: "check_registration_status",
    description:
      "Look up a participant's sanitized payment status and Race Pass availability using Registration ID (TS1-XXXXXX) and registered 10-digit Indian mobile number.",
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
  },
];

export function GET() {
  const card = {
    $schema: "https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json",
    name: "thestage1-mcp",
    version: "1.0.0",
    serverInfo: {
      name: "thestage1-mcp",
      version: "1.0.0",
      title: "THE STAGE 1 — Run For A Healthier Bengaluru MCP Server",
    },
    description:
      "Official MCP server for THE STAGE 1 marathon event details, live registration capacity, and runner payment/Race Pass verification at https://thestage1.com.",
    endpoint: "https://thestage1.com/api/mcp",
    transport: {
      type: "streamable-http",
      url: "https://thestage1.com/api/mcp",
    },
    capabilities: {
      tools: MCP_TOOLS,
      resources: false,
      prompts: false,
    },
    authentication: {
      required: false,
    },
  };

  return NextResponse.json(card, {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
