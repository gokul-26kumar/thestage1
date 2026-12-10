export type StorageMode = "supabase" | "memory";
export type PhonePeMode = "qr" | "bulk" | "api" | "mock";
export type WebhookAuthMode = "hmac" | "basic" | "x_verify";

export function getAppUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/+$/, "");
}

export function hasSupabaseCredentials(): boolean {
  const hasPublicKey = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()
  );
  const hasSecretKey = Boolean(
    process.env.SUPABASE_SECRET_KEY?.trim() ||
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  );

  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() && hasPublicKey && hasSecretKey
  );
}

export function getStorageMode(): StorageMode {
  const configured = process.env.STORAGE_MODE?.toLowerCase();
  if (configured === "memory") return "memory";
  if (hasSupabaseCredentials()) {
    return "supabase";
  }
  return "memory";
}

export function getPhonePeMode(): PhonePeMode {
  const mode = process.env.PHONEPE_MODE?.toLowerCase();
  if (mode === "qr" || mode === "api" || mode === "bulk" || mode === "mock") {
    return mode;
  }
  return process.env.NODE_ENV === "production" ? "qr" : "qr";
}

export function getWebhookAuthMode(): WebhookAuthMode {
  const mode = process.env.PHONEPE_WEBHOOK_AUTH_MODE?.toLowerCase();
  if (mode === "hmac" || mode === "basic" || mode === "x_verify") {
    return mode;
  }
  return "hmac";
}

export function getAdminEmail(): string {
  return (process.env.ADMIN_EMAIL || "support@thestage1.com").trim().toLowerCase();
}

export function getDevAdminPassword(): string {
  return process.env.DEV_ADMIN_PASSWORD || "stage1-dev-admin";
}

let warnedMissingSecret = false;

export function getStatusTokenSecret(): string {
  if (process.env.STATUS_TOKEN_SECRET?.trim()) {
    return process.env.STATUS_TOKEN_SECRET.trim();
  }
  if (process.env.NODE_ENV === "production" && !warnedMissingSecret) {
    warnedMissingSecret = true;
    console.warn(
      "[TheStage1] STATUS_TOKEN_SECRET is not set; using fallback signing secret. Set STATUS_TOKEN_SECRET in your deployment environment variables."
    );
  }
  return "thestage1-local-dev-status-secret-do-not-use-in-prod";
}
