import { NextResponse } from "next/server";
import { DATA_RETENTION_LABEL, EVENT_DETAILS, MAX_PARTICIPANTS, PACKAGES } from "@/lib/constants";

function renderMarkdownForPath(pathname: string): { markdown: string; canonical: string } {
  const clean = pathname.replace(/\/+$/, "") || "/";

  if (clean === "/about") {
    return {
      canonical: "https://thestage1.com/about",
      markdown: `# About ${EVENT_DETAILS.brandName}

We Don't Just Organise Events. We Create Experiences.

At **${EVENT_DETAILS.brandName}**, we create impactful, engaging, and well-organised experiences across corporate gatherings, educational events, sports activities, competitions, entertainment shows, and brand activations.

## Vision & Mission
- **Vision:** To become a trusted and recognised event management brand known for creativity, innovation, and delivering exceptional experiences.
- **Mission:** To transform ideas into successful events through strategic planning, creative concepts, professional coordination, and seamless execution.

## Event Organiser & Office Contact
- **Name:** ${EVENT_DETAILS.organiser.name}
- **Email:** [${EVENT_DETAILS.organiser.email}](mailto:${EVENT_DETAILS.organiser.email})
- **Mobile:** [+91-${EVENT_DETAILS.organiser.mobile}](tel:+91${EVENT_DETAILS.organiser.mobile})
- **Office Address:** ${EVENT_DETAILS.officeAddress}

## Links
- [Home](https://thestage1.com/)
- [Register for Marathon](https://thestage1.com/register)
- [Venue Guide](https://thestage1.com/venue)
- [Contact Us](https://thestage1.com/contact)
- [Terms & Waiver](https://thestage1.com/terms)
- [Privacy Policy](https://thestage1.com/privacy)
`,
    };
  }

  if (clean === "/venue") {
    return {
      canonical: "https://thestage1.com/venue",
      markdown: `# Venue Guide — ${EVENT_DETAILS.venueFull}

Official venue for **${EVENT_DETAILS.brandName} — ${EVENT_DETAILS.eventTitle}** on **${EVENT_DETAILS.eventDateLabel}**.

## Event Schedule & Zones
- **Venue:** ${EVENT_DETAILS.venueFull}
- **Gates Open:** 5:15 AM IST (Bib & T-Shirt verification, warm-up)
- **Flag-Off:** 6:00 AM IST
- **Included for All Confirmed Runners:** Dry-fit T-shirt (S, M, L, XL), Race Bib, Finisher Medal, Participant Certificate, on-course hydration & medical aid, and post-finish refreshments.

## Next Steps
- [Register Now](https://thestage1.com/register)
- [Check Race Pass Status](https://thestage1.com/payment/status)
- [Contact Organiser](https://thestage1.com/contact)
`,
    };
  }

  if (clean === "/register") {
    return {
      canonical: "https://thestage1.com/register",
      markdown: `# Runner Registration — ${EVENT_DETAILS.eventTitle}

Register online at https://thestage1.com/register or check your Race Pass status.

## Categories & Fees
- **${PACKAGES["5k"].label}:** INR ${PACKAGES["5k"].amountInr} — ${PACKAGES["5k"].description}
- **${PACKAGES["10k"].label}:** INR ${PACKAGES["10k"].amountInr} — ${PACKAGES["10k"].description}
- **Total Capacity:** ${MAX_PARTICIPANTS.toLocaleString("en-IN")} participants

## Required Fields
Full Name, Age (10–100), Gender, 10-digit Mobile Number, WhatsApp Number, Email Address, City, Emergency Contact, T-Shirt Size (S, M, L, XL), Race Category (\`5k\` or \`10k\`), and Privacy & Waiver consent.

## Payment & Race Pass
Payments are processed via Cashfree. Once verified, runners receive a unique Registration ID (\`TS1-XXXXXX\`) and downloadable Official Runner Pass (PNG and PDF).
`,
    };
  }

  if (clean === "/payment/status") {
    return {
      canonical: "https://thestage1.com/payment/status",
      markdown: `# Payment & Race Pass Status — ${EVENT_DETAILS.brandName}

Look up your payment confirmation and download your Official Runner Pass (PNG / PDF) at https://thestage1.com/payment/status.

- **Required:** Registration ID (\`TS1-XXXXXX\`) and your registered 10-digit Indian mobile number.
- **API / MCP Check:** See \`https://thestage1.com/.well-known/mcp/server-card.json\`.
`,
    };
  }

  if (clean === "/contact") {
    return {
      canonical: "https://thestage1.com/contact",
      markdown: `# Contact Us — ${EVENT_DETAILS.brandName}

## Event Organiser
- **Name:** ${EVENT_DETAILS.organiser.name}
- **Email:** [${EVENT_DETAILS.organiser.email}](mailto:${EVENT_DETAILS.organiser.email})
- **Mobile:** [+91-${EVENT_DETAILS.organiser.mobile}](tel:+91${EVENT_DETAILS.organiser.mobile})

## Office Address
${EVENT_DETAILS.officeAddress}

## Race Venue
${EVENT_DETAILS.venueFull} — ${EVENT_DETAILS.eventDateLabel}
`,
    };
  }

  if (clean === "/terms") {
    return {
      canonical: "https://thestage1.com/terms",
      markdown: `# Terms of Use & Participant Safety Waiver — ${EVENT_DETAILS.brandName}

1. **Terms of Use:** Participants agree to follow event marshals, wave start timings, and route safety guidelines issued by ${EVENT_DETAILS.brandName} at ${EVENT_DETAILS.venueFull}.
2. **Safety Waiver:** Participants confirm they are medically fit and at least 10 years old to run their chosen distance (${PACKAGES["5k"].label} or ${PACKAGES["10k"].label}).
3. **Refund Policy:** Confirmed fees (INR 799 / INR 999) are non-refundable unless the event is cancelled without rescheduling. Support: [${EVENT_DETAILS.organiser.email}](mailto:${EVENT_DETAILS.organiser.email}).
`,
    };
  }

  if (clean === "/privacy") {
    return {
      canonical: "https://thestage1.com/privacy",
      markdown: `# Privacy & Data Retention Policy — ${EVENT_DETAILS.brandName}

- Registration data is used solely for marathon check-in, T-shirt sizing, payment verification, Race Pass issuance, and emergency safety support.
- Access to participant records is restricted to authorized administrators.
- **Automatic Deletion:** All participant registration records are retained only until **${DATA_RETENTION_LABEL}**, after which they are automatically deleted.
- Contact: [${EVENT_DETAILS.organiser.email}](mailto:${EVENT_DETAILS.organiser.email}) | [+91-${EVENT_DETAILS.organiser.mobile}](tel:+91${EVENT_DETAILS.organiser.mobile})
`,
    };
  }

  // Default: Homepage /
  return {
    canonical: "https://thestage1.com/",
    markdown: `# ${EVENT_DETAILS.brandName} — ${EVENT_DETAILS.eventTitle}

Official marathon registration and event experience by **${EVENT_DETAILS.brandName}** at **${EVENT_DETAILS.venueFull}** on **${EVENT_DETAILS.eventDateLabel}**.

## Race Categories
- **${PACKAGES["5k"].label}:** INR ${PACKAGES["5k"].amountInr} — ${PACKAGES["5k"].description}
- **${PACKAGES["10k"].label}:** INR ${PACKAGES["10k"].amountInr} — ${PACKAGES["10k"].description}

## Event Details
- **Date:** ${EVENT_DETAILS.eventDateLabel} (Gates open 5:15 AM IST, flag-off 6:00 AM IST)
- **Venue:** ${EVENT_DETAILS.venueFull}
- **Inclusions:** ${EVENT_DETAILS.inclusions}
- **Maximum Capacity:** ${MAX_PARTICIPANTS.toLocaleString("en-IN")} runners
- **Data Retention:** Records are automatically deleted after ${DATA_RETENTION_LABEL}.

## Event Organiser Contact
- **Name:** ${EVENT_DETAILS.organiser.name}
- **Email:** [${EVENT_DETAILS.organiser.email}](mailto:${EVENT_DETAILS.organiser.email})
- **Mobile:** [+91-${EVENT_DETAILS.organiser.mobile}](tel:+91${EVENT_DETAILS.organiser.mobile})
- **Office:** ${EVENT_DETAILS.officeAddress}

## Key Pages
- [Register Now](https://thestage1.com/register)
- [About Us](https://thestage1.com/about)
- [Interactive Venue Guide](https://thestage1.com/venue)
- [Contact Us](https://thestage1.com/contact)
- [Payment & Race Pass Status](https://thestage1.com/payment/status)
- [Terms & Waiver](https://thestage1.com/terms)
- [Privacy Policy](https://thestage1.com/privacy)

## Agent Resources
- [llms.txt](https://thestage1.com/llms.txt)
- [Sitemap](https://thestage1.com/sitemap.xml)
- [MCP Server Card](https://thestage1.com/.well-known/mcp/server-card.json)
`,
  };
}

export function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const targetPath = searchParams.get("path") || "/";
  const { markdown, canonical } = renderMarkdownForPath(targetPath);

  return new NextResponse(markdown, {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Vary": "Accept",
      "Link": `<${canonical}>; rel="canonical"`,
      "Cache-Control": "public, max-age=300",
    },
  });
}
