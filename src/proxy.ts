import { NextRequest, NextResponse } from "next/server";

function parseAcceptQuality(acceptHeader: string, mimeType: string): number | null {
  const parts = acceptHeader.split(",").map((p) => p.trim().toLowerCase());
  for (const part of parts) {
    const [media, ...params] = part.split(";").map((s) => s.trim());
    if (media === mimeType) {
      let q = 1.0;
      for (const param of params) {
        if (param.startsWith("q=")) {
          const parsed = Number.parseFloat(param.slice(2));
          if (Number.isFinite(parsed)) q = parsed;
        }
      }
      return q;
    }
  }
  return null;
}

function prefersMarkdown(acceptHeader: string): boolean {
  const mdQuality = parseAcceptQuality(acceptHeader, "text/markdown");
  if (mdQuality === null || mdQuality <= 0) return false;

  const htmlQuality = parseAcceptQuality(acceptHeader, "text/html");
  if (htmlQuality === null) return true;

  if (mdQuality > htmlQuality) return true;
  if (mdQuality < htmlQuality) return false;

  // Tie-breaker when both have equal q-value: whichever appears first wins
  return acceptHeader.toLowerCase().indexOf("text/markdown") <
    acceptHeader.toLowerCase().indexOf("text/html");
}

export function proxy(request: NextRequest) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return NextResponse.next();
  }

  const accept = request.headers.get("accept") || "";
  if (prefersMarkdown(accept)) {
    const url = request.nextUrl.clone();
    url.pathname = "/api/markdown";
    url.searchParams.set("path", request.nextUrl.pathname);
    return NextResponse.rewrite(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/",
    "/about",
    "/venue",
    "/register",
    "/payment/status",
    "/contact",
    "/terms",
    "/privacy",
  ],
};
