import { NextResponse } from "next/server";
import { z } from "zod";
import { EVENT_DETAILS } from "@/lib/constants";
import { buildEventReminderContent } from "@/lib/admin/communications";
import {
  listPaidParticipantsForReminders,
  updateAttemptMetadata,
  writeAdminAuditLog,
} from "@/lib/data/repository";
import {
  getAutomatedChannelConfigStatus,
  isEmailRateLimitError,
  sendAutomatedEmail,
  sendAutomatedWhatsAppText,
} from "@/lib/notifications/dispatch";
import { dispatchPaidRacePassEmailByRegId } from "@/lib/notifications/race-pass-email";
import { ensureRacePassPng } from "@/lib/race-pass/service";
import { requireAdminSession } from "@/lib/security/admin-guard";
import { getClientIp } from "@/lib/security/rate-limit";
import type { ReminderStage } from "@/lib/types";

const reminderActionSchema = z.object({
  action: z.enum(["mark_sent", "auto_send"]).default("mark_sent"),
  stage: z.enum(["confirmation", "jan8", "jan9"]),
  registrationIds: z.array(z.string().trim().toUpperCase()).optional().default([]),
  channel: z.string().trim().max(40).optional().default("manual_whatsapp_email"),
});

function stageFieldName(stage: ReminderStage) {
  if (stage === "confirmation") return "confirmationSentAt";
  if (stage === "jan8") return "reminderJan8SentAt";
  return "reminderJan9SentAt";
}

function escapeCsvCell(value: string): string {
  const safe = value.replace(/"/g, '""');
  return `"${safe}"`;
}

export async function GET(request: Request) {
  const admin = await requireAdminSession();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const items = await listPaidParticipantsForReminders();
    const { searchParams } = new URL(request.url);

    if (searchParams.get("format") === "csv") {
      const headers = [
        "Registration ID",
        "Full Name",
        "Mobile",
        "WhatsApp",
        "Email",
        "Category",
        "T-Shirt",
        "Source",
        "Txn / Receipt Ref",
        "Confirmation Sent At",
        "Jan 8 Reminder Sent At",
        "Jan 9 Reminder Sent At",
        "Race Pass URL",
      ];
      const lines = [
        headers.map(escapeCsvCell).join(","),
        ...items.map((item) =>
          [
            item.registration_id,
            item.full_name,
            item.mobile,
            item.whatsapp,
            item.email,
            item.package.toUpperCase(),
            item.tshirt_size,
            item.source,
            item.transaction_id || "",
            item.confirmationSentAt || "",
            item.reminderJan8SentAt || "",
            item.reminderJan9SentAt || "",
            item.statusUrl,
          ]
            .map(escapeCsvCell)
            .join(",")
        ),
      ];
      return new NextResponse(lines.join("\n"), {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="thestage1-paid-reminders-${new Date()
            .toISOString()
            .slice(0, 10)}.csv"`,
          "Cache-Control": "no-store",
        },
      });
    }

    const summary = {
      totalPaid: items.length,
      confirmSent: items.filter((i) => Boolean(i.confirmationSentAt)).length,
      jan8Sent: items.filter((i) => Boolean(i.reminderJan8SentAt)).length,
      jan9Sent: items.filter((i) => Boolean(i.reminderJan9SentAt)).length,
    };

    return NextResponse.json({
      items,
      summary,
      channelStatus: getAutomatedChannelConfigStatus(),
      eventDate: EVENT_DETAILS.eventDateLabel,
      jan8Label: "January 8, 2027 (2 days before)",
      jan9Label: "January 9, 2027 (1 day before)",
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to load paid participant reminders.",
      },
      { status: 500 }
    );
  }
}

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

  const parsed = reminderActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid reminder update payload." },
      { status: 400 }
    );
  }

  try {
    const allPaid = await listPaidParticipantsForReminders();
    const targetIds = new Set(parsed.data.registrationIds);
    const field = stageFieldName(parsed.data.stage);
    const nowIso = new Date().toISOString();

    const targets = allPaid.filter((item) => {
      if (targetIds.size > 0) return targetIds.has(item.registration_id.toUpperCase());
      return !item[field];
    });

    if (parsed.data.action === "mark_sent") {
      let updatedCount = 0;
      for (const item of targets) {
        if (!item.merchant_reference_id) continue;
        await updateAttemptMetadata(item.merchant_reference_id, {
          [field]: nowIso,
          lastReminderChannel: parsed.data.channel,
          lastReminderStage: parsed.data.stage,
        });
        updatedCount += 1;
      }

      await writeAdminAuditLog({
        adminUserId: admin.userId,
        adminEmail: admin.email,
        action: `ADMIN_REMINDER_MARK_${parsed.data.stage.toUpperCase()}`,
        targetTable: "payment_attempts",
        targetId: `${parsed.data.stage}:${updatedCount}_runners`,
        newState: {
          stage: parsed.data.stage,
          channel: parsed.data.channel,
          updatedCount,
        },
        reason: `Marked ${parsed.data.stage} notification sent for ${updatedCount} paid participant(s)`,
        ipAddress: getClientIp(request.headers),
      });

      return NextResponse.json({ ok: true, updatedCount });
    }

    // auto_send via configured SMTP (support@thestage1.com) / Resend Email and/or WhatsApp Cloud API
    const channelStatus = getAutomatedChannelConfigStatus();
    if (!channelStatus.emailConfigured && !channelStatus.whatsappConfigured) {
      return NextResponse.json(
        {
          error:
            "Automated email/WhatsApp is not active yet. Set SMTP_PASS for support@thestage1.com (Hostinger SMTP) or RESEND_API_KEY in environment variables, or use the 1-click Mail / WhatsApp buttons below.",
          channelStatus,
        },
        { status: 400 }
      );
    }

    let sentEmail = 0;
    let sentWhatsApp = 0;
    let emailRateLimited = false;
    const errors: string[] = [];

    for (const item of targets) {
      const content = buildEventReminderContent({
        stage: parsed.data.stage,
        fullName: item.full_name,
        registrationId: item.registration_id,
        packageId: item.package,
        tshirtSize: item.tshirt_size,
        statusUrl: item.statusUrl,
        transactionId: item.transaction_id,
      });

      let anySucceeded = false;

      if (channelStatus.emailConfigured && item.email && !emailRateLimited) {
        if (parsed.data.stage === "confirmation") {
          const passOutcome = await ensureRacePassPng({
            registrationId: item.registration_id,
            isAdmin: true,
          });
          if (passOutcome.ok) {
            const passEmailRes = await dispatchPaidRacePassEmailByRegId({
              registrationId: item.registration_id,
              pngBuffer: passOutcome.pngBuffer,
              forceResend: true,
            });
            if (passEmailRes.sent) {
              sentEmail += 1;
              anySucceeded = true;
            } else if (passEmailRes.reason) {
              errors.push(`${item.registration_id} (Race Pass Email): ${passEmailRes.reason}`);
              if (isEmailRateLimitError(passEmailRes.reason)) {
                emailRateLimited = true;
              }
            }
          } else {
            errors.push(`${item.registration_id}: Race Pass could not be generated.`);
          }
        } else {
          const res = await sendAutomatedEmail({
            to: item.email,
            subject: content.emailSubject,
            text: content.emailBody,
          });
          if (res.ok) {
            sentEmail += 1;
            anySucceeded = true;
          } else if (res.error) {
            errors.push(`${item.registration_id} (Email): ${res.error}`);
            if (isEmailRateLimitError(res.error)) {
              emailRateLimited = true;
            }
          }
        }
      }

      if (channelStatus.whatsappConfigured && (item.whatsapp || item.mobile)) {
        const res = await sendAutomatedWhatsAppText({
          toPhone: item.whatsapp || item.mobile,
          body: content.whatsappText,
        });
        if (res.ok) {
          sentWhatsApp += 1;
          anySucceeded = true;
        } else if (res.error) {
          errors.push(`${item.registration_id} (WhatsApp): ${res.error}`);
        }
      }

      if (anySucceeded && item.merchant_reference_id) {
        await updateAttemptMetadata(item.merchant_reference_id, {
          [field]: nowIso,
          lastReminderChannel: "automated_api",
          lastReminderStage: parsed.data.stage,
        });
      }
    }

    await writeAdminAuditLog({
      adminUserId: admin.userId,
      adminEmail: admin.email,
      action: `ADMIN_REMINDER_AUTO_${parsed.data.stage.toUpperCase()}`,
      targetTable: "payment_attempts",
      targetId: parsed.data.stage,
      newState: {
        targeted: targets.length,
        sentEmail,
        sentWhatsApp,
        errorCount: errors.length,
      },
      reason: `Automated ${parsed.data.stage} reminder batch triggered by admin`,
      ipAddress: getClientIp(request.headers),
    });

    return NextResponse.json({
      ok: true,
      targeted: targets.length,
      sentEmail,
      sentWhatsApp,
      rateLimited: emailRateLimited,
      errors: errors.slice(0, 10),
      channelStatus,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to process event reminders.",
      },
      { status: 500 }
    );
  }
}
