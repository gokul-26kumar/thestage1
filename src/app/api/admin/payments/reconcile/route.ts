import { NextResponse } from "next/server";
import {
  applyVerifiedPaymentTransition,
  getPaymentAttemptByMerchantRef,
  writeAdminAuditLog,
} from "@/lib/data/repository";
import { parseReconciliationCsv } from "@/lib/phonepe/csv";
import { triggerRacePassForMerchantRef } from "@/lib/race-pass/service";
import { requireAdminSession } from "@/lib/security/admin-guard";
import { getClientIp } from "@/lib/security/rate-limit";
import { bulkReconcileSchema } from "@/lib/validation/admin";

export async function POST(request: Request) {
  const admin = await requireAdminSession();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { csvText?: string; previewOnly?: boolean; reason?: string; rows?: unknown[] };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  let rowsToProcess = body.rows;
  let parseErrors: string[] = [];

  if (typeof body.csvText === "string") {
    const parsedCsv = parseReconciliationCsv(body.csvText);
    parseErrors = parsedCsv.errors;
    rowsToProcess = parsedCsv.rows;
  }

  if (parseErrors.length > 0 && (!rowsToProcess || rowsToProcess.length === 0)) {
    return NextResponse.json({ error: parseErrors[0], errors: parseErrors }, { status: 400 });
  }

  const validated = bulkReconcileSchema.safeParse({
    rows: rowsToProcess,
    reason: body.reason || "PhonePe Bulk CSV reconciliation",
  });

  if (!validated.success) {
    return NextResponse.json(
      {
        error: "Reconciliation data validation failed.",
        details: validated.error.flatten(),
        errors: parseErrors,
      },
      { status: 400 }
    );
  }

  const preview = [];
  let updatedCount = 0;
  let skippedCount = 0;

  for (const row of validated.data.rows) {
    const existing = await getPaymentAttemptByMerchantRef(row.merchantReferenceId);
    if (!existing) {
      skippedCount += 1;
      preview.push({
        merchantReferenceId: row.merchantReferenceId,
        currentStatus: "not_found",
        newStatus: row.newStatus,
        willApply: false,
        reason: "Merchant reference ID not found",
      });
      continue;
    }

    const willApply =
      existing.payment_status !== "paid" || row.newStatus === "refunded";

    preview.push({
      merchantReferenceId: row.merchantReferenceId,
      currentStatus: existing.payment_status,
      newStatus: row.newStatus,
      transactionId: row.transactionId || existing.transaction_id || "",
      willApply,
      reason: willApply ? "Ready to update" : "Already Paid (protected from downgrade)",
    });

    if (!body.previewOnly && willApply) {
      await applyVerifiedPaymentTransition({
        merchantReferenceId: row.merchantReferenceId,
        newStatus: row.newStatus,
        providerOrderId: row.providerOrderId || null,
        transactionId: row.transactionId || null,
        paymentLink: row.paymentLink || null,
        metadata: {
          reconciledBy: admin.email,
          reconciledAt: new Date().toISOString(),
          note: row.note || validated.data.reason,
        },
      });
      if (row.newStatus === "paid") {
        await triggerRacePassForMerchantRef(row.merchantReferenceId);
      }
      updatedCount += 1;
    }
  }

  if (!body.previewOnly && updatedCount > 0) {
    await writeAdminAuditLog({
      adminUserId: admin.userId,
      adminEmail: admin.email,
      action: "BULK_RECONCILE_PAYMENTS",
      targetTable: "payment_attempts",
      targetId: "bulk_csv",
      newState: { updatedCount, skippedCount, parseErrorsCount: parseErrors.length },
      reason: validated.data.reason,
      ipAddress: getClientIp(request.headers),
    });
  }

  return NextResponse.json({
    previewOnly: Boolean(body.previewOnly),
    updatedCount,
    skippedCount,
    parseErrors,
    preview,
  });
}
