export type StorageMode = "supabase" | "memory";
export type PhonePeMode = "bulk" | "api" | "mock";
export type WebhookAuthMode = "hmac" | "basic" | "x_verify";

export function getAppUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/+$/, "");
}

export function getStorageMode(): StorageMode {
  const configured = process.env.STORAGE_MODE?.toLowerCase();
  if (configured === "supabase") return "supabase";
  if (configured === "memory") return "memory";

  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
    process.env.SUPABASE_SERVICE_ROLE_KEY
  ) {
    return "supabase";
  }

  return "memory";
}

export function getPhonePeMode(): PhonePeMode {
  const mode = process.env.PHONEPE_MODE?.toLowerCase();
  if (mode === "api" || mode === "bulk" || mode === "mock") {
    return mode;
  }
  return process.env.NODE_ENV === "production" ? "bulk" : "mock";
}

export function getWebhookAuthMode(): WebhookAuthMode {
  const mode = process.env.PHONEPE_WEBHOOK_AUTH_MODE?.toLowerCase();
  if (mode === "hmac" || mode === "basic" || mode === "x_verify") {
    return mode;
  }
  return "hmac";
}

export function getAdminEmail(): string {
  return (process.env.ADMIN_EMAIL || "admin@thestage1.in").trim().toLowerCase();
}

export function getDevAdminPassword(): string {
  return process.env.DEV_ADMIN_PASSWORD || "stage1-dev-admin";
}

export function getStatusTokenSecret(): string {
  if (process.env.STATUS_TOKEN_SECRET) {
    return process.env.STATUS_TOKEN_SECRET;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("STATUS_TOKEN_SECRET must be set in production");
  }
  return "thestage1-local-dev-status-secret-do-not-use-in-prod";
}
