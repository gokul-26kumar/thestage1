import nodemailer from "nodemailer";
import { normalizeWhatsappDigits } from "@/lib/admin/communications";

export interface AutomatedChannelConfigStatus {
  emailConfigured: boolean;
  emailProvider: "smtp" | "resend" | null;
  fromEmail: string;
  whatsappConfigured: boolean;
  whatsappProvider: "meta_cloud" | null;
}

export interface EmailAttachmentInput {
  filename: string;
  content: Buffer;
  contentType: string;
}

const DEFAULT_FROM_ADDRESS = "THE STAGE 1 <support@thestage1.com>";
const DEFAULT_REPLY_TO = "support@thestage1.com";
const DEFAULT_BCC_ADDRESS = "support@thestage1.com";

export function resolveBccAddress(
  toEmail: string,
  fallbackBcc?: string
): string | undefined {
  const raw =
    process.env.MAIL_BCC_EMAIL?.trim() ||
    fallbackBcc?.trim() ||
    DEFAULT_BCC_ADDRESS;
  if (!raw || raw.toLowerCase() === "off" || raw.toLowerCase() === "none") {
    return undefined;
  }
  if (raw.toLowerCase() === toEmail.trim().toLowerCase()) {
    return undefined;
  }
  return raw;
}

export function isEmailRateLimitError(message?: string | null): boolean {
  if (!message) return false;
  const lower = message.toLowerCase();
  return lower.includes("451") || lower.includes("rate limit") || lower.includes("too many");
}

function getSmtpConfig() {
  const pass = process.env.SMTP_PASS?.trim() || "";
  if (!pass) return null;

  const host = process.env.SMTP_HOST?.trim() || "smtp.hostinger.com";
  const port = Number(process.env.SMTP_PORT?.trim() || "465") || 465;
  const user = process.env.SMTP_USER?.trim() || "support@thestage1.com";
  const secureEnv = process.env.SMTP_SECURE?.trim().toLowerCase();
  const secure = secureEnv ? secureEnv === "true" : port === 465;
  const fromEmail =
    process.env.MAIL_FROM_EMAIL?.trim() ||
    process.env.REMINDER_FROM_EMAIL?.trim() ||
    `THE STAGE 1 <${user}>`;

  return { host, port, secure, user, pass, fromEmail };
}

function getResendConfig() {
  const apiKey = process.env.RESEND_API_KEY?.trim() || "";
  if (!apiKey) return null;

  const fromEmail =
    process.env.MAIL_FROM_EMAIL?.trim() ||
    process.env.REMINDER_FROM_EMAIL?.trim() ||
    DEFAULT_FROM_ADDRESS;
  return { apiKey, fromEmail };
}

export function getAutomatedChannelConfigStatus(): AutomatedChannelConfigStatus {
  const smtp = getSmtpConfig();
  const resend = getResendConfig();
  const whatsappConfigured = Boolean(
    process.env.WHATSAPP_ACCESS_TOKEN?.trim() &&
      process.env.WHATSAPP_PHONE_NUMBER_ID?.trim()
  );

  return {
    emailConfigured: Boolean(smtp || resend),
    emailProvider: smtp ? "smtp" : resend ? "resend" : null,
    fromEmail: smtp?.fromEmail || resend?.fromEmail || DEFAULT_FROM_ADDRESS,
    whatsappConfigured,
    whatsappProvider: whatsappConfigured ? "meta_cloud" : null,
  };
}

export async function sendAutomatedEmail(params: {
  to: string;
  subject: string;
  text: string;
  html?: string;
  replyTo?: string;
  attachments?: EmailAttachmentInput[];
}): Promise<{ ok: boolean; provider?: "smtp" | "resend"; skipped?: boolean; error?: string }> {
  const smtp = getSmtpConfig();
  if (smtp) {
    try {
      const transporter = nodemailer.createTransport({
        host: smtp.host,
        port: smtp.port,
        secure: smtp.secure,
        auth: {
          user: smtp.user,
          pass: smtp.pass,
        },
      });

      const bccEmail = resolveBccAddress(params.to, smtp.user);
      await transporter.sendMail({
        from: smtp.fromEmail,
        to: params.to.trim(),
        ...(bccEmail ? { bcc: bccEmail } : {}),
        replyTo: params.replyTo || DEFAULT_REPLY_TO,
        subject: params.subject,
        text: params.text,
        ...(params.html ? { html: params.html } : {}),
        ...(params.attachments && params.attachments.length > 0
          ? {
              attachments: params.attachments.map((att) => ({
                filename: att.filename,
                content: att.content,
                contentType: att.contentType,
              })),
            }
          : {}),
      });

      return { ok: true, provider: "smtp" };
    } catch (err) {
      return {
        ok: false,
        provider: "smtp",
        error: err instanceof Error ? err.message : "Failed sending email via SMTP.",
      };
    }
  }

  const resend = getResendConfig();
  if (!resend) {
    return {
      ok: false,
      skipped: true,
      error:
        "Email transport not configured. Set SMTP_PASS for support@thestage1.com (Hostinger SMTP) or RESEND_API_KEY.",
    };
  }

  try {
    const bccEmail = resolveBccAddress(params.to);
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resend.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: resend.fromEmail,
        to: [params.to.trim()],
        ...(bccEmail ? { bcc: [bccEmail] } : {}),
        reply_to: params.replyTo || DEFAULT_REPLY_TO,
        subject: params.subject,
        text: params.text,
        ...(params.html ? { html: params.html } : {}),
        ...(params.attachments && params.attachments.length > 0
          ? {
              attachments: params.attachments.map((att) => ({
                filename: att.filename,
                content: att.content.toString("base64"),
              })),
            }
          : {}),
      }),
    });

    if (!res.ok) {
      const msg = await res.text();
      return {
        ok: false,
        provider: "resend",
        error: `Resend API error (${res.status}): ${msg}`,
      };
    }
    return { ok: true, provider: "resend" };
  } catch (err) {
    return {
      ok: false,
      provider: "resend",
      error: err instanceof Error ? err.message : "Failed sending email via Resend.",
    };
  }
}

export async function sendAutomatedWhatsAppText(params: {
  toPhone: string;
  body: string;
}): Promise<{ ok: boolean; skipped?: boolean; error?: string }> {
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  if (!accessToken || !phoneNumberId) {
    return {
      ok: false,
      skipped: true,
      error: "WHATSAPP_ACCESS_TOKEN or WHATSAPP_PHONE_NUMBER_ID not configured.",
    };
  }

  const digits = `91${normalizeWhatsappDigits(params.toPhone)}`;

  try {
    const res = await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(phoneNumberId)}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: digits,
          type: "text",
          text: {
            preview_url: true,
            body: params.body,
          },
        }),
      }
    );

    if (!res.ok) {
      const msg = await res.text();
      return { ok: false, error: `WhatsApp Cloud API error (${res.status}): ${msg}` };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed sending WhatsApp message.",
    };
  }
}
