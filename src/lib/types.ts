import type {
  Gender,
  PackageType,
  PaymentSource,
  PaymentStatus,
  TShirtSize,
} from "./constants";

export interface ParticipantRecord {
  participant_id: string;
  registration_id: string;
  full_name: string;
  age: number;
  gender: Gender;
  mobile: string;
  whatsapp: string;
  email: string;
  city: string;
  emergency_contact: string;
  tshirt_size: TShirtSize;
  package: PackageType;
  amount: number;
  payment_status: PaymentStatus;
  privacy_consent: boolean;
  privacy_consent_at: string;
  expires_at: string;
  created_at: string;
  updated_at: string;
}

export interface PaymentAttemptRecord {
  payment_id: string;
  participant_id: string;
  merchant_reference_id: string;
  provider_order_id: string | null;
  amount: number;
  payment_status: PaymentStatus;
  transaction_id: string | null;
  payment_link: string | null;
  source: PaymentSource;
  raw_metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface WebhookEventRecord {
  event_id: string;
  idempotency_key: string;
  provider_order_id: string | null;
  merchant_reference_id: string | null;
  event_type: string;
  signature_verified: boolean;
  payload: Record<string, unknown>;
  processed_at: string | null;
  created_at: string;
}

export interface AdminAuditLogRecord {
  audit_id: string;
  admin_user_id: string;
  admin_email: string;
  action: string;
  target_table: string;
  target_id: string;
  previous_state: Record<string, unknown> | null;
  new_state: Record<string, unknown> | null;
  reason: string | null;
  ip_address: string | null;
  created_at: string;
}

export interface CashfreeCheckoutSession {
  orderId: string;
  paymentSessionId: string;
  environment: "sandbox" | "production";
}

export interface SanitizedPublicStatus {
  registrationId: string;
  displayName: string;
  fullName?: string;
  tshirtSize?: TShirtSize;
  packageId: PackageType;
  packageLabel: string;
  amountPaise: number;
  paymentStatus: PaymentStatus;
  merchantReferenceId: string;
  paymentLink: string | null;
  transactionIdMasked: string | null;
  submittedUtr: string | null;
  submittedAmountInr: number | null;
  submittedScreenshot?: boolean;
  cashfreeSession?: CashfreeCheckoutSession | null;
  racePassGenerated?: boolean;
  registeredAt: string;
  updatedAt: string;
  statusUrl: string;
}

export interface QrPaymentConfig {
  qr5kUrl: string | null;
  qr10kUrl: string | null;
  upiId: string | null;
  payeeName: string;
  sameQrForBoth: boolean;
  updatedAt: string | null;
}

export interface QrPackagePaymentInfo {
  packageId: PackageType;
  packageLabel: string;
  amountInr: number;
  amountPaise: number;
  qrImageUrl: string | null;
  upiPayUri: string | null;
  upiId: string | null;
  payeeName: string;
}

export interface DashboardBreakdown {
  categoryCounts: {
    k5Paid: number;
    k10Paid: number;
    k5RevenuePaise: number;
    k10RevenuePaise: number;
    k5Pending: number;
    k10Pending: number;
  };
  tshirtCounts: Record<TShirtSize, { paid: number; pending: number }>;
  emailHealth: {
    paidTotal: number;
    paidPassEmailed: number;
    retryPendingTotal: number;
    retryEmailed: number;
  };
}

export interface DashboardKpis {
  totalRegistrations: number;
  paidRegistrations: number;
  pendingPayments: number;
  failedPayments: number;
  totalRevenuePaise: number;
  remainingCapacity: number;
  maxCapacity: number;
  breakdown?: DashboardBreakdown;
}

export interface ParticipantWithAttempts {
  participant: ParticipantRecord;
  paymentAttempts: PaymentAttemptRecord[];
}

export interface PaymentAttemptWithParticipant extends PaymentAttemptRecord {
  participant: {
    registration_id: string;
    full_name: string;
    mobile: string;
    whatsapp: string;
    email: string;
    package: PackageType;
  } | null;
  alreadyPaidRegIds?: string[];
  duplicatePendingCount?: number;
}

export type ReminderStage = "confirmation" | "jan8" | "jan9";

export interface PaidParticipantReminderItem {
  participant_id: string;
  registration_id: string;
  full_name: string;
  mobile: string;
  whatsapp: string;
  email: string;
  city: string;
  tshirt_size: TShirtSize;
  package: PackageType;
  amount: number;
  source: PaymentSource;
  merchant_reference_id: string;
  transaction_id: string | null;
  paidAt: string;
  statusUrl: string;
  racePassGenerated: boolean;
  confirmationSentAt: string | null;
  confirmationEmailSentAt?: string | null;
  reminderJan8SentAt: string | null;
  reminderJan9SentAt: string | null;
  lastReminderChannel: string | null;
}
