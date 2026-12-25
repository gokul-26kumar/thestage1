import { randomUUID } from "node:crypto";
import {
  DATA_RETENTION_UNTIL_ISO,
  MAX_PARTICIPANTS,
  PACKAGES,
  type PackageType,
  type PaymentSource,
  type PaymentStatus,
  type TShirtSize,
} from "@/lib/constants";
import { computeParticipantBreakdown } from "@/lib/admin/followups";
import { getAppUrl, getPhonePeMode, getStorageMode } from "@/lib/env";
import { generateMerchantReferenceId, generateRegistrationId } from "@/lib/ids";
import { createStatusToken } from "@/lib/security/status-token";
import { stripDangerousKeys } from "@/lib/security/prototype-guard";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type {
  AdminAuditLogRecord,
  DashboardKpis,
  PaidParticipantReminderItem,
  ParticipantRecord,
  ParticipantWithAttempts,
  PaymentAttemptRecord,
  PaymentAttemptWithParticipant,
  SanitizedPublicStatus,
  WebhookEventRecord,
} from "@/lib/types";
import type { ParticipantFilterInput } from "@/lib/validation/admin";
import { getPackageAmountPaise, type ValidatedRegistration } from "@/lib/validation/registration";

interface MemoryStore {
  participants: ParticipantRecord[];
  paymentAttempts: PaymentAttemptRecord[];
  webhookEvents: WebhookEventRecord[];
  auditLogs: AdminAuditLogRecord[];
}

const globalForDb = globalThis as typeof globalThis & {
  __stage1MemoryStore?: MemoryStore;
};

function getMemoryStore(): MemoryStore {
  if (!globalForDb.__stage1MemoryStore) {
    globalForDb.__stage1MemoryStore = {
      participants: [],
      paymentAttempts: [],
      webhookEvents: [],
      auditLogs: [],
    };
  }
  return globalForDb.__stage1MemoryStore;
}

export class CapacityExceededError extends Error {
  constructor() {
    super(`Registration limit of ${MAX_PARTICIPANTS} participants has been reached.`);
    this.name = "CapacityExceededError";
  }
}

export class ValidationRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValidationRuleError";
  }
}

export class DuplicateUtrError extends Error {
  constructor() {
    super("This UTR / transaction reference is already linked to another registration.");
    this.name = "DuplicateUtrError";
  }
}

export class RegistrationNotFoundError extends Error {
  constructor() {
    super("No matching registration found for the provided details.");
    this.name = "RegistrationNotFoundError";
  }
}

export interface CreatedRegistration {
  participant: ParticipantRecord;
  paymentAttempt: PaymentAttemptRecord;
  statusUrl: string;
}

function maskName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 1) {
    const first = parts[0];
    if (first.length <= 2) return first;
    return `${first.slice(0, 2)}${"*".repeat(Math.min(4, first.length - 2))}`;
  }
  return `${parts[0]} ${parts[parts.length - 1][0]}.`;
}

function maskTxnId(txnId: string | null): string | null {
  if (!txnId) return null;
  if (txnId.length <= 6) return txnId;
  return `${txnId.slice(0, 3)}***${txnId.slice(-4)}`;
}

export function buildPublicStatusDto(
  participant: ParticipantRecord,
  latestAttempt: PaymentAttemptRecord | null
): SanitizedPublicStatus {
  const token = createStatusToken(participant.registration_id);
  const statusUrl = `${getAppUrl()}/payment/status?ref=${encodeURIComponent(
    participant.registration_id
  )}&token=${encodeURIComponent(token)}`;

  const showPayLink =
    latestAttempt?.payment_link &&
    ["link_generated", "link_sent", "pending", "processing"].includes(
      participant.payment_status
    );

  const rawMeta = latestAttempt?.raw_metadata ?? {};
  const submittedUtr =
    typeof rawMeta.submittedUtr === "string" && rawMeta.submittedUtr.trim()
      ? rawMeta.submittedUtr.trim()
      : null;
  const submittedAmountPaise =
    typeof rawMeta.submittedAmountPaise === "number"
      ? rawMeta.submittedAmountPaise
      : null;
  const submittedScreenshot = Boolean(
    typeof rawMeta.paymentScreenshotPath === "string" &&
      rawMeta.paymentScreenshotPath.trim()
  );
  const cashfreeSession =
    rawMeta.gateway === "cashfree" &&
    typeof rawMeta.paymentSessionId === "string" &&
    rawMeta.paymentSessionId.trim() &&
    latestAttempt?.merchant_reference_id &&
    participant.payment_status !== "paid" &&
    participant.payment_status !== "refunded"
      ? {
          orderId: latestAttempt.merchant_reference_id,
          paymentSessionId: rawMeta.paymentSessionId.trim(),
          environment: (rawMeta.cashfreeEnv === "PRODUCTION"
            ? "production"
            : "sandbox") as "sandbox" | "production",
        }
      : null;

  return {
    registrationId: participant.registration_id,
    displayName: maskName(participant.full_name),
    fullName: participant.full_name,
    tshirtSize: participant.tshirt_size,
    packageId: participant.package,
    packageLabel: PACKAGES[participant.package].label,
    amountPaise: participant.amount,
    paymentStatus: participant.payment_status,
    merchantReferenceId: latestAttempt?.merchant_reference_id ?? "",
    paymentLink: showPayLink ? latestAttempt!.payment_link : null,
    transactionIdMasked:
      participant.payment_status === "paid"
        ? maskTxnId(latestAttempt?.transaction_id ?? null)
        : null,
    submittedUtr,
    submittedAmountInr:
      submittedAmountPaise !== null ? Math.round(submittedAmountPaise / 100) : null,
    submittedScreenshot,
    cashfreeSession,
    racePassGenerated: Boolean(
      rawMeta.racePassGenerated || participant.payment_status === "paid"
    ),
    registeredAt: participant.created_at,
    updatedAt: latestAttempt?.updated_at ?? participant.updated_at,
    statusUrl,
  };
}

export async function createRegistrationRecord(
  input: ValidatedRegistration,
  sourceOverride?: PaymentSource
): Promise<CreatedRegistration> {
  const phonePeMode = getPhonePeMode();
  const source: PaymentSource =
    sourceOverride ??
    (phonePeMode === "api" || phonePeMode === "cashfree" || phonePeMode === "payu"
      ? "api"
      : phonePeMode === "mock"
      ? "mock"
      : phonePeMode === "qr"
      ? "manual"
      : "bulk_csv");
  const registrationId = generateRegistrationId();
  const merchantReferenceId = generateMerchantReferenceId(registrationId, 1);
  const amount = getPackageAmountPaise(input.packageId);

  if (getStorageMode() === "memory") {
    const store = getMemoryStore();
    if (store.participants.length >= MAX_PARTICIPANTS) {
      throw new CapacityExceededError();
    }

    const now = new Date().toISOString();
    const participant: ParticipantRecord = {
      participant_id: randomUUID(),
      registration_id: registrationId,
      full_name: input.fullName,
      age: input.age,
      gender: input.gender,
      mobile: input.mobile,
      whatsapp: input.whatsapp,
      email: input.email,
      city: input.city,
      emergency_contact: input.emergencyContact,
      tshirt_size: input.tshirtSize,
      package: input.packageId,
      amount,
      payment_status: "pending",
      privacy_consent: true,
      privacy_consent_at: now,
      expires_at: DATA_RETENTION_UNTIL_ISO,
      created_at: now,
      updated_at: now,
    };

    const attempt: PaymentAttemptRecord = {
      payment_id: randomUUID(),
      participant_id: participant.participant_id,
      merchant_reference_id: merchantReferenceId,
      provider_order_id: null,
      amount,
      payment_status: "pending",
      transaction_id: null,
      payment_link: null,
      source,
      raw_metadata: {},
      created_at: now,
      updated_at: now,
    };

    store.participants.unshift(participant);
    store.paymentAttempts.unshift(attempt);

    const token = createStatusToken(registrationId);
    return {
      participant,
      paymentAttempt: attempt,
      statusUrl: `${getAppUrl()}/payment/status?ref=${encodeURIComponent(
        registrationId
      )}&token=${encodeURIComponent(token)}`,
    };
  }

  const supabase = createSupabaseAdminClient();
  const { data, error } = await supabase.rpc("create_participant_registration", {
    p_registration_id: registrationId,
    p_merchant_reference_id: merchantReferenceId,
    p_full_name: input.fullName,
    p_age: input.age,
    p_gender: input.gender,
    p_mobile: input.mobile,
    p_whatsapp: input.whatsapp,
    p_email: input.email,
    p_city: input.city,
    p_emergency_contact: input.emergencyContact,
    p_tshirt_size: input.tshirtSize,
    p_package: input.packageId,
    p_payment_source: source,
    p_max_capacity: MAX_PARTICIPANTS,
  });

  if (error) {
    if (error.message.includes("CAPACITY_EXCEEDED") || error.code === "P0001") {
      throw new CapacityExceededError();
    }
    throw new Error(`Database error creating registration: ${error.message}`);
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row) {
    throw new Error("Registration RPC returned empty result.");
  }

  const [{ data: participantData, error: pErr }, { data: attemptData, error: aErr }] =
    await Promise.all([
      supabase
        .from("participants")
        .select("*")
        .eq("participant_id", row.participant_id)
        .single(),
      supabase
        .from("payment_attempts")
        .select("*")
        .eq("payment_id", row.payment_id)
        .single(),
    ]);

  if (pErr || !participantData || aErr || !attemptData) {
    throw new Error("Failed to fetch newly created registration record.");
  }

  const token = createStatusToken(registrationId);
  return {
    participant: participantData as ParticipantRecord,
    paymentAttempt: attemptData as PaymentAttemptRecord,
    statusUrl: `${getAppUrl()}/payment/status?ref=${encodeURIComponent(
      registrationId
    )}&token=${encodeURIComponent(token)}`,
  };
}

export async function applyVerifiedPaymentTransition(params: {
  merchantReferenceId: string;
  newStatus: PaymentStatus;
  providerOrderId?: string | null;
  transactionId?: string | null;
  paymentLink?: string | null;
  metadata?: Record<string, unknown>;
}): Promise<{ updated: boolean; attempt: PaymentAttemptRecord | null }> {
  if (params.newStatus === "paid" && (!params.transactionId || !params.transactionId.trim())) {
    throw new ValidationRuleError(
      "A verified transaction_id is required before setting status to Paid."
    );
  }

  if (getStorageMode() === "memory") {
    const store = getMemoryStore();
    const attempt = store.paymentAttempts.find(
      (a) => a.merchant_reference_id === params.merchantReferenceId
    );
    if (!attempt) return { updated: false, attempt: null };

    if (
      attempt.payment_status === "paid" &&
      params.newStatus !== "paid" &&
      params.newStatus !== "refunded"
    ) {
      return { updated: true, attempt };
    }

    const now = new Date().toISOString();
    attempt.payment_status = params.newStatus;
    if (params.providerOrderId) attempt.provider_order_id = params.providerOrderId;
    if (params.transactionId) attempt.transaction_id = params.transactionId;
    if (params.paymentLink) attempt.payment_link = params.paymentLink;
    if (params.metadata) {
      attempt.raw_metadata = stripDangerousKeys({
        ...attempt.raw_metadata,
        ...stripDangerousKeys(params.metadata),
      });
    }
    attempt.updated_at = now;

    const participant = store.participants.find(
      (p) => p.participant_id === attempt.participant_id
    );
    if (participant) {
      participant.payment_status = params.newStatus;
      participant.updated_at = now;
    }

    return { updated: true, attempt };
  }

  const supabase = createSupabaseAdminClient();
  const { data, error } = await supabase.rpc("apply_verified_payment_transition", {
    p_merchant_reference_id: params.merchantReferenceId,
    p_new_status: params.newStatus,
    p_provider_order_id: params.providerOrderId ?? null,
    p_transaction_id: params.transactionId ?? null,
    p_payment_link: params.paymentLink ?? null,
    p_metadata: stripDangerousKeys(params.metadata ?? {}),
  });

  if (error) {
    throw new Error(`Failed to update payment status: ${error.message}`);
  }

  const { data: attempt } = await supabase
    .from("payment_attempts")
    .select("*")
    .eq("merchant_reference_id", params.merchantReferenceId)
    .maybeSingle();

  return {
    updated: Boolean(data),
    attempt: (attempt as PaymentAttemptRecord | null) ?? null,
  };
}

export async function lookupPublicStatus(params: {
  registrationId: string;
  mobile?: string;
  validToken: boolean;
}): Promise<SanitizedPublicStatus | null> {
  await ensureRetentionPurged();
  const normalizedRegId = params.registrationId.trim().toUpperCase();

  if (getStorageMode() === "memory") {
    const store = getMemoryStore();
    const participant = store.participants.find(
      (p) => p.registration_id.toUpperCase() === normalizedRegId
    );
    if (!participant) return null;
    if (!params.validToken && participant.mobile !== params.mobile) {
      return null;
    }

    const attempts = store.paymentAttempts
      .filter((a) => a.participant_id === participant.participant_id)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));

    return buildPublicStatusDto(participant, attempts[0] ?? null);
  }

  const supabase = createSupabaseAdminClient();
  const { data: participant, error } = await supabase
    .from("participants")
    .select("*")
    .eq("registration_id", normalizedRegId)
    .maybeSingle();

  if (error || !participant) return null;
  const typedParticipant = participant as ParticipantRecord;
  if (!params.validToken && typedParticipant.mobile !== params.mobile) {
    return null;
  }

  const { data: attempt } = await supabase
    .from("payment_attempts")
    .select("*")
    .eq("participant_id", typedParticipant.participant_id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  return buildPublicStatusDto(
    typedParticipant,
    (attempt as PaymentAttemptRecord | null) ?? null
  );
}

export async function submitQrPaymentUtr(params: {
  registrationId: string;
  mobile?: string;
  validToken: boolean;
  packageId: PackageType;
  paidAmountInr: number;
  utr: string;
  paymentScreenshotPath?: string | null;
  paymentScreenshotMime?: string | null;
}): Promise<SanitizedPublicStatus> {
  await ensureRetentionPurged();
  const normalizedRegId = params.registrationId.trim().toUpperCase();
  const cleanUtr = params.utr.trim().toUpperCase().replace(/\s+/g, "");
  const expectedPkg = PACKAGES[params.packageId];

  if (params.paidAmountInr !== expectedPkg.amountInr) {
    throw new ValidationRuleError(
      `Selected fee ₹${params.paidAmountInr} does not match ${expectedPkg.label} (₹${expectedPkg.amountInr}).`
    );
  }

  let participant: ParticipantRecord | null = null;
  let attempt: PaymentAttemptRecord | null = null;

  if (getStorageMode() === "memory") {
    const store = getMemoryStore();
    participant =
      store.participants.find(
        (p) => p.registration_id.toUpperCase() === normalizedRegId
      ) ?? null;

    if (!participant || (!params.validToken && participant.mobile !== params.mobile)) {
      throw new RegistrationNotFoundError();
    }

    const attempts = store.paymentAttempts
      .filter((a) => a.participant_id === participant!.participant_id)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
    attempt = attempts[0] ?? null;

    if (!attempt) {
      throw new RegistrationNotFoundError();
    }

    const duplicate = store.paymentAttempts.find((a) => {
      if (a.participant_id === participant!.participant_id) return false;
      const prevTxn = a.transaction_id?.trim().toUpperCase();
      const prevUtr =
        typeof a.raw_metadata?.submittedUtr === "string"
          ? a.raw_metadata.submittedUtr.trim().toUpperCase()
          : null;
      return prevTxn === cleanUtr || prevUtr === cleanUtr;
    });

    if (duplicate) {
      throw new DuplicateUtrError();
    }
  } else {
    const supabase = createSupabaseAdminClient();
    const { data: pRow, error: pErr } = await supabase
      .from("participants")
      .select("*")
      .eq("registration_id", normalizedRegId)
      .maybeSingle();

    if (pErr || !pRow) {
      throw new RegistrationNotFoundError();
    }
    participant = pRow as ParticipantRecord;

    if (!params.validToken && participant.mobile !== params.mobile) {
      throw new RegistrationNotFoundError();
    }

    const { data: aRow } = await supabase
      .from("payment_attempts")
      .select("*")
      .eq("participant_id", participant.participant_id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    attempt = (aRow as PaymentAttemptRecord | null) ?? null;
    if (!attempt) {
      throw new RegistrationNotFoundError();
    }

    // Prevent another participant from claiming the same UTR / transaction ID
    const { data: dupRows, error: dupErr } = await supabase
      .from("payment_attempts")
      .select("participant_id, merchant_reference_id")
      .neq("participant_id", participant.participant_id)
      .or(`transaction_id.eq.${cleanUtr},raw_metadata->>submittedUtr.eq.${cleanUtr}`)
      .limit(1);

    if (dupErr) {
      throw new Error(`Unable to validate UTR uniqueness: ${dupErr.message}`);
    }
    if ((dupRows ?? []).length > 0) {
      throw new DuplicateUtrError();
    }
  }

  if (participant.package !== params.packageId || participant.amount !== expectedPkg.amountPaise) {
    throw new ValidationRuleError(
      `Registration ${participant.registration_id} belongs to ${PACKAGES[participant.package].label} (₹${PACKAGES[participant.package].amountInr}), not ${expectedPkg.label} (₹${expectedPkg.amountInr}).`
    );
  }

  if (participant.payment_status === "paid") {
    return buildPublicStatusDto(participant, attempt);
  }

  const transition = await applyVerifiedPaymentTransition({
    merchantReferenceId: attempt.merchant_reference_id,
    newStatus: "processing",
    metadata: {
      paymentMethod: "qr_upi",
      submittedUtr: cleanUtr,
      submittedAmountPaise: expectedPkg.amountPaise,
      submittedPackageId: participant.package,
      ...(params.paymentScreenshotPath
        ? {
            paymentScreenshotPath: params.paymentScreenshotPath,
            paymentScreenshotMime: params.paymentScreenshotMime ?? "image/jpeg",
            paymentScreenshotUploadedAt: new Date().toISOString(),
          }
        : {}),
      submittedAt: new Date().toISOString(),
    },
  });

  const updatedAttempt = transition.attempt ?? attempt;
  const updatedParticipant: ParticipantRecord = {
    ...participant,
    payment_status: updatedAttempt.payment_status,
    updated_at: updatedAttempt.updated_at,
  };

  return buildPublicStatusDto(updatedParticipant, updatedAttempt);
}

export async function recordWebhookEventIdempotent(input: {
  idempotencyKey: string;
  providerOrderId: string | null;
  merchantReferenceId: string | null;
  eventType: string;
  signatureVerified: boolean;
  payload: Record<string, unknown>;
}): Promise<{ duplicate: boolean; eventId: string }> {
  const now = new Date().toISOString();

  if (getStorageMode() === "memory") {
    const store = getMemoryStore();
    const existing = store.webhookEvents.find(
      (e) => e.idempotency_key === input.idempotencyKey
    );
    if (existing) {
      return { duplicate: true, eventId: existing.event_id };
    }

    const record: WebhookEventRecord = {
      event_id: randomUUID(),
      idempotency_key: input.idempotencyKey,
      provider_order_id: input.providerOrderId,
      merchant_reference_id: input.merchantReferenceId,
      event_type: input.eventType,
      signature_verified: input.signatureVerified,
      payload: input.payload,
      processed_at: now,
      created_at: now,
    };
    store.webhookEvents.unshift(record);
    return { duplicate: false, eventId: record.event_id };
  }

  const supabase = createSupabaseAdminClient();
  const { data: existing } = await supabase
    .from("webhook_events")
    .select("event_id")
    .eq("idempotency_key", input.idempotencyKey)
    .maybeSingle();

  if (existing) {
    return { duplicate: true, eventId: existing.event_id as string };
  }

  const { data, error } = await supabase
    .from("webhook_events")
    .insert({
      idempotency_key: input.idempotencyKey,
      provider_order_id: input.providerOrderId,
      merchant_reference_id: input.merchantReferenceId,
      event_type: input.eventType,
      signature_verified: input.signatureVerified,
      payload: input.payload,
      processed_at: now,
    })
    .select("event_id")
    .single();

  if (error) {
    if (error.code === "23505") {
      return { duplicate: true, eventId: "duplicate" };
    }
    throw new Error(`Failed to record webhook event: ${error.message}`);
  }

  return { duplicate: false, eventId: data.event_id as string };
}

export async function getRemainingCapacitySummary(): Promise<{
  totalRegistrations: number;
  remainingCapacity: number;
  maxCapacity: number;
}> {
  await ensureRetentionPurged();
  if (getStorageMode() === "memory") {
    const total = getMemoryStore().participants.length;
    return {
      totalRegistrations: total,
      remainingCapacity: Math.max(0, MAX_PARTICIPANTS - total),
      maxCapacity: MAX_PARTICIPANTS,
    };
  }

  const supabase = createSupabaseAdminClient();
  const { count, error } = await supabase
    .from("participants")
    .select("participant_id", { count: "exact", head: true });

  if (error) {
    throw new Error(`Failed to read capacity: ${error.message}`);
  }

  const total = count ?? 0;
  return {
    totalRegistrations: total,
    remainingCapacity: Math.max(0, MAX_PARTICIPANTS - total),
    maxCapacity: MAX_PARTICIPANTS,
  };
}

export async function getDashboardKpis(): Promise<DashboardKpis> {
  await ensureRetentionPurged();
  if (getStorageMode() === "memory") {
    const participants = getMemoryStore().participants;
    const paid = participants.filter((p) => p.payment_status === "paid");
    const pending = participants.filter((p) =>
      ["pending", "link_generated", "link_sent", "processing"].includes(p.payment_status)
    );
    const failed = participants.filter((p) =>
      ["failed", "expired"].includes(p.payment_status)
    );
    const revenue = paid.reduce((sum, p) => sum + p.amount, 0);

    return {
      totalRegistrations: participants.length,
      paidRegistrations: paid.length,
      pendingPayments: pending.length,
      failedPayments: failed.length,
      totalRevenuePaise: revenue,
      remainingCapacity: Math.max(0, MAX_PARTICIPANTS - participants.length),
      maxCapacity: MAX_PARTICIPANTS,
      breakdown: computeParticipantBreakdown(participants),
    };
  }

  const supabase = createSupabaseAdminClient();
  const { data, error } = await supabase
    .from("participants")
    .select("payment_status, amount, package, tshirt_size");

  if (error) {
    throw new Error(`Failed to compute KPIs: ${error.message}`);
  }

  const rows = (data ?? []) as Array<{
    payment_status: PaymentStatus;
    amount: number;
    package: PackageType;
    tshirt_size: TShirtSize;
  }>;
  let paidCount = 0;
  let pendingCount = 0;
  let failedCount = 0;
  let totalRevenuePaise = 0;

  for (const row of rows) {
    if (row.payment_status === "paid") {
      paidCount += 1;
      totalRevenuePaise += row.amount;
    } else if (
      ["pending", "link_generated", "link_sent", "processing"].includes(row.payment_status)
    ) {
      pendingCount += 1;
    } else if (["failed", "expired"].includes(row.payment_status)) {
      failedCount += 1;
    }
  }

  return {
    totalRegistrations: rows.length,
    paidRegistrations: paidCount,
    pendingPayments: pendingCount,
    failedPayments: failedCount,
    totalRevenuePaise,
    remainingCapacity: Math.max(0, MAX_PARTICIPANTS - rows.length),
    maxCapacity: MAX_PARTICIPANTS,
    breakdown: computeParticipantBreakdown(rows),
  };
}

export async function listParticipants(
  filter: ParticipantFilterInput
): Promise<{ items: ParticipantRecord[]; total: number }> {
  await ensureRetentionPurged();
  if (getStorageMode() === "memory") {
    let rows = [...getMemoryStore().participants];

    if (filter.search) {
      const q = filter.search.toLowerCase();
      rows = rows.filter(
        (p) =>
          p.full_name.toLowerCase().includes(q) ||
          p.mobile.includes(q) ||
          p.registration_id.toLowerCase().includes(q)
      );
    }
    if (filter.packageId !== "all") {
      rows = rows.filter((p) => p.package === filter.packageId);
    }
    if (filter.tshirtSize !== "all") {
      rows = rows.filter((p) => p.tshirt_size === filter.tshirtSize);
    }
    if (filter.paymentStatus !== "all") {
      rows = rows.filter((p) => p.payment_status === filter.paymentStatus);
    }
    if (filter.dateFrom) {
      rows = rows.filter((p) => p.created_at.slice(0, 10) >= filter.dateFrom);
    }
    if (filter.dateTo) {
      rows = rows.filter((p) => p.created_at.slice(0, 10) <= filter.dateTo);
    }

    const total = rows.length;
    const start = (filter.page - 1) * filter.pageSize;
    return {
      items: rows.slice(start, start + filter.pageSize),
      total,
    };
  }

  const supabase = createSupabaseAdminClient();
  let query = supabase
    .from("participants")
    .select("*", { count: "exact" })
    .order("created_at", { ascending: false });

  if (filter.search) {
    const clean = filter.search.replace(/[,%()]/g, "").trim();
    if (clean) {
      query = query.or(
        `full_name.ilike.%${clean}%,mobile.ilike.%${clean}%,registration_id.ilike.%${clean}%`
      );
    }
  }
  if (filter.packageId !== "all") {
    query = query.eq("package", filter.packageId);
  }
  if (filter.tshirtSize !== "all") {
    query = query.eq("tshirt_size", filter.tshirtSize);
  }
  if (filter.paymentStatus !== "all") {
    query = query.eq("payment_status", filter.paymentStatus);
  }
  if (filter.dateFrom) {
    query = query.gte("created_at", `${filter.dateFrom}T00:00:00.000Z`);
  }
  if (filter.dateTo) {
    query = query.lte("created_at", `${filter.dateTo}T23:59:59.999Z`);
  }

  const from = (filter.page - 1) * filter.pageSize;
  const to = from + filter.pageSize - 1;
  const { data, count, error } = await query.range(from, to);

  if (error) {
    throw new Error(`Failed to list participants: ${error.message}`);
  }

  return {
    items: (data ?? []) as ParticipantRecord[],
    total: count ?? 0,
  };
}

export async function getParticipantDetail(
  participantIdOrRegId: string
): Promise<ParticipantWithAttempts | null> {
  const cleanId = participantIdOrRegId.trim();
  const isRegId = /^TS1-/i.test(cleanId);

  if (getStorageMode() === "memory") {
    const store = getMemoryStore();
    const participant = store.participants.find((p) =>
      isRegId
        ? p.registration_id.toUpperCase() === cleanId.toUpperCase()
        : p.participant_id === cleanId
    );
    if (!participant) return null;
    const paymentAttempts = store.paymentAttempts
      .filter((a) => a.participant_id === participant.participant_id)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
    return { participant, paymentAttempts };
  }

  const supabase = createSupabaseAdminClient();
  let participantQuery = supabase.from("participants").select("*");
  participantQuery = isRegId
    ? participantQuery.eq("registration_id", cleanId.toUpperCase())
    : participantQuery.eq("participant_id", cleanId);

  const { data: participant, error: pErr } = await participantQuery.maybeSingle();
  if (pErr || !participant) return null;

  const typedParticipant = participant as ParticipantRecord;
  const { data: attempts, error: aErr } = await supabase
    .from("payment_attempts")
    .select("*")
    .eq("participant_id", typedParticipant.participant_id)
    .order("created_at", { ascending: false });

  if (aErr) throw new Error(`Failed to load payment attempts: ${aErr.message}`);

  return {
    participant: typedParticipant,
    paymentAttempts: (attempts ?? []) as PaymentAttemptRecord[],
  };
}

export async function listPaymentAttempts(params?: {
  status?: PaymentStatus | "all";
  search?: string;
  limit?: number;
}): Promise<PaymentAttemptWithParticipant[]> {
  const limit = params?.limit ?? 100;

  if (getStorageMode() === "memory") {
    const store = getMemoryStore();
    let results: PaymentAttemptWithParticipant[] = store.paymentAttempts.map((attempt) => {
      const p = store.participants.find(
        (item) => item.participant_id === attempt.participant_id
      );
      return {
        ...attempt,
        participant: p
          ? {
              registration_id: p.registration_id,
              full_name: p.full_name,
              mobile: p.mobile,
              whatsapp: p.whatsapp,
              email: p.email,
              package: p.package,
            }
          : null,
      };
    });

    if (params?.status && params.status !== "all") {
      results = results.filter((r) => r.payment_status === params.status);
    }
    if (params?.search) {
      const q = params.search.toLowerCase();
      results = results.filter(
        (r) =>
          r.merchant_reference_id.toLowerCase().includes(q) ||
          (r.transaction_id?.toLowerCase().includes(q) ?? false) ||
          (r.participant?.registration_id.toLowerCase().includes(q) ?? false) ||
          (r.participant?.full_name.toLowerCase().includes(q) ?? false)
      );
    }

    return results.slice(0, limit);
  }

  const supabase = createSupabaseAdminClient();
  let query = supabase
    .from("payment_attempts")
    .select(
      "*, participant:participants(registration_id, full_name, mobile, whatsapp, email, package)"
    )
    .order("created_at", { ascending: false })
    .limit(limit);

  if (params?.status && params.status !== "all") {
    query = query.eq("payment_status", params.status);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(`Failed to list payment attempts: ${error.message}`);
  }

  let rows = (data ?? []) as PaymentAttemptWithParticipant[];
  if (params?.search) {
    const q = params.search.toLowerCase();
    rows = rows.filter(
      (r) =>
        r.merchant_reference_id.toLowerCase().includes(q) ||
        (r.transaction_id?.toLowerCase().includes(q) ?? false) ||
        (r.participant?.registration_id.toLowerCase().includes(q) ?? false) ||
        (r.participant?.full_name.toLowerCase().includes(q) ?? false)
    );
  }

  return rows;
}

export async function getPaymentAttemptByMerchantRef(
  merchantReferenceId: string
): Promise<PaymentAttemptRecord | null> {
  if (getStorageMode() === "memory") {
    return (
      getMemoryStore().paymentAttempts.find(
        (a) => a.merchant_reference_id === merchantReferenceId
      ) ?? null
    );
  }

  const supabase = createSupabaseAdminClient();
  const { data } = await supabase
    .from("payment_attempts")
    .select("*")
    .eq("merchant_reference_id", merchantReferenceId)
    .maybeSingle();

  return (data as PaymentAttemptRecord | null) ?? null;
}

export async function writeAdminAuditLog(entry: {
  adminUserId: string;
  adminEmail: string;
  action: string;
  targetTable: string;
  targetId: string;
  previousState?: Record<string, unknown> | null;
  newState?: Record<string, unknown> | null;
  reason?: string | null;
  ipAddress?: string | null;
}): Promise<void> {
  const now = new Date().toISOString();

  if (getStorageMode() === "memory") {
    getMemoryStore().auditLogs.unshift({
      audit_id: randomUUID(),
      admin_user_id: entry.adminUserId,
      admin_email: entry.adminEmail,
      action: entry.action,
      target_table: entry.targetTable,
      target_id: entry.targetId,
      previous_state: entry.previousState ?? null,
      new_state: entry.newState ?? null,
      reason: entry.reason ?? null,
      ip_address: entry.ipAddress ?? null,
      created_at: now,
    });
    return;
  }

  const supabase = createSupabaseAdminClient();
  const { error } = await supabase.from("admin_audit_logs").insert({
    admin_user_id: entry.adminUserId,
    admin_email: entry.adminEmail,
    action: entry.action,
    target_table: entry.targetTable,
    target_id: entry.targetId,
    previous_state: entry.previousState ?? null,
    new_state: entry.newState ?? null,
    reason: entry.reason ?? null,
    ip_address: entry.ipAddress ?? null,
  });

  if (error) {
    throw new Error(`Failed to write audit log: ${error.message}`);
  }
}

export async function listRecentAuditLogs(limit = 20): Promise<AdminAuditLogRecord[]> {
  if (getStorageMode() === "memory") {
    return getMemoryStore().auditLogs.slice(0, limit);
  }

  const supabase = createSupabaseAdminClient();
  const { data, error } = await supabase
    .from("admin_audit_logs")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    throw new Error(`Failed to load audit logs: ${error.message}`);
  }

  return (data ?? []) as AdminAuditLogRecord[];
}

export async function purgeExpiredParticipants(nowMs = Date.now()): Promise<number> {
  if (getStorageMode() === "memory") {
    const store = getMemoryStore();
    const expiredIds = new Set<string>();

    for (const p of store.participants) {
      const expMs = Date.parse(p.expires_at || DATA_RETENTION_UNTIL_ISO);
      if (Number.isFinite(expMs) && expMs <= nowMs) {
        expiredIds.add(p.participant_id);
      }
    }

    if (expiredIds.size === 0) return 0;

    store.participants = store.participants.filter(
      (p) => !expiredIds.has(p.participant_id)
    );
    store.paymentAttempts = store.paymentAttempts.filter(
      (a) => !expiredIds.has(a.participant_id)
    );

    store.auditLogs.unshift({
      audit_id: randomUUID(),
      admin_user_id: "00000000-0000-0000-0000-000000000000",
      admin_email: "system-retention@thestage1.in",
      action: "AUTO_RETENTION_PURGE",
      target_table: "participants",
      target_id: "expired_after_2027_02_20",
      previous_state: null,
      new_state: { deletedCount: expiredIds.size, purgedAt: new Date(nowMs).toISOString() },
      reason: "Automatic participant data deletion after February 20, 2027 retention window",
      ip_address: null,
      created_at: new Date(nowMs).toISOString(),
    });

    return expiredIds.size;
  }

  const supabase = createSupabaseAdminClient();
  const { data, error } = await supabase.rpc("purge_expired_participants");
  if (error) {
    throw new Error(`Failed to purge expired participants: ${error.message}`);
  }
  return typeof data === "number" ? data : 0;
}

let lastAutoPurgeCheckMs = 0;

export async function ensureRetentionPurged(): Promise<void> {
  const cutoffMs = Date.parse(DATA_RETENTION_UNTIL_ISO);
  const now = Date.now();
  if (now <= cutoffMs) return;
  if (now - lastAutoPurgeCheckMs < 60_000) return;
  lastAutoPurgeCheckMs = now;
  await purgeExpiredParticipants(now);
}

export async function resolveMerchantReferenceId(
  refOrProviderOrderId: string
): Promise<string> {
  const clean = refOrProviderOrderId.trim();
  if (!clean) return clean;

  if (getStorageMode() === "memory") {
    const found = getMemoryStore().paymentAttempts.find(
      (a) => a.merchant_reference_id === clean || a.provider_order_id === clean
    );
    return found?.merchant_reference_id || clean;
  }

  const supabase = createSupabaseAdminClient();
  const { data } = await supabase
    .from("payment_attempts")
    .select("merchant_reference_id")
    .or(`merchant_reference_id.eq.${clean},provider_order_id.eq.${clean}`)
    .limit(1)
    .maybeSingle();

  return (data?.merchant_reference_id as string | undefined) || clean;
}

export async function createManualCashRegistration(
  input: ValidatedRegistration,
  cashReceiptRef?: string
): Promise<CreatedRegistration & { receiptRef: string }> {
  const created = await createRegistrationRecord(input, "manual");
  const cleanRef = (cashReceiptRef || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "-");
  const receiptRef =
    cleanRef ||
    `CASH-${created.participant.registration_id.replace(/^TS1-/, "")}-${Date.now()
      .toString()
      .slice(-4)}`;

  const synced = await applyVerifiedPaymentTransition({
    merchantReferenceId: created.paymentAttempt.merchant_reference_id,
    newStatus: "paid",
    transactionId: receiptRef,
    metadata: {
      paymentMethod: "cash_offline",
      addedByAdmin: true,
      cashReceiptRef: receiptRef,
      collectedAt: new Date().toISOString(),
    },
  });

  const finalAttempt = synced.attempt ?? {
    ...created.paymentAttempt,
    payment_status: "paid" as const,
    transaction_id: receiptRef,
  };
  const finalParticipant: ParticipantRecord = {
    ...created.participant,
    payment_status: "paid",
    updated_at: finalAttempt.updated_at,
  };

  return {
    participant: finalParticipant,
    paymentAttempt: finalAttempt,
    statusUrl: created.statusUrl,
    receiptRef,
  };
}

export async function getParticipantWithLatestAttemptByRegId(
  registrationId: string
): Promise<{
  participant: ParticipantRecord;
  latestAttempt: PaymentAttemptRecord | null;
  attemptCount: number;
} | null> {
  const normalizedRegId = registrationId.trim().toUpperCase();

  if (getStorageMode() === "memory") {
    const store = getMemoryStore();
    const participant = store.participants.find(
      (p) => p.registration_id.toUpperCase() === normalizedRegId
    );
    if (!participant) return null;
    const attempts = store.paymentAttempts
      .filter((a) => a.participant_id === participant.participant_id)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
    return {
      participant,
      latestAttempt: attempts[0] ?? null,
      attemptCount: attempts.length,
    };
  }

  const supabase = createSupabaseAdminClient();
  const { data: participant, error } = await supabase
    .from("participants")
    .select("*")
    .eq("registration_id", normalizedRegId)
    .maybeSingle();

  if (error || !participant) return null;

  const { data: attempts } = await supabase
    .from("payment_attempts")
    .select("*")
    .eq("participant_id", (participant as ParticipantRecord).participant_id)
    .order("created_at", { ascending: false });

  const typedAttempts = (attempts ?? []) as PaymentAttemptRecord[];
  return {
    participant: participant as ParticipantRecord,
    latestAttempt: typedAttempts[0] ?? null,
    attemptCount: typedAttempts.length,
  };
}

export async function createRetryPaymentAttempt(params: {
  participantId: string;
  registrationId: string;
  amount: number;
  source: PaymentSource;
  attemptNumber: number;
  metadata?: Record<string, unknown>;
}): Promise<PaymentAttemptRecord> {
  const merchantReferenceId = generateMerchantReferenceId(
    params.registrationId,
    params.attemptNumber
  );
  const now = new Date().toISOString();

  if (getStorageMode() === "memory") {
    const store = getMemoryStore();
    const attempt: PaymentAttemptRecord = {
      payment_id: randomUUID(),
      participant_id: params.participantId,
      merchant_reference_id: merchantReferenceId,
      provider_order_id: null,
      amount: params.amount,
      payment_status: "pending",
      transaction_id: null,
      payment_link: null,
      source: params.source,
      raw_metadata: params.metadata ?? {},
      created_at: now,
      updated_at: now,
    };
    store.paymentAttempts.unshift(attempt);
    const participant = store.participants.find(
      (p) => p.participant_id === params.participantId
    );
    if (participant && participant.payment_status !== "paid") {
      participant.payment_status = "pending";
      participant.updated_at = now;
    }
    return attempt;
  }

  const supabase = createSupabaseAdminClient();
  const { data, error } = await supabase
    .from("payment_attempts")
    .insert({
      participant_id: params.participantId,
      merchant_reference_id: merchantReferenceId,
      amount: params.amount,
      payment_status: "pending",
      source: params.source,
      raw_metadata: params.metadata ?? {},
    })
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(
      `Failed to create retry payment attempt: ${error?.message || "unknown error"}`
    );
  }

  await supabase
    .from("participants")
    .update({ payment_status: "pending", updated_at: now })
    .eq("participant_id", params.participantId)
    .neq("payment_status", "paid");

  return data as PaymentAttemptRecord;
}

export async function updateAttemptMetadata(
  merchantReferenceId: string,
  metadataPatch: Record<string, unknown>
): Promise<PaymentAttemptRecord | null> {
  const now = new Date().toISOString();

  if (getStorageMode() === "memory") {
    const attempt = getMemoryStore().paymentAttempts.find(
      (a) => a.merchant_reference_id === merchantReferenceId
    );
    if (!attempt) return null;
    attempt.raw_metadata = stripDangerousKeys({
      ...attempt.raw_metadata,
      ...stripDangerousKeys(metadataPatch),
    });
    attempt.updated_at = now;
    return attempt;
  }

  const supabase = createSupabaseAdminClient();
  const { data: existing, error: fetchErr } = await supabase
    .from("payment_attempts")
    .select("*")
    .eq("merchant_reference_id", merchantReferenceId)
    .maybeSingle();

  if (fetchErr || !existing) return null;
  const currentMeta =
    (existing as PaymentAttemptRecord).raw_metadata &&
    typeof (existing as PaymentAttemptRecord).raw_metadata === "object"
      ? (existing as PaymentAttemptRecord).raw_metadata
      : {};

  const { data: updated, error: updateErr } = await supabase
    .from("payment_attempts")
    .update({
      raw_metadata: stripDangerousKeys({
        ...currentMeta,
        ...stripDangerousKeys(metadataPatch),
      }),
      updated_at: now,
    })
    .eq("merchant_reference_id", merchantReferenceId)
    .select("*")
    .single();

  if (updateErr) {
    throw new Error(`Failed to update attempt metadata: ${updateErr.message}`);
  }

  return updated as PaymentAttemptRecord;
}

export async function listFollowUpPaymentAttempts(
  limit = 40
): Promise<PaymentAttemptWithParticipant[]> {
  const all = await listPaymentAttempts({ status: "all", limit: Math.max(limit * 3, 120) });
  const seenParticipants = new Set<string>();
  const paidParticipantIds = new Set<string>();

  for (const row of all) {
    if (row.payment_status === "paid") {
      paidParticipantIds.add(row.participant_id);
    }
  }

  const followUps: PaymentAttemptWithParticipant[] = [];
  for (const row of all) {
    if (paidParticipantIds.has(row.participant_id)) continue;
    if (seenParticipants.has(row.participant_id)) continue;
    seenParticipants.add(row.participant_id);
    if (
      ["failed", "expired", "pending", "link_generated", "link_sent", "processing"].includes(
        row.payment_status
      )
    ) {
      followUps.push(row);
    }
    if (followUps.length >= limit) break;
  }

  return followUps;
}

export async function listPaidParticipantsForReminders(): Promise<
  PaidParticipantReminderItem[]
> {
  await ensureRetentionPurged();
  const appUrl = getAppUrl();

  const buildRow = (
    p: ParticipantRecord,
    attempt: PaymentAttemptRecord | null
  ): PaidParticipantReminderItem => {
    const meta = attempt?.raw_metadata ?? {};
    const token = createStatusToken(p.registration_id);
    return {
      participant_id: p.participant_id,
      registration_id: p.registration_id,
      full_name: p.full_name,
      mobile: p.mobile,
      whatsapp: p.whatsapp,
      email: p.email,
      city: p.city,
      tshirt_size: p.tshirt_size,
      package: p.package,
      amount: p.amount,
      source: attempt?.source ?? "api",
      merchant_reference_id: attempt?.merchant_reference_id ?? "",
      transaction_id: attempt?.transaction_id ?? null,
      paidAt: attempt?.updated_at ?? p.updated_at,
      statusUrl: `${appUrl}/payment/status?ref=${encodeURIComponent(
        p.registration_id
      )}&token=${encodeURIComponent(token)}`,
      racePassGenerated: Boolean(meta.racePassGenerated || p.payment_status === "paid"),
      confirmationSentAt:
        typeof meta.confirmationSentAt === "string" ? meta.confirmationSentAt : null,
      confirmationEmailSentAt:
        typeof meta.confirmationEmailSentAt === "string"
          ? meta.confirmationEmailSentAt
          : null,
      reminderJan8SentAt:
        typeof meta.reminderJan8SentAt === "string" ? meta.reminderJan8SentAt : null,
      reminderJan9SentAt:
        typeof meta.reminderJan9SentAt === "string" ? meta.reminderJan9SentAt : null,
      lastReminderChannel:
        typeof meta.lastReminderChannel === "string" ? meta.lastReminderChannel : null,
    };
  };

  if (getStorageMode() === "memory") {
    const store = getMemoryStore();
    return store.participants
      .filter((p) => p.payment_status === "paid")
      .map((p) => {
        const attempts = store.paymentAttempts
          .filter((a) => a.participant_id === p.participant_id)
          .sort((a, b) => {
            if (a.payment_status === "paid" && b.payment_status !== "paid") return -1;
            if (b.payment_status === "paid" && a.payment_status !== "paid") return 1;
            return b.created_at.localeCompare(a.created_at);
          });
        return buildRow(p, attempts[0] ?? null);
      });
  }

  const supabase = createSupabaseAdminClient();
  const [{ data: participants, error: pErr }, { data: attempts, error: aErr }] =
    await Promise.all([
      supabase
        .from("participants")
        .select("*")
        .eq("payment_status", "paid")
        .order("updated_at", { ascending: false }),
      supabase
        .from("payment_attempts")
        .select("*")
        .eq("payment_status", "paid")
        .order("updated_at", { ascending: false }),
    ]);

  if (pErr) {
    throw new Error(`Failed to load paid participants: ${pErr.message}`);
  }
  if (aErr) {
    throw new Error(`Failed to load paid attempts: ${aErr.message}`);
  }

  const attemptByParticipant = new Map<string, PaymentAttemptRecord>();
  for (const rawAttempt of (attempts ?? []) as PaymentAttemptRecord[]) {
    if (!attemptByParticipant.has(rawAttempt.participant_id)) {
      attemptByParticipant.set(rawAttempt.participant_id, rawAttempt);
    }
  }

  return ((participants ?? []) as ParticipantRecord[]).map((p) =>
    buildRow(p, attemptByParticipant.get(p.participant_id) ?? null)
  );
}

export async function deleteParticipantRecord(identifier: {
  participantId?: string;
  registrationId?: string;
}): Promise<{
  deleted: ParticipantRecord;
  attemptsDeleted: number;
} | null> {
  const cleanParticipantId = identifier.participantId?.trim() || "";
  const cleanRegId = identifier.registrationId?.trim().toUpperCase() || "";
  if (!cleanParticipantId && !cleanRegId) return null;

  if (getStorageMode() === "memory") {
    const store = getMemoryStore();
    const index = store.participants.findIndex((p) =>
      cleanParticipantId
        ? p.participant_id === cleanParticipantId
        : p.registration_id.toUpperCase() === cleanRegId
    );
    if (index === -1) return null;

    const deleted = store.participants[index]!;
    store.participants.splice(index, 1);

    const beforeCount = store.paymentAttempts.length;
    store.paymentAttempts = store.paymentAttempts.filter(
      (a) => a.participant_id !== deleted.participant_id
    );
    const attemptsDeleted = beforeCount - store.paymentAttempts.length;

    const globalPassCache = (globalThis as typeof globalThis & {
      __stage1RacePassCache?: Map<string, Buffer>;
    }).__stage1RacePassCache;
    globalPassCache?.delete(deleted.registration_id);

    return { deleted, attemptsDeleted };
  }

  const supabase = createSupabaseAdminClient();
  let query = supabase.from("participants").select("*");
  query = cleanParticipantId
    ? query.eq("participant_id", cleanParticipantId)
    : query.eq("registration_id", cleanRegId);

  const { data: participant, error: pErr } = await query.maybeSingle();
  if (pErr) {
    throw new Error(`Failed looking up participant to delete: ${pErr.message}`);
  }
  if (!participant) return null;

  const typedParticipant = participant as ParticipantRecord;
  const { data: attempts } = await supabase
    .from("payment_attempts")
    .select("payment_id, raw_metadata")
    .eq("participant_id", typedParticipant.participant_id);

  const typedAttempts = (attempts ?? []) as Array<{
    payment_id: string;
    raw_metadata?: Record<string, unknown>;
  }>;

  const { error: delAttemptsErr } = await supabase
    .from("payment_attempts")
    .delete()
    .eq("participant_id", typedParticipant.participant_id);

  if (delAttemptsErr) {
    throw new Error(
      `Failed deleting participant payment attempts: ${delAttemptsErr.message}`
    );
  }

  const { error: delParticipantErr } = await supabase
    .from("participants")
    .delete()
    .eq("participant_id", typedParticipant.participant_id);

  if (delParticipantErr) {
    throw new Error(`Failed deleting participant: ${delParticipantErr.message}`);
  }

  // Best-effort cleanup of stored Race Pass PNGs and uploaded QR screenshots
  const regId = typedParticipant.registration_id;
  await supabase.storage
    .from("race-passes")
    .remove([`passes/${regId}.png`, `passes/${regId}-v2.png`])
    .catch(() => {});

  const proofPaths = typedAttempts
    .map((a) =>
      a.raw_metadata && typeof a.raw_metadata.paymentScreenshotPath === "string"
        ? a.raw_metadata.paymentScreenshotPath.trim()
        : ""
    )
    .filter(Boolean);
  if (proofPaths.length > 0) {
    await supabase.storage
      .from("payment-proofs")
      .remove(proofPaths)
      .catch(() => {});
  }

  return {
    deleted: typedParticipant,
    attemptsDeleted: typedAttempts.length,
  };
}

export async function deleteUnpaidParticipantsBulk(registrationIds: string[]): Promise<{
  deleted: Array<{ participantId: string; registrationId: string; fullName: string }>;
  skippedPaid: string[];
  notFound: string[];
}> {
  const uniqueIds = Array.from(
    new Set(registrationIds.map((id) => id.trim().toUpperCase()).filter(Boolean))
  );

  const deleted: Array<{ participantId: string; registrationId: string; fullName: string }> = [];
  const skippedPaid: string[] = [];
  const notFound: string[] = [];

  for (const regId of uniqueIds) {
    const detail = await getParticipantDetail(regId);
    if (!detail) {
      notFound.push(regId);
      continue;
    }
    if (detail.participant.payment_status === "paid") {
      skippedPaid.push(regId);
      continue;
    }
    const res = await deleteParticipantRecord({ registrationId: regId });
    if (res) {
      deleted.push({
        participantId: res.deleted.participant_id,
        registrationId: res.deleted.registration_id,
        fullName: res.deleted.full_name,
      });
    } else {
      notFound.push(regId);
    }
  }

  return { deleted, skippedPaid, notFound };
}
