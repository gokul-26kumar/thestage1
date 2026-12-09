import { createHmac, timingSafeEqual } from "node:crypto";
import { getStatusTokenSecret } from "@/lib/env";

export function createStatusToken(registrationId: string): string {
  const normalized = registrationId.trim().toUpperCase();
  const secret = getStatusTokenSecret();
  return createHmac("sha256", secret).update(`status:${normalized}`).digest("hex").slice(0, 32);
}

export function verifyStatusToken(registrationId: string, token: string): boolean {
  if (!registrationId || !token) return false;
  const expected = createStatusToken(registrationId);
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(token.trim(), "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
