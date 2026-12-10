import { NextResponse } from "next/server";
import {
  DuplicateUtrError,
  RegistrationNotFoundError,
  submitQrPaymentUtr,
  ValidationRuleError,
} from "@/lib/data/repository";
import { qrUtrSubmissionSchema } from "@/lib/qr-payment";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { verifyStatusToken } from "@/lib/security/status-token";

export async function POST(request: Request) {
  const clientIp = getClientIp(request.headers);
  const limit = checkRateLimit(`utr:${clientIp}`, 20, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many payment verification attempts. Please wait a minute." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = qrUtrSubmissionSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message;
    return NextResponse.json(
      {
        error: firstIssue || "Please enter a valid UTR reference and matching package fee.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const validToken = parsed.data.token
    ? verifyStatusToken(parsed.data.registrationId, parsed.data.token)
    : false;

  if (!validToken && !parsed.data.mobile) {
    return NextResponse.json(
      { error: "Session token is invalid. Please verify using your registered 10-digit mobile number." },
      { status: 403 }
    );
  }

  try {
    const registration = await submitQrPaymentUtr({
      registrationId: parsed.data.registrationId,
      mobile: parsed.data.mobile,
      validToken,
      packageId: parsed.data.packageId,
      paidAmountInr: parsed.data.paidAmountInr,
      utr: parsed.data.utr,
    });

    return NextResponse.json({ ok: true, registration });
  } catch (err) {
    if (err instanceof DuplicateUtrError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    if (err instanceof RegistrationNotFoundError) {
      return NextResponse.json({ error: err.message }, { status: 404 });
    }
    if (err instanceof ValidationRuleError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unable to record UTR payment reference." },
      { status: 500 }
    );
  }
}
