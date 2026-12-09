import { NextResponse } from "next/server";
import {
  applyVerifiedPaymentTransition,
  listPaymentAttempts,
  writeAdminAuditLog,
} from "@/lib/data/repository";
import { buildPhonePeBulkLinksCsv } from "@/lib/phonepe/csv";
import { requireAdminSession } from "@/lib/security/admin-guard";
import { getClientIp } from "@/lib/security/rate-limit";

export async function GET(request: Request) {
  const admin = await requireAdminSession();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const markGenerated = searchParams.get("markGenerated") === "1";

  const pendingAttempts = await listPaymentAttempts({
    status: "pending",
    limit: 2000,
  });

  const csv = buildPhonePeBulkLinksCsv(pendingAttempts);

  if (markGenerated && pendingAttempts.length > 0) {
    for (const attempt of pendingAttempts) {
      await applyVerifiedPaymentTransition({
        merchantReferenceId: attempt.merchant_reference_id,
        newStatus: "link_generated",
        metadata: { bulkCsvExportedAt: new Date().toISOString() },
      });
    }
  }

  await writeAdminAuditLog({
    adminUserId: admin.userId,
    adminEmail: admin.email,
    action: "EXPORT_PHONEPE_BULK_CSV",
    targetTable: "payment_attempts",
    targetId: "bulk_pending",
    newState: {
      exportedCount: pendingAttempts.length,
      markedLinkGenerated: markGenerated,
    },
    reason: "Exported pending registrations for PhonePe Bulk Payment Links upload",
    ipAddress: getClientIp(request.headers),
  });

  const stamp = new Date().toISOString().slice(0, 10);
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="phonepe-bulk-links-${stamp}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
