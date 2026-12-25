import { NextResponse } from "next/server";
import { MAX_PARTICIPANTS } from "@/lib/constants";
import {
  deleteParticipantRecord,
  deleteUnpaidParticipantsBulk,
  getParticipantDetail,
  listParticipants,
  writeAdminAuditLog,
} from "@/lib/data/repository";
import { buildParticipantsExportCsv } from "@/lib/phonepe/csv";
import { requireAdminSession } from "@/lib/security/admin-guard";
import { getClientIp } from "@/lib/security/rate-limit";
import { participantFilterSchema } from "@/lib/validation/admin";

export async function GET(request: Request) {
  const admin = await requireAdminSession();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const participantId = searchParams.get("id") || searchParams.get("regId");
  if (participantId) {
    const detail = await getParticipantDetail(participantId);
    if (!detail) {
      return NextResponse.json({ error: "Participant not found." }, { status: 404 });
    }
    return NextResponse.json(detail);
  }

  const format = searchParams.get("format");
  const parsed = participantFilterSchema.safeParse({
    search: searchParams.get("search") ?? "",
    packageId: searchParams.get("packageId") ?? "all",
    tshirtSize: searchParams.get("tshirtSize") ?? "all",
    paymentStatus: searchParams.get("paymentStatus") ?? "all",
    dateFrom: searchParams.get("dateFrom") ?? "",
    dateTo: searchParams.get("dateTo") ?? "",
    page: searchParams.get("page") ?? "1",
    pageSize: searchParams.get("pageSize") ?? "25",
  });

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid filter parameters." }, { status: 400 });
  }

  try {
    if (format === "csv") {
      const allItems = [];
      let page = 1;
      while (allItems.length < MAX_PARTICIPANTS) {
        const batch = await listParticipants({ ...parsed.data, page, pageSize: 100 });
        allItems.push(...batch.items);
        if (allItems.length >= batch.total || batch.items.length < 100) {
          break;
        }
        page += 1;
      }

      const csv = buildParticipantsExportCsv(allItems);
      await writeAdminAuditLog({
        adminUserId: admin.userId,
        adminEmail: admin.email,
        action: "EXPORT_PARTICIPANTS_CSV",
        targetTable: "participants",
        targetId: "filtered_export",
        newState: { rowCount: allItems.length, filters: parsed.data },
        reason: "Administrator CSV export of participant records",
        ipAddress: getClientIp(request.headers),
      });

      const stamp = new Date().toISOString().slice(0, 10);
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="thestage1-participants-${stamp}.csv"`,
          "Cache-Control": "no-store",
        },
      });
    }

    const result = await listParticipants(parsed.data);
    return NextResponse.json({
      items: result.items,
      total: result.total,
      page: parsed.data.page,
      pageSize: parsed.data.pageSize,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load participants." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  const admin = await requireAdminSession();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  let participantId = searchParams.get("id")?.trim() || "";
  let registrationId = searchParams.get("registrationId")?.trim() || "";
  let registrationIds: string[] = [];
  let reason = searchParams.get("reason")?.trim() || "";

  if (!participantId && !registrationId) {
    try {
      const body = (await request.json()) as {
        participantId?: string;
        registrationId?: string;
        registrationIds?: string[];
        reason?: string;
      };
      if (typeof body?.participantId === "string") participantId = body.participantId.trim();
      if (typeof body?.registrationId === "string")
        registrationId = body.registrationId.trim();
      if (Array.isArray(body?.registrationIds)) {
        registrationIds = body.registrationIds
          .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
          .slice(0, 50);
      }
      if (typeof body?.reason === "string") reason = body.reason.trim();
    } catch {
      // Optional JSON body
    }
  }

  if (registrationIds.length > 0) {
    try {
      const bulkResult = await deleteUnpaidParticipantsBulk(registrationIds);
      const finalReason =
        reason ||
        `Bulk removed ${bulkResult.deleted.length} unpaid/duplicate registration(s) from admin dashboard`;

      await writeAdminAuditLog({
        adminUserId: admin.userId,
        adminEmail: admin.email,
        action: "ADMIN_BULK_DELETE_PARTICIPANTS",
        targetTable: "participants",
        targetId: `bulk:${bulkResult.deleted.length}_removed`,
        previousState: {
          requestedIds: registrationIds,
          deletedRegIds: bulkResult.deleted.map((d) => d.registrationId),
          skippedPaid: bulkResult.skippedPaid,
          notFound: bulkResult.notFound,
        },
        newState: null,
        reason: finalReason,
        ipAddress: getClientIp(request.headers),
      });

      return NextResponse.json({
        ok: true,
        bulk: true,
        ...bulkResult,
      });
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Failed bulk deleting participants." },
        { status: 500 }
      );
    }
  }

  if (!participantId && !registrationId) {
    return NextResponse.json(
      { error: "Provide participantId, registrationId, or registrationIds to delete." },
      { status: 400 }
    );
  }

  try {
    const result = await deleteParticipantRecord({ participantId, registrationId });
    if (!result) {
      return NextResponse.json({ error: "Participant not found." }, { status: 404 });
    }

    const finalReason =
      reason || "Participant removed from admin dashboard (not interested)";

    await writeAdminAuditLog({
      adminUserId: admin.userId,
      adminEmail: admin.email,
      action: "ADMIN_DELETE_PARTICIPANT",
      targetTable: "participants",
      targetId: result.deleted.registration_id,
      previousState: {
        participantId: result.deleted.participant_id,
        registrationId: result.deleted.registration_id,
        fullName: result.deleted.full_name,
        package: result.deleted.package,
        paymentStatus: result.deleted.payment_status,
        amountPaise: result.deleted.amount,
        attemptsDeleted: result.attemptsDeleted,
      },
      newState: null,
      reason: finalReason,
      ipAddress: getClientIp(request.headers),
    });

    return NextResponse.json({
      ok: true,
      deleted: {
        participantId: result.deleted.participant_id,
        registrationId: result.deleted.registration_id,
        fullName: result.deleted.full_name,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed deleting participant." },
      { status: 500 }
    );
  }
}
