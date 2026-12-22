import { NextResponse } from "next/server";
import {
  DuplicateUtrError,
  RegistrationNotFoundError,
  submitQrPaymentUtr,
  ValidationRuleError,
} from "@/lib/data/repository";
import { qrUtrSubmissionSchema, savePaymentScreenshot } from "@/lib/qr-payment";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { stripDangerousKeys } from "@/lib/security/prototype-guard";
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

  const contentType = (request.headers.get("content-type") || "").toLowerCase();
  let rawFields: Record<string, unknown> = {};
  let screenshotFile: File | null = null;

  if (contentType.includes("multipart/form-data")) {
    try {
      const formData = await request.formData();
      rawFields = {
        registrationId: String(formData.get("registrationId") ?? ""),
        mobile: formData.get("mobile") ? String(formData.get("mobile")) : undefined,
        token: formData.get("token") ? String(formData.get("token")) : undefined,
        packageId: String(formData.get("packageId") ?? ""),
        paidAmountInr: String(formData.get("paidAmountInr") ?? ""),
        utr: String(formData.get("utr") ?? ""),
      };
      const fileEntry = formData.get("screenshot");
      if (fileEntry instanceof File && fileEntry.size > 0) {
        screenshotFile = fileEntry;
      }
    } catch {
      return NextResponse.json({ error: "Invalid form upload payload." }, { status: 400 });
    }
  } else {
    try {
      rawFields = stripDangerousKeys((await request.json()) as Record<string, unknown>);
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
    }
  }

  const parsed = qrUtrSubmissionSchema.safeParse(rawFields);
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

  if (contentType.includes("multipart/form-data") && !screenshotFile) {
    return NextResponse.json(
      { error: "Please upload a screenshot of your completed UPI payment." },
      { status: 400 }
    );
  }

  let savedProof: { path: string; mime: string } | null = null;
  if (screenshotFile) {
    try {
      savedProof = await savePaymentScreenshot({
        file: screenshotFile,
        registrationId: parsed.data.registrationId,
        merchantReferenceId: `${parsed.data.registrationId}-${parsed.data.utr}`,
      });
    } catch (err) {
      return NextResponse.json(
        {
          error:
            err instanceof Error
              ? err.message
              : "Unable to upload payment screenshot.",
        },
        { status: 400 }
      );
    }
  }

  try {
    const registration = await submitQrPaymentUtr({
      registrationId: parsed.data.registrationId,
      mobile: parsed.data.mobile,
      validToken,
      packageId: parsed.data.packageId,
      paidAmountInr: parsed.data.paidAmountInr,
      utr: parsed.data.utr,
      paymentScreenshotPath: savedProof?.path ?? null,
      paymentScreenshotMime: savedProof?.mime ?? null,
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
