import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import {
  getAdminEmail,
  getDevAdminPassword,
  getStatusTokenSecret,
  getStorageMode,
} from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const DEV_ADMIN_COOKIE = "thestage1_dev_admin";

export interface AuthenticatedAdmin {
  userId: string;
  email: string;
}

export function signDevAdminSession(email: string): string {
  const secret = getStatusTokenSecret();
  const exp = Date.now() + 1000 * 60 * 60 * 12; // 12 hours
  const payload = `${email}:${exp}`;
  const sig = createHmac("sha256", secret).update(payload).digest("hex");
  return Buffer.from(`${payload}:${sig}`, "utf8").toString("base64url");
}

export function verifyDevAdminSession(cookieValue: string | undefined): AuthenticatedAdmin | null {
  if (!cookieValue) return null;
  try {
    const decoded = Buffer.from(cookieValue, "base64url").toString("utf8");
    const parts = decoded.split(":");
    if (parts.length !== 3) return null;
    const [email, expStr, sig] = parts;
    const exp = Number(expStr);
    if (!Number.isFinite(exp) || exp < Date.now()) return null;
    if (email.toLowerCase() !== getAdminEmail()) return null;

    const expectedSig = createHmac("sha256", getStatusTokenSecret())
      .update(`${email}:${expStr}`)
      .digest("hex");
    const bufA = Buffer.from(sig, "utf8");
    const bufB = Buffer.from(expectedSig, "utf8");
    if (bufA.length !== bufB.length || !timingSafeEqual(bufA, bufB)) return null;

    return {
      userId: "00000000-0000-0000-0000-000000000001",
      email: email.toLowerCase(),
    };
  } catch {
    return null;
  }
}

export function verifyDevAdminCredentials(email: string, password: string): boolean {
  const expectedEmail = getAdminEmail();
  const expectedPassword = getDevAdminPassword();
  return email.trim().toLowerCase() === expectedEmail && password === expectedPassword;
}

export async function requireAdminSession(): Promise<AuthenticatedAdmin | null> {
  const storageMode = getStorageMode();

  if (storageMode === "memory") {
    const cookieStore = await cookies();
    return verifyDevAdminSession(cookieStore.get(DEV_ADMIN_COOKIE)?.value);
  }

  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user || !user.email) {
      return null;
    }

    const email = user.email.trim().toLowerCase();
    const expectedAdminEmail = getAdminEmail();
    const role = (user.app_metadata as Record<string, unknown> | undefined)?.role;

    if (email !== expectedAdminEmail || role !== "admin") {
      return null;
    }

    return {
      userId: user.id,
      email,
    };
  } catch {
    return null;
  }
}
