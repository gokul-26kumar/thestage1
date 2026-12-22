export const MAX_PARTICIPANTS = 2000;
export const DATA_RETENTION_UNTIL_ISO = "2027-02-20T23:59:59+05:30";
export const DATA_RETENTION_LABEL = "February 20, 2027";

export const EVENT_DETAILS = {
  brandName: "THE STAGE 1",
  eventTitle: "Run For A Healthier Bengaluru",
  eventDateLabel: "January 10, 2027",
  eventShortDate: "Jan 10th",
  eventIsoDate: "2027-01-10T06:00:00+05:30",
  venueName: "MES Ground",
  venueFull: "MES Ground, Bengaluru",
  officeAddress:
    "2nd Block, Bsnl Telephone Exchange Cum Customer Service Center, 154, 36th Cross Rd, RT Nagar, 5th Block, Jayanagar, Bengaluru, Karnataka 560041",
  inclusions: "T-Shirt • Bib • Medal • Certificate • Refreshment Inclusive",
  organiser: {
    name: "Akshay Kumar",
    email: "akshay.n.g31@gmail.com",
    mobile: "8892678200",
  },
} as const;

export const GENDERS = [
  "Male",
  "Female",
  "Non-binary",
  "Prefer not to say",
] as const;

export type Gender = (typeof GENDERS)[number];

export const TSHIRT_SIZES = ["S", "M", "L", "XL"] as const;
export type TShirtSize = (typeof TSHIRT_SIZES)[number];

export const PACKAGES = {
  "5k": {
    id: "5k",
    label: "5 KM Run",
    distanceTag: "5 KM",
    amountPaise: 79900,
    amountInr: 799,
    description: "5 KM community run • T-Shirt, Race Bib, Finisher Medal, Certificate & Refreshments inclusive.",
  },
  "10k": {
    id: "10k",
    label: "10 KM Run",
    distanceTag: "10 KM",
    amountPaise: 99900,
    amountInr: 999,
    description: "10 KM timed endurance run • T-Shirt, Race Bib, Finisher Medal, Certificate & Refreshments inclusive.",
  },
} as const;

export type PackageType = keyof typeof PACKAGES;

export const PAYMENT_STATUSES = [
  "pending",
  "link_generated",
  "link_sent",
  "processing",
  "paid",
  "failed",
  "expired",
  "refunded",
] as const;

export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  pending: "Pending",
  link_generated: "Link Generated",
  link_sent: "Link Sent",
  processing: "Processing",
  paid: "Paid",
  failed: "Failed",
  expired: "Expired",
  refunded: "Refunded",
};

export const PAYMENT_SOURCES = ["api", "bulk_csv", "manual", "mock"] as const;
export type PaymentSource = (typeof PAYMENT_SOURCES)[number];

export function formatInrFromPaise(amountPaise: number): string {
  const rupees = amountPaise / 100;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: rupees % 1 === 0 ? 0 : 2,
  }).format(rupees);
}
