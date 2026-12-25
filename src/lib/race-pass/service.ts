import { getPhonePeMode, getStorageMode } from "@/lib/env";
import {
  applyVerifiedPaymentTransition,
  ensureRetentionPurged,
} from "@/lib/data/repository";
import { verifyPhonePeTransactionStatus } from "@/lib/phonepe/client";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { dispatchPaidRacePassEmailByRegId } from "@/lib/notifications/race-pass-email";
import type { ParticipantRecord, PaymentAttemptRecord } from "@/lib/types";
import type { PaymentStatus } from "@/lib/constants";
import { renderRacePassPdfBuffer } from "./pdf";
import { renderRacePassPngBuffer } from "./render";

const RACE_PASS_BUCKET = "race-passes";

const globalForPasses = globalThis as typeof globalThis & {
  __stage1RacePassCache?: Map<string, Buffer>;
};

function getMemoryPassCache(): Map<string, Buffer> {
  if (!globalForPasses.__stage1RacePassCache) {
    globalForPasses.__stage1RacePassCache = new Map();
  }
  return globalForPasses.__stage1RacePassCache;
}

export type RacePassLookupOutcome =
  | { ok: false; reason: "not_found" }
  | { ok: false; reason: "not_paid"; paymentStatus: PaymentStatus; participant: ParticipantRecord }
  | {
      ok: true;
      newlyGenerated: boolean;
      pngBuffer: Buffer;
      participant: ParticipantRecord;
    };

async function ensurePrivatePassBucket() {
  const supabase = createSupabaseAdminClient();
  const { data: buckets, error: listError } = await supabase.storage.listBuckets();
  if (listError) {
    throw new Error(`Unable to inspect pass storage: ${listError.message}`);
  }
  const exists = (buckets ?? []).some((b) => b.name === RACE_PASS_BUCKET);
  if (!exists) {
    const { error: createError } = await supabase.storage.createBucket(RACE_PASS_BUCKET, {
      public: false,
      fileSizeLimit: 8 * 1024 * 1024,
      allowedMimeTypes: ["image/png"],
    });
    if (createError && !createError.message.toLowerCase().includes("already exists")) {
      throw new Error(`Unable to create pass storage bucket: ${createError.message}`);
    }
  }
  return supabase;
}

async function fetchAuthorizedParticipant(params: {
  registrationId: string;
  mobile?: string;
  validToken?: boolean;
  isAdmin?: boolean;
}): Promise<{
  participant: ParticipantRecord;
  attempt: PaymentAttemptRecord | null;
} | null> {
  await ensureRetentionPurged();
  const normalizedRegId = params.registrationId.trim().toUpperCase();

  if (getStorageMode() === "memory") {
    const { lookupPublicStatus } = await import("@/lib/data/repository");
    const status = await lookupPublicStatus({
      registrationId: normalizedRegId,
      mobile: params.mobile,
      validToken: Boolean(params.validToken || params.isAdmin),
    });
    if (!status) return null;

    // Access full memory store record via helper
    const store = (globalThis as typeof globalThis & {
      __stage1MemoryStore?: {
        participants: ParticipantRecord[];
        paymentAttempts: PaymentAttemptRecord[];
      };
    }).__stage1MemoryStore;

    const participant = store?.participants.find(
      (p) => p.registration_id.toUpperCase() === normalizedRegId
    );
    if (!participant) return null;

    const attempt =
      store?.paymentAttempts
        .filter((a) => a.participant_id === participant.participant_id)
        .sort((a, b) => b.created_at.localeCompare(a.created_at))[0] ?? null;

    return { participant, attempt };
  }

  const supabase = createSupabaseAdminClient();
  const { data: pRow, error: pErr } = await supabase
    .from("participants")
    .select("*")
    .eq("registration_id", normalizedRegId)
    .maybeSingle();

  if (pErr || !pRow) return null;
  const participant = pRow as ParticipantRecord;

  if (!params.isAdmin && !params.validToken && participant.mobile !== params.mobile) {
    return null;
  }

  const { data: aRow } = await supabase
    .from("payment_attempts")
    .select("*")
    .eq("participant_id", participant.participant_id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  return {
    participant,
    attempt: (aRow as PaymentAttemptRecord | null) ?? null,
  };
}

export async function ensureRacePassPng(params: {
  registrationId: string;
  mobile?: string;
  validToken?: boolean;
  isAdmin?: boolean;
}): Promise<RacePassLookupOutcome> {
  const record = await fetchAuthorizedParticipant(params);
  if (!record) {
    return { ok: false, reason: "not_found" };
  }

  let { participant } = record;
  const { attempt } = record;

  // Backend gateway verification fallback before rejecting non-paid records
  if (
    participant.payment_status !== "paid" &&
    (getPhonePeMode() === "payu" || getPhonePeMode() === "cashfree" || getPhonePeMode() === "api") &&
    attempt?.merchant_reference_id &&
    ["pending", "link_generated", "link_sent", "processing", "failed"].includes(
      participant.payment_status
    )
  ) {
    const liveStatus = await verifyPhonePeTransactionStatus(attempt.merchant_reference_id);
    if (liveStatus && liveStatus.paymentStatus === "paid" && liveStatus.verified && liveStatus.transactionId) {
      await applyVerifiedPaymentTransition({
        merchantReferenceId: attempt.merchant_reference_id,
        newStatus: "paid",
        providerOrderId: liveStatus.providerOrderId,
        transactionId: liveStatus.transactionId,
        metadata: { syncedOnPassRequest: true },
      });
      participant = {
        ...participant,
        payment_status: "paid",
      };
    }
  }

  // Strictly block pass generation for pending, failed, expired, or refunded states
  if (participant.payment_status !== "paid") {
    return {
      ok: false,
      reason: "not_paid",
      paymentStatus: participant.payment_status,
      participant,
    };
  }

  const regId = participant.registration_id;
  const objectPath = `passes/${regId}-v2.png`;

  if (getStorageMode() === "memory") {
    const cache = getMemoryPassCache();
    const existing = cache.get(regId);
    if (existing) {
      return {
        ok: true,
        newlyGenerated: false,
        pngBuffer: existing,
        participant,
      };
    }

    const rendered = await renderRacePassPngBuffer(participant);
    cache.set(regId, rendered);
    return {
      ok: true,
      newlyGenerated: true,
      pngBuffer: rendered,
      participant,
    };
  }

  const supabase = await ensurePrivatePassBucket();

  // Check if a unique pass already exists to prevent duplicate pass generation
  const { data: existingBlob } = await supabase.storage
    .from(RACE_PASS_BUCKET)
    .download(objectPath);

  if (existingBlob) {
    const existingBuffer = Buffer.from(await existingBlob.arrayBuffer());
    if (existingBuffer.length > 0) {
      return {
        ok: true,
        newlyGenerated: false,
        pngBuffer: existingBuffer,
        participant,
      };
    }
  }

  const pngBuffer = await renderRacePassPngBuffer(participant);

  await supabase.storage.from(RACE_PASS_BUCKET).upload(objectPath, pngBuffer, {
    contentType: "image/png",
    upsert: true,
  });

  if (attempt) {
    await supabase
      .from("payment_attempts")
      .update({
        raw_metadata: {
          ...(attempt.raw_metadata ?? {}),
          racePassGenerated: true,
          racePassPath: objectPath,
          racePassGeneratedAt: new Date().toISOString(),
        },
      })
      .eq("payment_id", attempt.payment_id);
  }

  return {
    ok: true,
    newlyGenerated: true,
    pngBuffer,
    participant,
  };
}

export async function ensureRacePassPdf(params: {
  registrationId: string;
  mobile?: string;
  validToken?: boolean;
  isAdmin?: boolean;
}): Promise<
  | { ok: false; reason: "not_found" }
  | { ok: false; reason: "not_paid"; paymentStatus: PaymentStatus; participant: ParticipantRecord }
  | { ok: true; pdfBuffer: Buffer; participant: ParticipantRecord }
> {
  const pngOutcome = await ensureRacePassPng(params);
  if (!pngOutcome.ok) return pngOutcome;

  const pdfBuffer = await renderRacePassPdfBuffer(
    pngOutcome.pngBuffer,
    pngOutcome.participant.registration_id,
    pngOutcome.participant.full_name
  );

  return {
    ok: true,
    pdfBuffer,
    participant: pngOutcome.participant,
  };
}

export async function triggerRacePassOnVerifiedPayment(
  registrationId: string
): Promise<boolean> {
  try {
    const res = await ensureRacePassPng({
      registrationId,
      isAdmin: true,
    });
    if (res.ok) {
      const emailRes = await dispatchPaidRacePassEmailByRegId({
        registrationId,
        pngBuffer: res.pngBuffer,
      });
      if (!emailRes.sent && !emailRes.skipped && emailRes.reason) {
        console.warn(
          `[TheStage1] Paid confirmation email note for ${registrationId}: ${emailRes.reason}`
        );
      }
    }
    return res.ok;
  } catch (err) {
    console.warn(
      `[TheStage1] Background Race Pass pre-generation skipped for ${registrationId}:`,
      err
    );
    return false;
  }
}

export async function triggerRacePassForMerchantRef(
  merchantReferenceId: string
): Promise<boolean> {
  try {
    if (getStorageMode() === "memory") {
      const store = (globalThis as typeof globalThis & {
        __stage1MemoryStore?: {
          participants: ParticipantRecord[];
          paymentAttempts: PaymentAttemptRecord[];
        };
      }).__stage1MemoryStore;
      const attempt = store?.paymentAttempts.find(
        (a) => a.merchant_reference_id === merchantReferenceId
      );
      const participant = attempt
        ? store?.participants.find((p) => p.participant_id === attempt.participant_id)
        : null;
      if (participant?.registration_id) {
        return await triggerRacePassOnVerifiedPayment(participant.registration_id);
      }
      return false;
    }

    const supabase = createSupabaseAdminClient();
    const { data: attempt } = await supabase
      .from("payment_attempts")
      .select("participant_id")
      .eq("merchant_reference_id", merchantReferenceId)
      .maybeSingle();

    if (!attempt?.participant_id) return false;
    const { data: pRow } = await supabase
      .from("participants")
      .select("registration_id")
      .eq("participant_id", attempt.participant_id)
      .maybeSingle();

    if (pRow?.registration_id) {
      return await triggerRacePassOnVerifiedPayment(String(pRow.registration_id));
    }
    return false;
  } catch (err) {
    console.warn(
      `[TheStage1] Background Race Pass lookup failed for ${merchantReferenceId}:`,
      err
    );
    return false;
  }
}
