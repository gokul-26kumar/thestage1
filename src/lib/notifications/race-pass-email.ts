import { EVENT_DETAILS, formatInrFromPaise, PACKAGES } from "@/lib/constants";
import {
  getParticipantWithLatestAttemptByRegId,
  updateAttemptMetadata,
} from "@/lib/data/repository";
import { getAppUrl } from "@/lib/env";
import {
  getAutomatedChannelConfigStatus,
  sendAutomatedEmail,
} from "@/lib/notifications/dispatch";
import { renderRacePassPdfBuffer } from "@/lib/race-pass/pdf";
import { createStatusToken } from "@/lib/security/status-token";
import type { ParticipantRecord, PaymentAttemptRecord } from "@/lib/types";

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function buildFormalRacePassEmail(params: {
  participant: ParticipantRecord;
  transactionId?: string | null;
  statusUrl: string;
}): { subject: string; text: string; html: string } {
  const { participant, transactionId, statusUrl } = params;
  const pkg = PACKAGES[participant.package];
  const categoryName =
    participant.package === "10k" ? "10 KM Fitness Run" : "5 KM Fitness Run";
  const amountPaid = formatInrFromPaise(participant.amount);
  const txnDisplay = transactionId?.trim() || "Verified Online / Cash Payment";

  const subject = `Official Registration Confirmation & Race Pass – ${participant.registration_id} | ${EVENT_DETAILS.brandName}`;

  const text = [
    `Dear ${participant.full_name},`,
    "",
    `Greetings from ${EVENT_DETAILS.brandName}.`,
    "",
    `We are pleased to formally confirm that your registration and payment for ${EVENT_DETAILS.brandName} – ${EVENT_DETAILS.eventTitle} have been successfully verified.`,
    "",
    "OFFICIAL REGISTRATION & PASS SUMMARY",
    "--------------------------------------------------",
    `Participant Name   : ${participant.full_name}`,
    `Registration ID    : ${participant.registration_id}`,
    `Race Category      : ${categoryName} (${pkg.distanceTag})`,
    `T-Shirt Size       : ${participant.tshirt_size}`,
    `Fee Paid           : ${amountPaid}`,
    `Payment Reference  : ${txnDisplay}`,
    `Payment Status     : PAID / CONFIRMED`,
    "",
    "EVENT SCHEDULE & REPORTING DETAILS",
    "--------------------------------------------------",
    `Event Date         : ${EVENT_DETAILS.eventDateLabel}`,
    `Venue              : ${EVENT_DETAILS.venueFull}`,
    `Gates & Kit Desk   : 5:15 AM IST (Bib & Dry-Fit T-Shirt collection)`,
    `Flag-Off Timing    : 6:00 AM IST`,
    `Runner Benefits    : ${EVENT_DETAILS.inclusions}`,
    "",
    "YOUR OFFICIAL RACE PASS",
    "--------------------------------------------------",
    `Your personalized Official Runner Pass is attached to this email in both PNG image and PDF formats. You may also view or download it anytime at:`,
    statusUrl,
    "",
    "Please keep a digital or printed copy of your Race Pass along with a valid government photo ID during check-in at MES Ground on race morning.",
    "",
    "For any assistance, please reply to support@thestage1.com or contact Event Organiser Akshay Kumar at +91-8892678200.",
    "",
    "Warm regards,",
    `${EVENT_DETAILS.brandName} Organising Committee`,
    `${EVENT_DETAILS.eventTitle}`,
    "support@thestage1.com | https://thestage1.com",
  ].join("\n");

  const safeName = escapeHtml(participant.full_name);
  const safeRegId = escapeHtml(participant.registration_id);
  const safeCategory = escapeHtml(categoryName);
  const safeTshirt = escapeHtml(participant.tshirt_size);
  const safeAmount = escapeHtml(amountPaid);
  const safeTxn = escapeHtml(txnDisplay);
  const safeUrl = escapeHtml(statusUrl);

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#0c2d48;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f1f5f9;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;background-color:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #bae6fd;">
          <tr>
            <td style="background-color:#0c2d48;padding:24px 28px;color:#ffffff;">
              <p style="margin:0;font-size:11px;font-weight:700;letter-spacing:1.8px;text-transform:uppercase;color:#38bdf8;">
                THE STAGE 1 • OFFICIAL CONFIRMATION
              </p>
              <h1 style="margin:8px 0 0 0;font-size:22px;line-height:1.3;font-weight:800;color:#ffffff;">
                ${escapeHtml(EVENT_DETAILS.eventTitle)}
              </h1>
            </td>
          </tr>

          <tr>
            <td style="padding:26px 28px;font-size:14px;line-height:1.6;color:#334155;">
              <p style="margin:0 0 14px 0;color:#0c2d48;font-weight:700;">
                Dear ${safeName},
              </p>
              <p style="margin:0 0 16px 0;">
                Greetings from <strong>${escapeHtml(EVENT_DETAILS.brandName)}</strong>. We are pleased to formally confirm that your registration and payment for <strong>${escapeHtml(EVENT_DETAILS.eventTitle)}</strong> have been verified successfully.
              </p>
              <p style="margin:0 0 20px 0;">
                Your personalized <strong>Official Runner Pass</strong> is attached to this email in both <strong>PNG</strong> and <strong>PDF</strong> formats.
              </p>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f0f9ff;border:1px solid #bae6fd;border-radius:12px;margin-bottom:20px;">
                <tr>
                  <td style="padding:16px 18px;">
                    <p style="margin:0 0 10px 0;font-size:11px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:#0c2d48;">
                      Registration &amp; Pass Details
                    </p>
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="4" style="font-size:13px;color:#0c2d48;">
                      <tr>
                        <td width="42%" style="color:#475569;">Registration ID</td>
                        <td style="font-family:monospace;font-weight:700;">${safeRegId}</td>
                      </tr>
                      <tr>
                        <td style="color:#475569;">Participant Name</td>
                        <td style="font-weight:700;">${safeName}</td>
                      </tr>
                      <tr>
                        <td style="color:#475569;">Race Category</td>
                        <td style="font-weight:700;">${safeCategory}</td>
                      </tr>
                      <tr>
                        <td style="color:#475569;">T-Shirt Size</td>
                        <td style="font-weight:700;">${safeTshirt}</td>
                      </tr>
                      <tr>
                        <td style="color:#475569;">Amount Paid</td>
                        <td style="font-weight:700;">${safeAmount} (PAID / CONFIRMED)</td>
                      </tr>
                      <tr>
                        <td style="color:#475569;">Payment Reference</td>
                        <td style="font-family:monospace;">${safeTxn}</td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;margin-bottom:22px;">
                <tr>
                  <td style="padding:14px 18px;font-size:13px;color:#334155;">
                    <p style="margin:0 0 8px 0;font-size:11px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:#0c2d48;">
                      Event Schedule &amp; Inclusions
                    </p>
                    <p style="margin:0 0 4px 0;"><strong>Date:</strong> ${escapeHtml(EVENT_DETAILS.eventDateLabel)}</p>
                    <p style="margin:0 0 4px 0;"><strong>Venue:</strong> ${escapeHtml(EVENT_DETAILS.venueFull)}</p>
                    <p style="margin:0 0 4px 0;"><strong>Reporting &amp; Kit Desk:</strong> 5:15 AM IST | <strong>Flag-Off:</strong> 6:00 AM IST</p>
                    <p style="margin:0;"><strong>Included Kit:</strong> ${escapeHtml(EVENT_DETAILS.inclusions)}</p>
                  </td>
                </tr>
              </table>

              <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 0 22px 0;">
                <tr>
                  <td style="background-color:#ff5722;border-radius:10px;">
                    <a href="${safeUrl}" style="display:inline-block;padding:12px 22px;font-size:13px;font-weight:700;color:#ffffff;text-decoration:none;">
                      View &amp; Download Official Race Pass Online
                    </a>
                  </td>
                </tr>
              </table>

              <p style="margin:0 0 12px 0;font-size:13px;color:#475569;">
                Please present your digital or printed Race Pass along with a valid photo ID at the MES Ground check-in desk on race morning.
              </p>
              <p style="margin:0;font-size:13px;color:#0c2d48;">
                Warm regards,<br />
                <strong>${escapeHtml(EVENT_DETAILS.brandName)} Organising Committee</strong><br />
                Support Email: <a href="mailto:support@thestage1.com" style="color:#0284c7;">support@thestage1.com</a> • Helpline: +91-${escapeHtml(EVENT_DETAILS.organiser.mobile)}
              </p>
            </td>
          </tr>

          <tr>
            <td style="background-color:#0c2d48;padding:14px 28px;font-size:11px;color:#cbd5e1;text-align:center;">
              ${escapeHtml(EVENT_DETAILS.brandName)} • ${escapeHtml(EVENT_DETAILS.venueFull)} • https://thestage1.com
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return { subject, text, html };
}

export async function dispatchPaidRacePassConfirmationEmail(params: {
  participant: ParticipantRecord;
  attempt: PaymentAttemptRecord | null;
  pngBuffer: Buffer;
  forceResend?: boolean;
}): Promise<{ sent: boolean; skipped?: boolean; reason?: string }> {
  if (params.participant.payment_status !== "paid") {
    return { sent: false, skipped: true, reason: "Participant is not marked paid." };
  }

  const emailTo = params.participant.email?.trim();
  if (!emailTo) {
    return { sent: false, skipped: true, reason: "Participant email missing." };
  }

  const channelStatus = getAutomatedChannelConfigStatus();
  if (!channelStatus.emailConfigured) {
    return { sent: false, skipped: true, reason: "Email transport not configured." };
  }

  const rawMeta = params.attempt?.raw_metadata ?? {};
  if (!params.forceResend && typeof rawMeta.confirmationEmailSentAt === "string") {
    return { sent: false, skipped: true, reason: "Confirmation email already sent." };
  }

  try {
    const token = createStatusToken(params.participant.registration_id);
    const statusUrl = `${getAppUrl()}/payment/status?ref=${encodeURIComponent(
      params.participant.registration_id
    )}&token=${encodeURIComponent(token)}`;

    const pdfBuffer = await renderRacePassPdfBuffer(
      params.pngBuffer,
      params.participant.registration_id,
      params.participant.full_name
    );

    const emailContent = buildFormalRacePassEmail({
      participant: params.participant,
      transactionId: params.attempt?.transaction_id ?? null,
      statusUrl,
    });

    const result = await sendAutomatedEmail({
      to: emailTo,
      subject: emailContent.subject,
      text: emailContent.text,
      html: emailContent.html,
      replyTo: "support@thestage1.com",
      attachments: [
        {
          filename: `TheStage1-Race-Pass-${params.participant.registration_id}.png`,
          content: params.pngBuffer,
          contentType: "image/png",
        },
        {
          filename: `TheStage1-Race-Pass-${params.participant.registration_id}.pdf`,
          content: pdfBuffer,
          contentType: "application/pdf",
        },
      ],
    });

    if (!result.ok) {
      return { sent: false, skipped: result.skipped, reason: result.error };
    }

    if (params.attempt?.merchant_reference_id) {
      const nowIso = new Date().toISOString();
      await updateAttemptMetadata(params.attempt.merchant_reference_id, {
        confirmationSentAt:
          typeof rawMeta.confirmationSentAt === "string"
            ? rawMeta.confirmationSentAt
            : nowIso,
        confirmationEmailSentAt: nowIso,
        confirmationEmailRecipient: emailTo,
        lastReminderChannel: result.provider || "smtp",
      });
    }

    return { sent: true };
  } catch (err) {
    return {
      sent: false,
      reason: err instanceof Error ? err.message : "Failed sending Race Pass email.",
    };
  }
}

export async function dispatchPaidRacePassEmailByRegId(params: {
  registrationId: string;
  pngBuffer: Buffer;
  forceResend?: boolean;
}): Promise<{ sent: boolean; skipped?: boolean; reason?: string }> {
  const record = await getParticipantWithLatestAttemptByRegId(params.registrationId);
  if (!record) {
    return { sent: false, skipped: true, reason: "Registration not found." };
  }

  return dispatchPaidRacePassConfirmationEmail({
    participant: record.participant,
    attempt: record.latestAttempt,
    pngBuffer: params.pngBuffer,
    forceResend: params.forceResend,
  });
}
