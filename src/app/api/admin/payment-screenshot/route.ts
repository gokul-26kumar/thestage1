import { NextResponse } from "next/server";
import { getPaymentAttemptByMerchantRef } from "@/lib/data/repository";
import { readPaymentScreenshot } from "@/lib/qr-payment";
import { requireAdminSession } from "@/lib/security/admin-guard";

export async function GET(request: Request) {
  const admin = await requireAdminSession();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const merchantRef = (searchParams.get("merchantRef") || "").trim();
  if (!merchantRef) {
    return NextResponse.json({ error: "Missing merchantRef." }, { status: 400 });
  }

  const attempt = await getPaymentAttemptByMerchantRef(merchantRef);
  if (!attempt) {
    return NextResponse.json({ error: "Payment attempt not found." }, { status: 404 });
  }

  const screenshotPath =
    typeof attempt.raw_metadata?.paymentScreenshotPath === "string"
      ? attempt.raw_metadata.paymentScreenshotPath.trim()
      : "";

  if (!screenshotPath) {
    return NextResponse.json({ error: "No payment screenshot uploaded." }, { status: 404 });
  }

  const fileData = await readPaymentScreenshot(screenshotPath);
  if (!fileData) {
    return NextResponse.json({ error: "Screenshot file could not be loaded." }, { status: 404 });
  }

  const recordedMime =
    typeof attempt.raw_metadata?.paymentScreenshotMime === "string"
      ? attempt.raw_metadata.paymentScreenshotMime
      : fileData.mime;

  return new NextResponse(new Uint8Array(fileData.buffer), {
    status: 200,
    headers: {
      "Content-Type": recordedMime,
      "Cache-Control": "private, max-age=300",
    },
  });
}
