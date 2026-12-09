import { NextResponse } from "next/server";
import { DATA_RETENTION_LABEL, DATA_RETENTION_UNTIL_ISO } from "@/lib/constants";
import { purgeExpiredParticipants } from "@/lib/data/repository";
import { requireAdminSession } from "@/lib/security/admin-guard";

export async function POST(request: Request) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const authHeader = request.headers.get("authorization")?.trim();
  const isCronAuthorized = Boolean(
    cronSecret && authHeader && authHeader === `Bearer ${cronSecret}`
  );

  if (!isCronAuthorized) {
    const admin = await requireAdminSession();
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  try {
    const deletedCount = await purgeExpiredParticipants();
    return NextResponse.json({
      ok: true,
      deletedCount,
      retentionUntil: DATA_RETENTION_UNTIL_ISO,
      retentionLabel: DATA_RETENTION_LABEL,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to purge expired participants." },
      { status: 500 }
    );
  }
}
