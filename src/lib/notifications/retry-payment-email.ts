import { EVENT_DETAILS, formatInrFromPaise, PACKAGES } from "@/lib/constants";
import { updateAttemptMetadata } from "@/lib/data/repository";
import {
  getAutomatedChannelConfigStatus,
  sendAutomatedEmail,
} from "@/lib/notifications/dispatch";
import { escapeHtml } from "@/lib/notifications/race-pass-email";
import type { ParticipantRecord, PaymentAttemptRecord } from "@/lib/types";

export function buildFormalRetryPaymentEmail(params: {
  participant: ParticipantRecord;
  statusUrl: string;
  paymentStatus: string;
}): { subject: string; text: string; html: string } {
  const { participant, statusUrl, paymentStatus } = params;
  const pkg = PACKAGES[participant.package];
  const categoryName =
    participant.package === "10k" ? "10 KM Fitness Run" : "5 KM Fitness Run";
  const amountText = formatInrFromPaise(participant.amount);
  const statusReason =
    paymentStatus === "failed"
      ? "your previous payment attempt did not complete"
      : paymentStatus === "expired"
      ? "your earlier checkout session expired"
      : "your registration payment is currently pending";

  const subject = `Action Required: Complete Your ${EVENT_DETAILS.brandName} Registration Payment (${participant.registration_id})`;

  const text = [
    `Dear ${participant.full_name},`,
    "",
    `Greetings from ${EVENT_DETAILS.brandName}.`,
    "",
    `Thank you for registering for ${EVENT_DETAILS.brandName} – ${EVENT_DETAILS.eventTitle}. We noticed that ${statusReason}. Your slot details are still saved and waiting for payment completion.`,
    "",
    "REGISTRATION SUMMARY",
    "--------------------------------------------------",
    `Participant Name   : ${participant.full_name}`,
    `Registration ID    : ${participant.registration_id}`,
    `Race Category      : ${categoryName} (${pkg.distanceTag})`,
    `T-Shirt Size       : ${participant.tshirt_size}`,
    `Payable Fee        : ${amountText}`,
    "",
    "COMPLETE YOUR PAYMENT SECURELY",
    "--------------------------------------------------",
    `Use your official personalized payment link below to complete payment via Cashfree Checkout and unlock your Official Runner Pass immediately:`,
    statusUrl,
    "",
    "EVENT DETAILS",
    "--------------------------------------------------",
    `Event Date         : ${EVENT_DETAILS.eventDateLabel} (Gates 5:15 AM IST | Flag-Off 6:00 AM IST)`,
    `Venue              : ${EVENT_DETAILS.venueFull}`,
    `Included Benefits  : ${EVENT_DETAILS.inclusions}`,
    "",
    `If you have already completed payment or need any help, reply directly to support@thestage1.com or contact Event Organiser ${EVENT_DETAILS.organiser.name} at +91-${EVENT_DETAILS.organiser.mobile}.`,
    "",
    "Warm regards,",
    `${EVENT_DETAILS.brandName} Organising Committee`,
    `support@thestage1.com | https://thestage1.com`,
  ].join("\n");

  const safeName = escapeHtml(participant.full_name);
  const safeRegId = escapeHtml(participant.registration_id);
  const safeCategory = escapeHtml(categoryName);
  const safeTshirt = escapeHtml(participant.tshirt_size);
  const safeAmount = escapeHtml(amountText);
  const safeUrl = escapeHtml(statusUrl);
  const safeReason = escapeHtml(statusReason);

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
                THE STAGE 1 • PAYMENT LINK &amp; SLOT CONFIRMATION
              </p>
              <h1 style="margin:8px 0 0 0;font-size:21px;line-height:1.3;font-weight:800;color:#ffffff;">
                Complete Your ${escapeHtml(EVENT_DETAILS.eventTitle)} Registration
              </h1>
            </td>
          </tr>

          <tr>
            <td style="padding:26px 28px;font-size:14px;line-height:1.6;color:#334155;">
              <p style="margin:0 0 14px 0;color:#0c2d48;font-weight:700;">
                Dear ${safeName},
              </p>
              <p style="margin:0 0 16px 0;">
                Greetings from <strong>${escapeHtml(EVENT_DETAILS.brandName)}</strong>. We noticed that ${safeReason} for your registration below.
              </p>
              <p style="margin:0 0 20px 0;">
                Please use your official personalized payment link below to complete your fee safely and receive your <strong>Official Runner Pass</strong> by email automatically.
              </p>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f0f9ff;border:1px solid #bae6fd;border-radius:12px;margin-bottom:22px;">
                <tr>
                  <td style="padding:16px 18px;">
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
                        <td style="color:#475569;">Payable Amount</td>
                        <td style="font-weight:700;color:#ff5722;">${safeAmount}</td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 0 22px 0;">
                <tr>
                  <td style="background-color:#ff5722;border-radius:10px;">
                    <a href="${safeUrl}" style="display:inline-block;padding:13px 24px;font-size:14px;font-weight:700;color:#ffffff;text-decoration:none;">
                      Pay ${safeAmount} &amp; Get Race Pass Now
                    </a>
                  </td>
                </tr>
              </table>

              <p style="margin:0 0 10px 0;font-size:12px;color:#64748b;word-break:break-all;">
                Direct Payment Link: <a href="${safeUrl}" style="color:#0284c7;">${safeUrl}</a>
              </p>

              <p style="margin:14px 0 12px 0;font-size:13px;color:#475569;">
                <strong>Event Date:</strong> ${escapeHtml(EVENT_DETAILS.eventDateLabel)} • <strong>Venue:</strong> ${escapeHtml(EVENT_DETAILS.venueFull)}<br />
                <strong>Inclusions:</strong> ${escapeHtml(EVENT_DETAILS.inclusions)}
              </p>
              <p style="margin:0;font-size:13px;color:#0c2d48;">
                Warm regards,<br />
                <strong>${escapeHtml(EVENT_DETAILS.brandName)} Organising Committee</strong><br />
                Email: <a href="mailto:support@thestage1.com" style="color:#0284c7;">support@thestage1.com</a> • Helpline: +91-${escapeHtml(EVENT_DETAILS.organiser.mobile)}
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

export async function dispatchRetryPaymentEmail(params: {
  participant: ParticipantRecord;
  attempt: PaymentAttemptRecord | null;
  statusUrl: string;
}): Promise<{ sent: boolean; provider?: string; error?: string }> {
  const emailTo = params.participant.email?.trim();
  if (!emailTo) {
    return { sent: false, error: "Participant email address is missing." };
  }

  const status = getAutomatedChannelConfigStatus();
  if (!status.emailConfigured) {
    return {
      sent: false,
      error: "Email transport is not configured (set SMTP_PASS for support@thestage1.com).",
    };
  }

  const content = buildFormalRetryPaymentEmail({
    participant: params.participant,
    statusUrl: params.statusUrl,
    paymentStatus: params.participant.payment_status,
  });

  const sent = await sendAutomatedEmail({
    to: emailTo,
    subject: content.subject,
    text: content.text,
    html: content.html,
    replyTo: "support@thestage1.com",
  });

  if (!sent.ok) {
    return { sent: false, error: sent.error || "Failed sending retry payment email." };
  }

  if (params.attempt?.merchant_reference_id) {
    await updateAttemptMetadata(params.attempt.merchant_reference_id, {
      retryEmailSentAt: new Date().toISOString(),
      retryEmailRecipient: emailTo,
      lastSharedChannel: "auto_email",
      lastSharedAt: new Date().toISOString(),
    });
  }

  return { sent: true, provider: sent.provider };
}
