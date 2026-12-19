import { NextResponse } from "next/server";
import { z } from "zod";
import {
  buildMailtoUrl,
  buildRetryPaymentShareContent,
  buildSmsUrl,
  buildWhatsAppUrl,
} from "@/lib/admin/communications";
import { writeAdminAuditLog } from "@/lib/data/repository";
import {
  getAutomatedChannelConfigStatus,
  sendAutomatedEmail,
  sendAutomatedWhatsAppText,
} from "@/lib/notifications/dispatch";
import { ensureActiveRetryPaymentForRegistration } from "@/lib/payments/retry-order";
import { requireAdminSession } from "@/lib/security/admin-guard";
import { getClientIp } from "@/lib/security/rate-limit";

const shareLinkSchema = z.object({
  registrationId: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^TS1-[A-Z0-9]{6,12}$/, "Invalid Registration ID."),
  channel: z
    .enum(["whatsapp", "sms", "email", "copy", "auto_email", "auto_whatsapp"])
    .optional()
    .default("whatsapp"),
  forceNewAttempt: z.boolean().optional().default(false),
});

export async function POST(request: Request) {
  const admin = await requireAdminSession();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = shareLinkSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Provide a valid Registration ID." },
      { status: 400 }
    );
  }

  try {
    const prepared = await ensureActiveRetryPaymentForRegistration({
      registrationId: parsed.data.registrationId,
      forceNewAttempt: parsed.data.forceNewAttempt,
      sharedViaChannel: parsed.data.channel,
    });

    if (!prepared) {
      return NextResponse.json(
        { error: `Registration ${parsed.data.registrationId} was not found.` },
        { status: 404 }
      );
    }

    if (prepared.participant.payment_status === "paid") {
      return NextResponse.json(
        { error: "Participant has already paid and can download their Race Pass." },
        { status: 409 }
      );
    }

    const content = buildRetryPaymentShareContent({
      fullName: prepared.participant.full_name,
      registrationId: prepared.participant.registration_id,
      packageId: prepared.participant.package,
      amountPaise: prepared.participant.amount,
      statusUrl: prepared.statusUrl,
      paymentStatus: prepared.participant.payment_status,
    });

    const whatsappUrl = buildWhatsAppUrl(
      prepared.participant.whatsapp || prepared.participant.mobile,
      content.whatsappText
    );
    const smsUrl = buildSmsUrl(prepared.participant.mobile, content.smsText);
    const mailtoUrl = buildMailtoUrl(
      prepared.participant.email,
      content.emailSubject,
      content.emailBody
    );

    let autoSendResult: { sent: boolean; detail?: string } | null = null;
    if (parsed.data.channel === "auto_email") {
      const sent = await sendAutomatedEmail({
        to: prepared.participant.email,
        subject: content.emailSubject,
        text: content.emailBody,
      });
      autoSendResult = { sent: sent.ok, detail: sent.error };
    } else if (parsed.data.channel === "auto_whatsapp") {
      const sent = await sendAutomatedWhatsAppText({
        toPhone: prepared.participant.whatsapp || prepared.participant.mobile,
        body: content.whatsappText,
      });
      autoSendResult = { sent: sent.ok, detail: sent.error };
    }

    await writeAdminAuditLog({
      adminUserId: admin.userId,
      adminEmail: admin.email,
      action: "ADMIN_SHARE_PAYMENT_LINK",
      targetTable: "payment_attempts",
      targetId:
        prepared.attempt?.merchant_reference_id || prepared.participant.registration_id,
      previousState: { paymentStatus: prepared.participant.payment_status },
      newState: {
        channel: parsed.data.channel,
        checkoutCreated: prepared.checkoutCreated,
        merchantReferenceId: prepared.attempt?.merchant_reference_id ?? null,
        statusUrl: prepared.statusUrl,
      },
      reason: `Prepared retry payment link for ${prepared.participant.registration_id} via ${parsed.data.channel}`,
      ipAddress: getClientIp(request.headers),
    });

    return NextResponse.json({
      ok: true,
      registrationId: prepared.participant.registration_id,
      fullName: prepared.participant.full_name,
      mobile: prepared.participant.mobile,
      whatsapp: prepared.participant.whatsapp,
      email: prepared.participant.email,
      merchantReferenceId: prepared.attempt?.merchant_reference_id ?? "",
      paymentStatus: prepared.attempt?.payment_status ?? prepared.participant.payment_status,
      checkoutCreated: prepared.checkoutCreated,
      gatewayError: prepared.gatewayError ?? null,
      statusUrl: prepared.statusUrl,
      whatsappUrl,
      smsUrl,
      mailtoUrl,
      content,
      autoSendResult,
      channelStatus: getAutomatedChannelConfigStatus(),
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to prepare retry payment link.",
      },
      { status: 500 }
    );
  }
}
