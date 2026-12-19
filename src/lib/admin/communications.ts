import { EVENT_DETAILS, formatInrFromPaise, PACKAGES, type PackageType } from "@/lib/constants";
import type { ReminderStage } from "@/lib/types";

export function normalizeWhatsappDigits(mobileOrWhatsapp: string): string {
  const digits = mobileOrWhatsapp.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith("0")) {
    return digits.slice(1);
  }
  return digits.slice(-10);
}

export function buildWhatsAppUrl(phone10OrFull: string, message: string): string {
  const clean10 = normalizeWhatsappDigits(phone10OrFull);
  return `https://wa.me/91${clean10}?text=${encodeURIComponent(message)}`;
}

export function buildSmsUrl(phone10OrFull: string, message: string): string {
  const clean10 = normalizeWhatsappDigits(phone10OrFull);
  return `sms:+91${clean10}?body=${encodeURIComponent(message)}`;
}

export function buildMailtoUrl(email: string, subject: string, body: string): string {
  return `mailto:${encodeURIComponent(email.trim())}?subject=${encodeURIComponent(
    subject
  )}&body=${encodeURIComponent(body)}`;
}

export function buildBulkBccMailtoUrl(
  emails: string[],
  subject: string,
  body: string
): string {
  const unique = Array.from(
    new Set(emails.map((e) => e.trim()).filter(Boolean))
  );
  return `mailto:?bcc=${unique.map((e) => encodeURIComponent(e)).join(",")}&subject=${encodeURIComponent(
    subject
  )}&body=${encodeURIComponent(body)}`;
}

export function buildRetryPaymentShareContent(params: {
  fullName: string;
  registrationId: string;
  packageId: PackageType;
  amountPaise: number;
  statusUrl: string;
  paymentStatus: string;
}) {
  const pkg = PACKAGES[params.packageId];
  const amountText = formatInrFromPaise(params.amountPaise);
  const firstName = params.fullName.trim().split(/\s+/)[0] || "Runner";
  const statusLabel =
    params.paymentStatus === "failed"
      ? "your previous payment attempt did not complete"
      : params.paymentStatus === "expired"
      ? "your earlier payment link expired"
      : "your registration payment is pending";

  const whatsappText = [
    `Hi ${firstName},`,
    "",
    `Your ${EVENT_DETAILS.brandName} – ${EVENT_DETAILS.eventTitle} registration (${params.registrationId}, ${pkg.label} – ${amountText}) is waiting because ${statusLabel}.`,
    "",
    `Complete your payment securely using your official retry link to instantly unlock your Race Pass:`,
    params.statusUrl,
    "",
    `Event Date: ${EVENT_DETAILS.eventDateLabel}`,
    `Venue: ${EVENT_DETAILS.venueFull}`,
    `Support: ${EVENT_DETAILS.organiser.mobile}`,
  ].join("\n");

  const smsText = `${EVENT_DETAILS.brandName}: Hi ${firstName}, complete your ${pkg.label} (${amountText}) payment for Reg ID ${params.registrationId} here to get your Race Pass: ${params.statusUrl}`;

  const emailSubject = `Complete Your ${EVENT_DETAILS.brandName} Registration Payment (${params.registrationId})`;
  const emailBody = [
    `Dear ${params.fullName},`,
    "",
    `Thank you for registering for ${EVENT_DETAILS.brandName} – ${EVENT_DETAILS.eventTitle} scheduled on ${EVENT_DETAILS.eventDateLabel} at ${EVENT_DETAILS.venueFull}.`,
    "",
    `We noticed ${statusLabel} for your ${pkg.label} entry (${amountText}, Registration ID: ${params.registrationId}).`,
    "",
    `Please use the official link below to complete your payment safely and download your Race Pass immediately:`,
    params.statusUrl,
    "",
    `If you need any assistance, contact Event Organiser ${EVENT_DETAILS.organiser.name} at ${EVENT_DETAILS.organiser.mobile} or reply to ${EVENT_DETAILS.organiser.email}.`,
    "",
    `See you at the starting line!`,
    `${EVENT_DETAILS.brandName} Team`,
  ].join("\n");

  return {
    whatsappText,
    smsText,
    emailSubject,
    emailBody,
  };
}

export function buildEventReminderContent(params: {
  stage: ReminderStage;
  fullName: string;
  registrationId: string;
  packageId: PackageType;
  tshirtSize: string;
  statusUrl: string;
  transactionId?: string | null;
}) {
  const pkg = PACKAGES[params.packageId];
  const firstName = params.fullName.trim().split(/\s+/)[0] || "Runner";

  if (params.stage === "confirmation") {
    const whatsappText = [
      `Hi ${firstName}! Your ${EVENT_DETAILS.brandName} registration is PAID & CONFIRMED.`,
      "",
      `Registration ID: ${params.registrationId}`,
      `Category: ${pkg.label} (T-Shirt: ${params.tshirtSize})`,
      params.transactionId ? `Receipt / Txn Ref: ${params.transactionId}` : null,
      `Event Date: ${EVENT_DETAILS.eventDateLabel}`,
      `Venue: ${EVENT_DETAILS.venueFull}`,
      "",
      `Download your Official Race Pass (PNG / PDF):`,
      params.statusUrl,
      "",
      `Save this message — we will also remind you on Jan 8 & Jan 9 before race day!`,
    ]
      .filter((line): line is string => line !== null)
      .join("\n");

    const emailSubject = `Confirmed: Your ${EVENT_DETAILS.brandName} Official Race Pass (${params.registrationId})`;
    const emailBody = [
      `Dear ${params.fullName},`,
      "",
      `Your payment is confirmed for ${EVENT_DETAILS.brandName} – ${EVENT_DETAILS.eventTitle}!`,
      "",
      `Registration ID: ${params.registrationId}`,
      `Race Category: ${pkg.label}`,
      `T-Shirt Size: ${params.tshirtSize}`,
      params.transactionId ? `Payment / Receipt Reference: ${params.transactionId}` : null,
      `Event Date: ${EVENT_DETAILS.eventDateLabel}`,
      `Venue: ${EVENT_DETAILS.venueFull}`,
      "",
      `View & Download your Official Race Pass (PNG / PDF):`,
      params.statusUrl,
      "",
      `We will send you final race-day reminders on January 8 and January 9 (2 days and 1 day before the January 10 event).`,
      "",
      `Warm regards,`,
      `${EVENT_DETAILS.organiser.name} | ${EVENT_DETAILS.brandName}`,
      `Helpline: ${EVENT_DETAILS.organiser.mobile}`,
    ]
      .filter((line): line is string => line !== null)
      .join("\n");

    return { whatsappText, emailSubject, emailBody };
  }

  if (params.stage === "jan8") {
    const whatsappText = [
      `2 DAYS TO GO! (${EVENT_DETAILS.brandName} – ${EVENT_DETAILS.eventTitle})`,
      "",
      `Hi ${firstName},`,
      `Your marathon is in 2 days on ${EVENT_DETAILS.eventDateLabel} at ${EVENT_DETAILS.venueFull}!`,
      "",
      `Registration ID: ${params.registrationId}`,
      `Category: ${pkg.label} | T-Shirt Size: ${params.tshirtSize}`,
      "",
      `Download / keep your Official Race Pass ready:`,
      params.statusUrl,
      "",
      `Hydrate well today & get your gear ready!`,
      `Helpdesk: ${EVENT_DETAILS.organiser.mobile}`,
    ].join("\n");

    const emailSubject = `2 Days To Go: ${EVENT_DETAILS.brandName} Race Reminder (${params.registrationId}) — Jan 10 Event`;
    const emailBody = [
      `Dear ${params.fullName},`,
      "",
      `Just 2 days remaining until ${EVENT_DETAILS.brandName} – ${EVENT_DETAILS.eventTitle}!`,
      "",
      `Event Date: ${EVENT_DETAILS.eventDateLabel}`,
      `Venue: ${EVENT_DETAILS.venueFull}`,
      `Your Registration ID: ${params.registrationId}`,
      `Category: ${pkg.label} | T-Shirt Size: ${params.tshirtSize}`,
      "",
      `Keep your Official Race Pass ready on your phone or printed:`,
      params.statusUrl,
      "",
      `Warm regards,`,
      `${EVENT_DETAILS.brandName} Organising Team (${EVENT_DETAILS.organiser.mobile})`,
    ].join("\n");

    return { whatsappText, emailSubject, emailBody };
  }

  // jan9 (1 day before event)
  const whatsappText = [
    `TOMORROW IS RACE DAY! (1 Day Reminder – ${EVENT_DETAILS.brandName})`,
    "",
    `Hi ${firstName}, get ready to run tomorrow (${EVENT_DETAILS.eventDateLabel}) at ${EVENT_DETAILS.venueFull}!`,
    "",
    `Registration ID: ${params.registrationId}`,
    `Category: ${pkg.label} | T-Shirt Size: ${params.tshirtSize}`,
    `Reporting Time: 5:30 AM IST | Flag-off: 6:00 AM IST`,
    "",
    `Keep your Official Race Pass ready for check-in:`,
    params.statusUrl,
    "",
    `Rest early tonight and carry water/comfortable running shoes.`,
    `Emergency / Organiser Desk: ${EVENT_DETAILS.organiser.mobile}`,
  ].join("\n");

  const emailSubject = `Tomorrow is Race Day! Final Reminder for ${EVENT_DETAILS.brandName} (${params.registrationId})`;
  const emailBody = [
    `Dear ${params.fullName},`,
    "",
    `Tomorrow (${EVENT_DETAILS.eventDateLabel}) is ${EVENT_DETAILS.brandName} – ${EVENT_DETAILS.eventTitle}!`,
    "",
    `Please arrive at ${EVENT_DETAILS.venueFull} by 5:30 AM IST (flag-off 6:00 AM IST) with your Official Race Pass ready for check-in.`,
    "",
    `Registration ID: ${params.registrationId}`,
    `Category: ${pkg.label} | T-Shirt Size: ${params.tshirtSize}`,
    `Download Race Pass: ${params.statusUrl}`,
    "",
    `Rest well tonight and see you tomorrow morning!`,
    `${EVENT_DETAILS.organiser.name} | ${EVENT_DETAILS.brandName} (${EVENT_DETAILS.organiser.mobile})`,
  ].join("\n");

  return { whatsappText, emailSubject, emailBody };
}
