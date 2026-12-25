import { TSHIRT_SIZES, type PackageType, type PaymentStatus, type TShirtSize } from "@/lib/constants";
import type {
  DashboardBreakdown,
  PaidParticipantReminderItem,
  PaymentAttemptWithParticipant,
} from "@/lib/types";

function normalizePhoneLast10(value?: string | null): string {
  const digits = (value || "").replace(/\D/g, "");
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

function normalizeEmail(value?: string | null): string {
  return (value || "").trim().toLowerCase();
}

export function computeParticipantBreakdown(
  rows: Array<{
    payment_status: PaymentStatus;
    amount: number;
    package: PackageType;
    tshirt_size: TShirtSize;
  }>
): DashboardBreakdown {
  const tshirtCounts = Object.fromEntries(
    TSHIRT_SIZES.map((size) => [size, { paid: 0, pending: 0 }])
  ) as Record<TShirtSize, { paid: number; pending: number }>;

  const categoryCounts = {
    k5Paid: 0,
    k10Paid: 0,
    k5RevenuePaise: 0,
    k10RevenuePaise: 0,
    k5Pending: 0,
    k10Pending: 0,
  };

  for (const row of rows) {
    const isPaid = row.payment_status === "paid";
    const isPendingOrFailed = !isPaid;
    const sizeBucket = tshirtCounts[row.tshirt_size];

    if (isPaid) {
      if (sizeBucket) sizeBucket.paid += 1;
      if (row.package === "10k") {
        categoryCounts.k10Paid += 1;
        categoryCounts.k10RevenuePaise += row.amount;
      } else {
        categoryCounts.k5Paid += 1;
        categoryCounts.k5RevenuePaise += row.amount;
      }
    } else if (isPendingOrFailed) {
      if (sizeBucket) sizeBucket.pending += 1;
      if (row.package === "10k") {
        categoryCounts.k10Pending += 1;
      } else {
        categoryCounts.k5Pending += 1;
      }
    }
  }

  return {
    categoryCounts,
    tshirtCounts,
    emailHealth: {
      paidTotal: categoryCounts.k5Paid + categoryCounts.k10Paid,
      paidPassEmailed: 0,
      retryPendingTotal: 0,
      retryEmailed: 0,
    },
  };
}

/**
 * Flags unpaid follow-up rows whose runner already completed payment under another Registration ID
 * or who created multiple pending/failed attempts with the same phone or email.
 */
export function annotateFollowUpDuplicates(
  followUps: PaymentAttemptWithParticipant[],
  paidParticipants: Array<Pick<PaidParticipantReminderItem, "registration_id" | "mobile" | "whatsapp" | "email">>
): PaymentAttemptWithParticipant[] {
  const paidByPhone = new Map<string, Set<string>>();
  const paidByEmail = new Map<string, Set<string>>();

  const addPaidKey = (map: Map<string, Set<string>>, key: string, regId: string) => {
    if (!key) return;
    let set = map.get(key);
    if (!set) {
      set = new Set<string>();
      map.set(key, set);
    }
    set.add(regId);
  };

  for (const paid of paidParticipants) {
    addPaidKey(paidByPhone, normalizePhoneLast10(paid.mobile), paid.registration_id);
    addPaidKey(paidByPhone, normalizePhoneLast10(paid.whatsapp), paid.registration_id);
    addPaidKey(paidByEmail, normalizeEmail(paid.email), paid.registration_id);
  }

  const pendingPhoneCounts = new Map<string, number>();
  const pendingEmailCounts = new Map<string, number>();

  for (const row of followUps) {
    const p = row.participant;
    if (!p) continue;
    const phone = normalizePhoneLast10(p.mobile || p.whatsapp);
    const email = normalizeEmail(p.email);
    if (phone) pendingPhoneCounts.set(phone, (pendingPhoneCounts.get(phone) ?? 0) + 1);
    if (email) pendingEmailCounts.set(email, (pendingEmailCounts.get(email) ?? 0) + 1);
  }

  return followUps.map((row) => {
    const p = row.participant;
    if (!p) return row;

    const paidIds = new Set<string>();
    for (const phoneKey of [
      normalizePhoneLast10(p.mobile),
      normalizePhoneLast10(p.whatsapp),
    ]) {
      if (phoneKey && paidByPhone.has(phoneKey)) {
        for (const id of paidByPhone.get(phoneKey)!) paidIds.add(id);
      }
    }
    const emailKey = normalizeEmail(p.email);
    if (emailKey && paidByEmail.has(emailKey)) {
      for (const id of paidByEmail.get(emailKey)!) paidIds.add(id);
    }

    const phoneCount = normalizePhoneLast10(p.mobile || p.whatsapp)
      ? pendingPhoneCounts.get(normalizePhoneLast10(p.mobile || p.whatsapp)) ?? 1
      : 1;
    const emailCount = emailKey ? pendingEmailCounts.get(emailKey) ?? 1 : 1;

    return {
      ...row,
      alreadyPaidRegIds: Array.from(paidIds),
      duplicatePendingCount: Math.max(phoneCount, emailCount),
    };
  });
}
