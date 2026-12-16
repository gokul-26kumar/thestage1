import { NextResponse } from "next/server";
import { DATA_RETENTION_LABEL, EVENT_DETAILS, MAX_PARTICIPANTS, PACKAGES } from "@/lib/constants";

const LLMS_TXT = `# ${EVENT_DETAILS.brandName} — ${EVENT_DETAILS.eventTitle}

> Official marathon registration, venue guide, payment verification, and digital Race Pass portal operated by ${EVENT_DETAILS.brandName} in Bengaluru, India.

## Event Summary
- Event: ${EVENT_DETAILS.eventTitle}
- Brand / Organizer: ${EVENT_DETAILS.brandName}
- Date: ${EVENT_DETAILS.eventDateLabel} (${EVENT_DETAILS.eventShortDate})
- Venue: ${EVENT_DETAILS.venueFull}
- Capacity: ${MAX_PARTICIPANTS.toLocaleString("en-IN")} total participants
- Categories:
  - ${PACKAGES["5k"].label}: INR ${PACKAGES["5k"].amountInr} (${PACKAGES["5k"].description})
  - ${PACKAGES["10k"].label}: INR ${PACKAGES["10k"].amountInr} (${PACKAGES["10k"].description})
- Data Retention Policy: Participant registration data is retained only until ${DATA_RETENTION_LABEL}, after which it is automatically deleted.

## Organizer & Contact
- Event Organiser: ${EVENT_DETAILS.organiser.name}
- Email: ${EVENT_DETAILS.organiser.email}
- Phone: +91-${EVENT_DETAILS.organiser.mobile}
- Office Address: ${EVENT_DETAILS.officeAddress}

## Key Pages
- [Home](https://thestage1.com/): Event overview, race categories, route highlights, and FAQs.
- [Runner Registration](https://thestage1.com/register): Online 5 KM & 10 KM marathon registration and Race Pass lookup.
- [Interactive Venue Guide](https://thestage1.com/venue): Race schedule, MES Ground zones, and route directions.
- [About Us](https://thestage1.com/about): Company vision, mission, pillars, and organizer contact.
- [Contact](https://thestage1.com/contact): Direct organizer contact and office location.
- [Race Pass & Payment Status](https://thestage1.com/payment/status): Check payment confirmation and download PNG/PDF Race Pass.
- [Terms & Waiver](https://thestage1.com/terms): Participant terms of use, safety waiver, and refund rules.
- [Privacy Policy](https://thestage1.com/privacy): Data privacy and ${DATA_RETENTION_LABEL} automatic deletion policy.

## Machine-Readable Endpoints
- [Sitemap](https://thestage1.com/sitemap.xml)
- [Robots & Content Signals](https://thestage1.com/robots.txt)
- [MCP Server Card](https://thestage1.com/.well-known/mcp/server-card.json)
- [MCP Endpoint](https://thestage1.com/api/mcp)
- Content Negotiation: Send \`Accept: text/markdown\` to public page URLs for clean Markdown output.
`;

export function GET() {
  return new NextResponse(LLMS_TXT, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
