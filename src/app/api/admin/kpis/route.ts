import { NextResponse } from "next/server";
import { getDashboardKpis, listRecentAuditLogs } from "@/lib/data/repository";
import { requireAdminSession } from "@/lib/security/admin-guard";

export async function GET() {
  const admin = await requireAdminSession();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const [kpis, auditLogs] = await Promise.all([
      getDashboardKpis(),
      listRecentAuditLogs(15),
    ]);
    return NextResponse.json({ kpis, auditLogs });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load dashboard metrics." },
      { status: 500 }
    );
  }
}
