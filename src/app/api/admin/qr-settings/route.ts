import { NextResponse } from "next/server";
import { writeAdminAuditLog } from "@/lib/data/repository";
import { getQrPaymentConfig, saveQrPaymentConfig } from "@/lib/qr-payment";
import { requireAdminSession } from "@/lib/security/admin-guard";
import { getClientIp } from "@/lib/security/rate-limit";

export async function GET() {
  const admin = await requireAdminSession();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const config = await getQrPaymentConfig();
    return NextResponse.json({ config });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load QR settings." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const admin = await requireAdminSession();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const previous = await getQrPaymentConfig();
    const formData = await request.formData();

    const qr5kEntry = formData.get("qr5k");
    const qr10kEntry = formData.get("qr10k");
    const qr5kFile = qr5kEntry instanceof File && qr5kEntry.size > 0 ? qr5kEntry : null;
    const qr10kFile = qr10kEntry instanceof File && qr10kEntry.size > 0 ? qr10kEntry : null;

    const clear5k = formData.get("clear5k") === "true";
    const clear10k = formData.get("clear10k") === "true";
    const sameQrForBoth = formData.get("sameQrForBoth") === "true";
    const upiIdRaw = formData.get("upiId");
    const payeeNameRaw = formData.get("payeeName");

    const updated = await saveQrPaymentConfig({
      qr5kFile,
      qr10kFile,
      clear5k,
      clear10k,
      sameQrForBoth,
      upiId: typeof upiIdRaw === "string" ? upiIdRaw : undefined,
      payeeName: typeof payeeNameRaw === "string" ? payeeNameRaw : undefined,
    });

    await writeAdminAuditLog({
      adminUserId: admin.userId,
      adminEmail: admin.email,
      action: "UPDATE_QR_PAYMENT_CONFIG",
      targetTable: "payment_assets",
      targetId: "qr-config",
      previousState: {
        hasQr5k: Boolean(previous.qr5kUrl),
        hasQr10k: Boolean(previous.qr10kUrl),
        upiId: previous.upiId,
        sameQrForBoth: previous.sameQrForBoth,
      },
      newState: {
        hasQr5k: Boolean(updated.qr5kUrl),
        hasQr10k: Boolean(updated.qr10kUrl),
        upiId: updated.upiId,
        sameQrForBoth: updated.sameQrForBoth,
      },
      reason: "Updated payment QR code(s) for 5 KM (₹799) and 10 KM (₹999) packages",
      ipAddress: getClientIp(request.headers),
    });

    return NextResponse.json({ ok: true, config: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save QR settings." },
      { status: 400 }
    );
  }
}
