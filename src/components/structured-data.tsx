import { EVENT_DETAILS, PACKAGES } from "@/lib/constants";

interface FaqEntry {
  q: string;
  a: string;
}

export function StructuredData({ faqs }: { faqs: FaqEntry[] }) {
  const graph = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": ["Organization", "LocalBusiness"],
        "@id": "https://thestage1.com/#organization",
        name: EVENT_DETAILS.brandName,
        url: "https://thestage1.com",
        logo: "https://thestage1.com/images/thestage1-logo.jpg",
        image: "https://thestage1.com/images/event-poster.jpg",
        description:
          "Event management company in Bengaluru organizing community marathons, sports activities, corporate gatherings, and brand activations.",
        email: EVENT_DETAILS.organiser.email,
        telephone: `+91-${EVENT_DETAILS.organiser.mobile}`,
        address: {
          "@type": "PostalAddress",
          streetAddress:
            "154, 36th Cross Rd, 2nd Block, 5th Block, Jayanagar",
          addressLocality: "Bengaluru",
          addressRegion: "Karnataka",
          postalCode: "560041",
          addressCountry: "IN",
        },
        contactPoint: {
          "@type": "ContactPoint",
          contactType: "customer support",
          name: EVENT_DETAILS.organiser.name,
          email: EVENT_DETAILS.organiser.email,
          telephone: `+91-${EVENT_DETAILS.organiser.mobile}`,
          availableLanguage: ["English", "Kannada", "Hindi"],
        },
        sameAs: [
          "https://www.instagram.com/the_stage_1?knvt=eHBsNnp2bDVnZ2R",
          "https://www.instagram.com/hara_adventures?knvt=MWs2NmZibDBqajhudw==",
        ],
      },
      {
        "@type": "WebSite",
        "@id": "https://thestage1.com/#website",
        name: "THE STAGE 1 — Run For A Healthier Bengaluru",
        url: "https://thestage1.com",
        publisher: {
          "@id": "https://thestage1.com/#organization",
        },
      },
      {
        "@type": "SportsEvent",
        "@id": "https://thestage1.com/#event",
        name: `${EVENT_DETAILS.brandName} — ${EVENT_DETAILS.eventTitle}`,
        description:
          "Morning community marathon at MES Ground, Bengaluru with 5 KM Fun Run (INR 799) and 10 KM Timed Endurance Run (INR 999) including T-Shirt, Race Bib, Finisher Medal, Certificate, and Refreshments.",
        startDate: EVENT_DETAILS.eventIsoDate,
        eventStatus: "https://schema.org/EventScheduled",
        eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
        image: "https://thestage1.com/images/event-poster.jpg",
        url: "https://thestage1.com/register",
        location: {
          "@type": "Place",
          name: EVENT_DETAILS.venueName,
          address: {
            "@type": "PostalAddress",
            streetAddress: "MES Ground",
            addressLocality: "Bengaluru",
            addressRegion: "Karnataka",
            addressCountry: "IN",
          },
        },
        organizer: {
          "@id": "https://thestage1.com/#organization",
        },
        offers: [
          {
            "@type": "Offer",
            name: PACKAGES["5k"].label,
            price: PACKAGES["5k"].amountInr,
            priceCurrency: "INR",
            availability: "https://schema.org/InStock",
            url: "https://thestage1.com/register?category=5k",
          },
          {
            "@type": "Offer",
            name: PACKAGES["10k"].label,
            price: PACKAGES["10k"].amountInr,
            priceCurrency: "INR",
            availability: "https://schema.org/InStock",
            url: "https://thestage1.com/register?category=10k",
          },
        ],
      },
      {
        "@type": "FAQPage",
        "@id": "https://thestage1.com/#faq",
        mainEntity: faqs.map((faq) => ({
          "@type": "Question",
          name: faq.q,
          acceptedAnswer: {
            "@type": "Answer",
            text: faq.a,
          },
        })),
      },
    ],
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(graph) }}
    />
  );
}
