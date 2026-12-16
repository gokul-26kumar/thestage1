import { NextResponse } from "next/server";

const ROBOTS_BODY = `User-agent: *
Allow: /
Disallow: /admin/
Disallow: /api/admin/
Content-Signal: search=yes, ai-input=yes, ai-train=no

Sitemap: https://thestage1.com/sitemap.xml
`;

export function GET() {
  return new NextResponse(ROBOTS_BODY, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
