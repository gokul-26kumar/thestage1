import { normalizeWhatsappDigits } from "@/lib/admin/communications";

export interface AutomatedChannelConfigStatus {
  emailConfigured: boolean;
  emailProvider: "resend" | null;
  whatsappConfigured: boolean;
  whatsappProvider: "meta_cloud" | null;
}

export function getAutomatedChannelConfigStatus(): AutomatedChannelConfigStatus {
  const emailConfigured = Boolean(
    process.env.RESEND_API_KEY?.trim() && process.env.REMINDER_FROM_EMAIL?.trim()
  );
  const whatsappConfigured = Boolean(
    process.env.WHATSAPP_ACCESS_TOKEN?.trim() &&
      process.env.WHATSAPP_PHONE_NUMBER_ID?.trim()
  );

  return {
    emailConfigured,
    emailProvider: emailConfigured ? "resend" : null,
    whatsappConfigured,
    whatsappProvider: whatsappConfigured ? "meta_cloud" : null,
  };
}

export async function sendAutomatedEmail(params: {
  to: string;
  subject: string;
  text: string;
}): Promise<{ ok: boolean; skipped?: boolean; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const fromEmail = process.env.REMINDER_FROM_EMAIL?.trim();
  if (!apiKey || !fromEmail) {
    return {
      ok: false,
      skipped: true,
      error: "RESEND_API_KEY or REMINDER_FROM_EMAIL not configured.",
    };
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [params.to.trim()],
        subject: params.subject,
        text: params.text,
      }),
    });

    if (!res.ok) {
      const msg = await res.text();
      return { ok: false, error: `Resend API error (${res.status}): ${msg}` };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed sending email.",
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
