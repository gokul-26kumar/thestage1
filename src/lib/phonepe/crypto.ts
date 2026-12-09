import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { getWebhookAuthMode } from "@/lib/env";

export function generateXVerify(
  base64Payload: string,
  apiEndpoint: string,
  saltKey: string,
  saltIndex: string | number
): string {
  const digest = createHash("sha256")
    .update(`${base64Payload}${apiEndpoint}${saltKey}`)
    .digest("hex");
  return `${digest}###${saltIndex}`;
}

export function generateStatusXVerify(
  statusEndpointPath: string,
  saltKey: string,
  saltIndex: string | number
): string {
  const digest = createHash("sha256")
    .update(`${statusEndpointPath}${saltKey}`)
    .digest("hex");
  return `${digest}###${saltIndex}`;
}

export function verifyXVerifyCallback(
  base64Response: string,
  receivedHeader: string | null,
  saltKey: string,
  saltIndex: string | number
): boolean {
  if (!receivedHeader) return false;
  const expected = `${createHash("sha256")
    .update(`${base64Response}${saltKey}`)
    .digest("hex")}###${saltIndex}`;
  return safeStringEqual(expected, receivedHeader.trim());
}

export function verifyHmacWebhookSignature(
  rawBody: string,
  signatureHeader: string | null,
  keyIdHeader: string | null,
  expectedSecret: string,
  expectedKeyId?: string
): boolean {
  if (!signatureHeader || !expectedSecret) return false;
  if (expectedKeyId && keyIdHeader && keyIdHeader.trim() !== expectedKeyId.trim()) {
    return false;
  }

  const computedHex = createHmac("sha256", expectedSecret)
    .update(rawBody, "utf8")
    .digest("hex");
  const computedBase64 = createHmac("sha256", expectedSecret)
    .update(rawBody, "utf8")
    .digest("base64");

  const received = signatureHeader.trim();
  return safeStringEqual(computedHex, received) || safeStringEqual(computedBase64, received);
}

export function verifyBasicShaWebhookAuth(
  authHeader: string | null,
  username: string,
  password: string
): boolean {
  if (!authHeader || !username || !password) return false;
  const expectedSha = createHash("sha256")
    .update(`${username}:${password}`, "utf8")
    .digest("hex");
  const expectedBasic = `Basic ${Buffer.from(`${username}:${password}`, "utf8").toString("base64")}`;

  const trimmed = authHeader.trim();
  return (
    safeStringEqual(expectedSha, trimmed) ||
    safeStringEqual(`SHA256 ${expectedSha}`, trimmed) ||
    safeStringEqual(expectedBasic, trimmed)
  );
}

export function verifyIncomingPhonePeWebhook(
  headers: Headers,
  rawBody: string
): { verified: boolean; mode: string; reason?: string } {
  const mode = getWebhookAuthMode();

  if (mode === "hmac") {
    const secret = process.env.PHONEPE_WEBHOOK_SECRET?.trim() || "";
    const keyId = process.env.PHONEPE_WEBHOOK_KEY_ID?.trim() || undefined;
    const sig = headers.get("x-phonepe-checksum-signature");
    const receivedKeyId = headers.get("x-phonepe-checksum-key-id");
    const ok = verifyHmacWebhookSignature(rawBody, sig, receivedKeyId, secret, keyId);
    return ok
      ? { verified: true, mode }
      : { verified: false, mode, reason: "Invalid or missing PhonePe HMAC webhook signature." };
  }

  if (mode === "basic") {
    const user = process.env.PHONEPE_WEBHOOK_USERNAME?.trim() || "";
    const pass = process.env.PHONEPE_WEBHOOK_PASSWORD?.trim() || "";
    const auth = headers.get("authorization");
    const ok = verifyBasicShaWebhookAuth(auth, user, pass);
    return ok
      ? { verified: true, mode }
      : { verified: false, mode, reason: "Invalid webhook authorization header." };
  }

  const saltKey = process.env.PHONEPE_SALT_KEY?.trim() || "";
  const saltIndex = process.env.PHONEPE_SALT_INDEX?.trim() || "1";
  const xVerify = headers.get("x-verify");

  let base64Payload = "";
  try {
    const parsed = JSON.parse(rawBody) as { response?: string };
    base64Payload = parsed.response ?? "";
  } catch {
    return { verified: false, mode, reason: "Malformed JSON webhook body." };
  }

  if (!base64Payload || !saltKey) {
    return { verified: false, mode, reason: "Missing X-VERIFY payload or salt key." };
  }

  const ok = verifyXVerifyCallback(base64Payload, xVerify, saltKey, saltIndex);
  return ok
    ? { verified: true, mode }
    : { verified: false, mode, reason: "X-VERIFY signature mismatch." };
}

function safeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}
