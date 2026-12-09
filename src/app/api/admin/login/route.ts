import { NextResponse } from "next/server";
import { z } from "zod";
import { getAdminEmail, getStorageMode } from "@/lib/env";
import {
  DEV_ADMIN_COOKIE,
  signDevAdminSession,
  verifyDevAdminCredentials,
} from "@/lib/security/admin-guard";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid admin email."),
  password: z.string().min(1, "Password is required."),
});

export async function POST(request: Request) {
  const clientIp = getClientIp(request.headers);
  const limit = checkRateLimit(`admin-login:${clientIp}`, 10, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many login attempts. Please wait a minute." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter valid login credentials." }, { status: 400 });
  }

  const normalizedEmail = parsed.data.email.toLowerCase();
  if (normalizedEmail !== getAdminEmail()) {
    return NextResponse.json({ error: "Invalid administrator credentials." }, { status: 401 });
  }

  if (getStorageMode() === "memory") {
    if (!verifyDevAdminCredentials(normalizedEmail, parsed.data.password)) {
      return NextResponse.json({ error: "Invalid administrator credentials." }, { status: 401 });
    }

    const token = signDevAdminSession(normalizedEmail);
    const proto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
    const isHttps = proto === "https" || request.url.startsWith("https://");

    const response = NextResponse.json({ ok: true, email: normalizedEmail });
    response.cookies.set(DEV_ADMIN_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttps,
      path: "/",
      maxAge: 60 * 60 * 12,
    });
    return response;
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: normalizedEmail,
      password: parsed.data.password,
    });

    if (error || !data.user) {
      return NextResponse.json(
        { error: "Invalid administrator credentials." },
        { status: 401 }
      );
    }

    const role = (data.user.app_metadata as Record<string, unknown> | undefined)?.role;
    if (role !== "admin") {
      await supabase.auth.signOut();
      return NextResponse.json(
        { error: "This account does not have administrator access." },
        { status: 403 }
      );
    }

    return NextResponse.json({ ok: true, email: normalizedEmail });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `Authentication service error: ${err.message}`
            : "Unable to sign in with Supabase Auth.",
      },
      { status: 500 }
    );
  }
}
