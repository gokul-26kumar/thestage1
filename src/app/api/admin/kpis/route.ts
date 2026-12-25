import { NextResponse } from "next/server";
import { loadDashboardSnapshot } from "@/lib/admin/dashboard-snapshot";
import { requireAdminSession } from "@/lib/security/admin-guard";

export async function GET() {
  const admin = await requireAdminSession();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const snapshot = await loadDashboardSnapshot();
    return NextResponse.json(snapshot);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load dashboard metrics." },
      { status: 500 }
    );
  }
}
