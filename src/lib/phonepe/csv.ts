import { PACKAGES, PAYMENT_STATUS_LABELS, PAYMENT_STATUSES } from "@/lib/constants";
import type { PaymentStatus } from "@/lib/constants";
import type { ParticipantRecord, PaymentAttemptWithParticipant } from "@/lib/types";

/**
 * Neutralize spreadsheet formula injection (=, +, -, @, tab, CR) and quote CSV cells safely.
 */
export function sanitizeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? "" : String(value);
  const trimmedStart = raw.replace(/^[\t\r\n]+/, "");
  const needsPrefix = /^[=+\-@\t\r]/.test(trimmedStart);
  const safe = needsPrefix ? `'${raw}` : raw;

  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildCsvDocument(headers: string[], rows: unknown[][]): string {
  const headerLine = headers.map(sanitizeCsvCell).join(",");
  const dataLines = rows.map((row) => row.map(sanitizeCsvCell).join(","));
  // UTF-8 BOM ensures Excel opens Indian Rupee symbols and UTF-8 names cleanly
  return `\uFEFF${[headerLine, ...dataLines].join("\r\n")}`;
}

export function buildParticipantsExportCsv(participants: ParticipantRecord[]): string {
  const headers = [
    "Registration ID",
    "Full Name",
    "Age",
    "Gender",
    "Mobile",
    "WhatsApp",
    "Email",
    "City",
    "Emergency Contact",
    "T-Shirt Size",
    "Package",
    "Amount (INR)",
    "Payment Status",
    "Registered At",
  ];

  const rows = participants.map((p) => [
    p.registration_id,
    p.full_name,
    p.age,
    p.gender,
    p.mobile,
    p.whatsapp,
    p.email,
    p.city,
    p.emergency_contact,
    p.tshirt_size,
    PACKAGES[p.package].label,
    (p.amount / 100).toFixed(2),
    PAYMENT_STATUS_LABELS[p.payment_status],
    p.created_at,
  ]);

  return buildCsvDocument(headers, rows);
}

/**
 * Generates a PhonePe Bulk Payment Links CSV with unique merchant_reference_id per registration.
 */
export function buildPhonePeBulkLinksCsv(
  attempts: PaymentAttemptWithParticipant[]
): string {
  const headers = [
    "merchant_reference_id",
    "registration_id",
    "customer_name",
    "mobile_number",
    "email",
    "amount_inr",
    "amount_paise",
    "package",
    "description",
    "current_status",
  ];

  const rows = attempts.map((a) => [
    a.merchant_reference_id,
    a.participant?.registration_id ?? "",
    a.participant?.full_name ?? "",
    a.participant?.mobile ?? "",
    a.participant?.email ?? "",
    (a.amount / 100).toFixed(2),
    a.amount,
    a.participant ? PACKAGES[a.participant.package].label : "",
    `TheStage1 Registration ${a.participant?.registration_id ?? ""}`.trim(),
    a.payment_status,
  ]);

  return buildCsvDocument(headers, rows);
}

export interface ParsedReconcileCsvRow {
  lineNumber: number;
  merchantReferenceId: string;
  newStatus: PaymentStatus;
  transactionId: string;
  providerOrderId: string;
  paymentLink: string;
  note: string;
}

const STATUS_ALIASES: Record<string, PaymentStatus> = {
  pending: "pending",
  link_generated: "link_generated",
  "link generated": "link_generated",
  created: "link_generated",
  link_sent: "link_sent",
  "link sent": "link_sent",
  sent: "link_sent",
  processing: "processing",
  paid: "paid",
  completed: "paid",
  success: "paid",
  successful: "paid",
  failed: "failed",
  failure: "failed",
  expired: "expired",
  refunded: "refunded",
};

export function parseCsvMatrix(csvText: string): string[][] {
  const cleaned = csvText.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = "";
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i += 1) {
    const ch = cleaned[i];
    const next = cleaned[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentCell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentCell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      currentRow.push(currentCell.trim());
      currentCell = "";
    } else if (ch === "\r" && next === "\n") {
      currentRow.push(currentCell.trim());
      if (currentRow.some((c) => c.length > 0)) rows.push(currentRow);
      currentRow = [];
      currentCell = "";
      i += 1;
    } else if (ch === "\n" || ch === "\r") {
      currentRow.push(currentCell.trim());
      if (currentRow.some((c) => c.length > 0)) rows.push(currentRow);
      currentRow = [];
      currentCell = "";
    } else {
      currentCell += ch;
    }
  }

  currentRow.push(currentCell.trim());
  if (currentRow.some((c) => c.length > 0)) {
    rows.push(currentRow);
  }

  return rows;
}

export function parseReconciliationCsv(csvText: string): {
  rows: ParsedReconcileCsvRow[];
  errors: string[];
} {
  const matrix = parseCsvMatrix(csvText);
  if (matrix.length < 2) {
    return { rows: [], errors: ["CSV must contain a header row and at least one data row."] };
  }

  const headerMap = new Map<string, number>();
  matrix[0].forEach((header, idx) => {
    headerMap.set(header.toLowerCase().replace(/[^a-z0-9_]/g, "_"), idx);
  });

  const findIndex = (candidates: string[]) => {
    for (const c of candidates) {
      const idx = headerMap.get(c);
      if (idx !== undefined) return idx;
    }
    return -1;
  };

  const refIdx = findIndex(["merchant_reference_id", "merchantreferenceid", "merchant_order_id", "reference_id"]);
  const statusIdx = findIndex(["payment_status", "status", "state", "new_status"]);
  const txnIdx = findIndex(["transaction_id", "transactionid", "provider_reference_id", "utr"]);
  const orderIdx = findIndex(["provider_order_id", "order_id", "phonepe_order_id"]);
  const linkIdx = findIndex(["payment_link", "short_url", "url", "link"]);
  const noteIdx = findIndex(["note", "reason", "remarks"]);

  if (refIdx === -1 || statusIdx === -1) {
    return {
      rows: [],
      errors: [
        "CSV header must include 'merchant_reference_id' and 'payment_status' (or 'status').",
      ],
    };
  }

  const parsedRows: ParsedReconcileCsvRow[] = [];
  const errors: string[] = [];

  for (let i = 1; i < matrix.length; i += 1) {
    const row = matrix[i];
    const lineNumber = i + 1;
    const merchantReferenceId = (row[refIdx] || "").replace(/^'/, "").trim();
    const rawStatus = (row[statusIdx] || "").replace(/^'/, "").trim().toLowerCase();
    const mappedStatus =
      STATUS_ALIASES[rawStatus] ||
      (PAYMENT_STATUSES.includes(rawStatus as PaymentStatus)
        ? (rawStatus as PaymentStatus)
        : undefined);

    if (!merchantReferenceId) {
      errors.push(`Line ${lineNumber}: Missing merchant_reference_id.`);
      continue;
    }
    if (!mappedStatus) {
      errors.push(`Line ${lineNumber}: Unknown payment status "${row[statusIdx] || ""}".`);
      continue;
    }

    const transactionId = txnIdx >= 0 ? (row[txnIdx] || "").replace(/^'/, "").trim() : "";
    if (mappedStatus === "paid" && !transactionId) {
      errors.push(
        `Line ${lineNumber}: transaction_id is required to mark ${merchantReferenceId} as Paid.`
      );
      continue;
    }

    parsedRows.push({
      lineNumber,
      merchantReferenceId,
      newStatus: mappedStatus,
      transactionId,
      providerOrderId: orderIdx >= 0 ? (row[orderIdx] || "").replace(/^'/, "").trim() : "",
      paymentLink: linkIdx >= 0 ? (row[linkIdx] || "").replace(/^'/, "").trim() : "",
      note: noteIdx >= 0 ? (row[noteIdx] || "").replace(/^'/, "").trim() : "",
    });
  }

  return { rows: parsedRows, errors };
}
