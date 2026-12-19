import { NextResponse } from "next/server";
import { buildEventReminderContent } from "@/lib/admin/communications";
import {
  listPaidParticipantsForReminders,
  updateAttemptMetadata,
  writeAdminAuditLog,
} from "@/lib/data/repository";
import {
  getAutomatedChannelConfigStatus,
  sendAutomatedEmail,
  sendAutomatedWhatsAppText,
} from "@/lib/notifications/dispatch";
import { requireAdminSession } from "@/lib/security/admin-guard";
import type { ReminderStage } from "@/lib/types";

function getIstDateIso(): string {
  // Format YYYY-MM-DD in Asia/Kolkata
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function resolveAutoStageFromIstDate(istDate: string): ReminderStage | null {
  // Event date: January 10, 2027 -> Reminders on Jan 8 (2 days before) & Jan 9 (1 day before)
  if (istDate === "2027-01-08") return "jan8";
  if (istDate === "2027-01-09") return "jan9";
  return null;
}

async function handleReminderCron(request: Request) {
  const configuredSecret = process.env.CRON_SECRET?.trim();
  const authHeader = request.headers.get("authorization") || "";
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();

  const hasValidCronSecret = Boolean(configuredSecret && token === configuredSecret);
  const admin = hasValidCronSecret ? null : await requireAdminSession();

  if (!hasValidCronSecret && !admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const istDate = getIstDateIso();
  const requestedStage = searchParams.get("stage");
  const dryRun = searchParams.get("dryRun") === "1";

  const stage: ReminderStage | null =
    requestedStage === "jan8" ||
    requestedStage === "jan9" ||
    requestedStage === "confirmation"
      ? requestedStage
      : resolveAutoStageFromIstDate(istDate);

  const channelStatus = getAutomatedChannelConfigStatus();

  if (!stage) {
    return NextResponse.json({
      ok: true,
      istDate,
      scheduledStage: null,
      message:
        "No reminder batch scheduled for today. Scheduled dispatch runs on 2027-01-08 (2 days before) and 2027-01-09 (1 day before) IST.",
      channelStatus,
    });
  }

  const allPaid = await listPaidParticipantsForReminders();
  const field =
    stage === "confirmation"
      ? "confirmationSentAt"
      : stage === "jan8"
      ? "reminderJan8SentAt"
      : "reminderJan9SentAt";

  const due = allPaid.filter((p) => !p[field]);

  if (dryRun || (!channelStatus.emailConfigured && !channelStatus.whatsappConfigured)) {
    return NextResponse.json({
      ok: true,
      dryRun,
      istDate,
      stage,
      totalPaid: allPaid.length,
      dueCount: due.length,
      channelStatus,
      message:
        !channelStatus.emailConfigured && !channelStatus.whatsappConfigured
          ? "Reminder targets identified; configure RESEND_API_KEY + REMINDER_FROM_EMAIL and/or WHATSAPP_ACCESS_TOKEN + WHATSAPP_PHONE_NUMBER_ID for automated background delivery, or send from Admin Dashboard."
          : "Dry run completed.",
    });
  }

  const nowIso = new Date().toISOString();
  let sentEmail = 0;
  let sentWhatsApp = 0;
  const errors: string[] = [];

  for (const item of due) {
    const content = buildEventReminderContent({
      stage,
      fullName: item.full_name,
      registrationId: item.registration_id,
      packageId: item.package,
      tshirtSize: item.tshirt_size,
      statusUrl: item.statusUrl,
      transactionId: item.transaction_id,
    });

    let anySent = false;
    if (channelStatus.emailConfigured && item.email) {
      const res = await sendAutomatedEmail({
        to: item.email,
        subject: content.emailSubject,
        text: content.emailBody,
      });
      if (res.ok) {
        sentEmail += 1;
        anySent = true;
      } else if (res.error) {
        errors.push(`${item.registration_id}: ${res.error}`);
      }
    }

    if (channelStatus.whatsappConfigured && (item.whatsapp || item.mobile)) {
      const res = await sendAutomatedWhatsAppText({
        toPhone: item.whatsapp || item.mobile,
        body: content.whatsappText,
      });
      if (res.ok) {
        sentWhatsApp += 1;
        anySent = true;
      } else if (res.error) {
        errors.push(`${item.registration_id}: ${res.error}`);
      }
    }

    if (anySent && item.merchant_reference_id) {
      await updateAttemptMetadata(item.merchant_reference_id, {
        [field]: nowIso,
        lastReminderChannel: "cron_automated",
        lastReminderStage: stage,
      });
    }
  }

  await writeAdminAuditLog({
    adminUserId: admin?.userId ?? "00000000-0000-0000-0000-000000000000",
    adminEmail: admin?.email ?? "cron-reminders@thestage1.com",
    action: `CRON_EVENT_REMINDER_${stage.toUpperCase()}`,
    targetTable: "payment_attempts",
    targetId: `${istDate}:${stage}`,
    newState: {
      istDate,
      stage,
      dueCount: due.length,
      sentEmail,
      sentWhatsApp,
      errorCount: errors.length,
    },
    reason: `Event reminder cron run for ${stage} (${istDate} IST)`,
  });

  return NextResponse.json({
    ok: true,
    istDate,
    stage,
    dueCount: due.length,
    sentEmail,
    sentWhatsApp,
    errors: errors.slice(0, 10),
    channelStatus,
  });
}

export async function POST(request: Request) {
  return handleReminderCron(request);
}

export async function GET(request: Request) {
  return handleReminderCron(request);
}
