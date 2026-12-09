import { NextResponse } from "next/server";
import { getStorageMode } from "@/lib/env";
import { DEV_ADMIN_COOKIE } from "@/lib/security/admin-guard";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST() {
  if (getStorageMode() === "memory") {
    const response = NextResponse.json({ ok: true });
    response.cookies.set(DEV_ADMIN_COOKIE, "", {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    });
    return response;
  }

  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  return NextResponse.json({ ok: true });
}
