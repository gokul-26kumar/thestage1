import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/security/admin-guard";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { verifyStatusToken } from "@/lib/security/status-token";
import { ensureRacePassPdf, ensureRacePassPng } from "@/lib/race-pass/service";
import { INDIAN_PHONE_REGEX, normalizeIndianPhone } from "@/lib/validation/registration";

export async function GET(request: Request) {
  const clientIp = getClientIp(request.headers);
  const limit = checkRateLimit(`race-pass:${clientIp}`, 40, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many pass requests. Please wait briefly." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
    );
  }

  const { searchParams } = new URL(request.url);
  const ref = (searchParams.get("ref") || "").trim().toUpperCase();
  const token = (searchParams.get("token") || "").trim();
  const rawMobile = (searchParams.get("mobile") || "").trim();
  const mobile = rawMobile ? normalizeIndianPhone(rawMobile) : undefined;
  const format = (searchParams.get("format") || "png").toLowerCase();
  const download = searchParams.get("download") === "1";

  if (!/^TS1-[A-Z0-9]{6,12}$/.test(ref)) {
    return NextResponse.json({ error: "Invalid Registration ID." }, { status: 400 });
  }

  const validToken = token ? verifyStatusToken(ref, token) : false;
  const validMobile = Boolean(mobile && INDIAN_PHONE_REGEX.test(mobile));
  const admin = !validToken && !validMobile ? await requireAdminSession() : null;

  if (!validToken && !validMobile && !admin) {
    return NextResponse.json(
      { error: "Unauthorized. Provide your Registration ID and registered mobile number." },
      { status: 403 }
    );
  }

  const authParams = {
    registrationId: ref,
    mobile: validMobile ? mobile : undefined,
    validToken,
    isAdmin: Boolean(admin),
  };

  if (format === "pdf") {
    const outcome = await ensureRacePassPdf(authParams);
    if (!outcome.ok) {
      if (outcome.reason === "not_found") {
        return NextResponse.json({ error: "Registration not found." }, { status: 404 });
      }
      return NextResponse.json(
        {
          error: "Race Pass is only generated after successful payment verification.",
          paymentStatus: outcome.paymentStatus,
        },
        { status: 403 }
      );
    }

    return new NextResponse(new Uint8Array(outcome.pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${
          download ? "attachment" : "inline"
        }; filename="TheStage1-Race-Pass-${ref}.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  }

  const outcome = await ensureRacePassPng(authParams);
  if (!outcome.ok) {
    if (outcome.reason === "not_found") {
      return NextResponse.json({ error: "Registration not found." }, { status: 404 });
    }
    return NextResponse.json(
      {
        error: "Race Pass is only generated after successful payment verification.",
        paymentStatus: outcome.paymentStatus,
      },
      { status: 403 }
    );
  }

  return new NextResponse(new Uint8Array(outcome.pngBuffer), {
    status: 200,
    headers: {
      "Content-Type": "image/png",
      "Content-Disposition": `${
        download ? "attachment" : "inline"
      }; filename="TheStage1-Race-Pass-${ref}.png"`,
      "Cache-Control": "private, no-store",
    },
  });
}
