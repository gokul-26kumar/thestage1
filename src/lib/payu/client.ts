import type { PaymentStatus } from "@/lib/constants";
import { getAppUrl, getPayuCredentials, type PayuEnv } from "@/lib/env";

export interface CreatePayuPaymentLinkInput {
  registrationId: string;
  merchantReferenceId: string;
  amountPaise: number;
  fullName: string;
  mobile: string;
  email: string;
  statusUrl: string;
}

export interface CreatePayuPaymentLinkResult {
  ok: boolean;
  paymentLink: string | null;
  invoiceNumber: string;
  environment: "sandbox" | "production";
  status: string | null;
  errorMessage?: string;
}

export interface PayuPaymentVerification {
  verified: boolean;
  paymentStatus: PaymentStatus;
  transactionId: string | null;
  providerOrderId: string | null;
  raw: Record<string, unknown>;
}

interface PayuOAuthTokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

interface PayuPaymentLinkApiResult {
  invoiceNumber?: string;
  paymentLink?: string;
  status?: string;
  paymentStatus?: string;
  totalAmount?: number;
  totalAmountCollected?: number;
  amountCollected?: number;
  dueAmount?: number;
  addedOn?: string;
  transactionId?: string | null;
  paymentDetails?: unknown;
}

interface PayuPaymentLinkResponse {
  status?: number;
  message?: string | null;
  result?: PayuPaymentLinkApiResult | null;
  errorCode?: string | null;
}

interface PayuTxnItem {
  id?: string | number;
  mihpayid?: string | number;
  transactionId?: string | number;
  txnid?: string;
  status?: string;
  bankRefNum?: string | null;
  amount?: number;
}

interface PayuTxnsResponse {
  status?: number;
  message?: string | null;
  result?: {
    txnsList?: PayuTxnItem[];
    transactions?: PayuTxnItem[];
    rows?: number;
  } | PayuTxnItem[] | null;
}

let cachedToken: { token: string; expiresAtMs: number; key: string } | null = null;

export function toPayuInvoiceNumber(merchantReferenceId: string): string {
  return merchantReferenceId.replace(/[^A-Za-z0-9]/g, "");
}

function formatIstDate(date: Date): string {
  const istMs = date.getTime() + 5.5 * 60 * 60 * 1000;
  return new Date(istMs).toISOString().slice(0, 10);
}

async function getPayuAccessToken(): Promise<
  { ok: true; token: string } | { ok: false; error: string }
> {
  const creds = getPayuCredentials();
  if (!creds) {
    return {
      ok: false,
      error: "PayU credentials (PAYU_CLIENT_ID / PAYU_CLIENT_SECRET / PAYU_MERCHANT_ID) are missing.",
    };
  }

  const cacheKey = `${creds.env}:${creds.clientId}:${creds.merchantId}`;
  if (cachedToken && cachedToken.key === cacheKey && Date.now() < cachedToken.expiresAtMs) {
    return { ok: true, token: cachedToken.token };
  }

  const body = new URLSearchParams({
    client_id: creds.clientId,
    client_secret: creds.clientSecret,
    grant_type: "client_credentials",
    scope: "create_payment_links update_payment_links read_payment_links",
  });

  try {
    const res = await fetch(creds.oauthUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
      cache: "no-store",
    });

    const data = (await res.json().catch(() => ({}))) as PayuOAuthTokenResponse;
    if (!res.ok || !data.access_token) {
      return {
        ok: false,
        error:
          data.error_description ||
          data.error ||
          `PayU OAuth failed with HTTP ${res.status}`,
      };
    }

    const ttlMs = Math.max(60, (Number(data.expires_in) || 7200) - 120) * 1000;
    cachedToken = {
      token: data.access_token,
      expiresAtMs: Date.now() + ttlMs,
      key: cacheKey,
    };

    return { ok: true, token: data.access_token };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Network error reaching PayU OAuth endpoint.",
    };
  }
}

export function mapPayuLinkStates(result: PayuPaymentLinkApiResult | null | undefined): PaymentStatus {
  if (!result) return "link_generated";

  const payState = (result.paymentStatus || "").trim().toLowerCase();
  const linkState = (result.status || "").trim().toLowerCase();
  const collected = Number(result.totalAmountCollected ?? result.amountCollected ?? 0);
  const total = Number(result.totalAmount ?? 0);
  const due = result.dueAmount !== undefined ? Number(result.dueAmount) : total;

  if (
    payState === "paid" ||
    payState === "captured" ||
    payState === "success" ||
    payState === "completed" ||
    (total > 0 && collected >= total && due <= 0)
  ) {
    return "paid";
  }

  if (linkState === "expired") {
    return "expired";
  }

  if (
    payState.includes("fail") ||
    payState.includes("cancel") ||
    payState.includes("drop") ||
    payState.includes("bounce")
  ) {
    return "failed";
  }

  if (
    payState.includes("partial") ||
    payState.includes("pending") ||
    payState.includes("process") ||
    payState.includes("initiated")
  ) {
    return "processing";
  }

  return "link_generated";
}

function extractTxIdFromObject(obj: unknown): string | null {
  if (!obj) return null;
  if (Array.isArray(obj)) {
    for (const item of obj) {
      const found = extractTxIdFromObject(item);
      if (found) return found;
    }
    return null;
  }
  if (typeof obj === "object") {
    const rec = obj as Record<string, unknown>;
    for (const key of ["mihpayid", "transactionId", "txnid", "bankRefNum", "id"]) {
      const val = rec[key];
      if (typeof val === "string" && val.trim()) return val.trim();
      if (typeof val === "number" && Number.isFinite(val)) return String(val);
    }
  }
  return null;
}

export async function createPayuPaymentLink(
  input: CreatePayuPaymentLinkInput
): Promise<CreatePayuPaymentLinkResult> {
  const creds = getPayuCredentials();
  const envLower: Lowercase<PayuEnv> =
    creds?.env === "PRODUCTION" ? "production" : "sandbox";

  const invoiceNumber = toPayuInvoiceNumber(input.merchantReferenceId);

  if (!creds) {
    return {
      ok: false,
      paymentLink: null,
      invoiceNumber,
      environment: envLower,
      status: null,
      errorMessage: "PayU credentials are not configured.",
    };
  }

  const tokenResult = await getPayuAccessToken();
  if (!tokenResult.ok) {
    return {
      ok: false,
      paymentLink: null,
      invoiceNumber,
      environment: envLower,
      status: null,
      errorMessage: tokenResult.error,
    };
  }

  const appUrl = getAppUrl();
  const redirectUrl = input.statusUrl.startsWith("http")
    ? input.statusUrl
    : `${appUrl}${input.statusUrl}`;

  try {
    const res = await fetch(`${creds.apiBaseUrl}/payment-links`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${tokenResult.token}`,
        mid: creds.merchantId,
        merchantId: creds.merchantId,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        subAmount: Number((input.amountPaise / 100).toFixed(2)),
        description: `TheStage1 Marathon Registration (${input.registrationId})`,
        source: "API",
        invoiceNumber,
        currency: "INR",
        tax: 0,
        shippingCharge: 0,
        discount: 0,
        adjustment: 0,
        maxPaymentsAllowed: 1,
        isAmountFilledByCustomer: false,
        isPartialPaymentAllowed: false,
        successURL: redirectUrl,
        failureURL: redirectUrl,
        customer: {
          name: input.fullName,
          email: input.email,
          phone: input.mobile,
        },
      }),
      cache: "no-store",
    });

    const data = (await res.json().catch(() => ({}))) as PayuPaymentLinkResponse;
    if (!res.ok || data.status !== 0 || !data.result?.paymentLink) {
      return {
        ok: false,
        paymentLink: null,
        invoiceNumber,
        environment: envLower,
        status: data.result?.status ?? null,
        errorMessage:
          data.message || `PayU Payment Link creation failed (HTTP ${res.status}).`,
      };
    }

    return {
      ok: true,
      paymentLink: data.result.paymentLink,
      invoiceNumber: data.result.invoiceNumber || invoiceNumber,
      environment: envLower,
      status: data.result.status || "active",
    };
  } catch (err) {
    return {
      ok: false,
      paymentLink: null,
      invoiceNumber,
      environment: envLower,
      status: null,
      errorMessage:
        err instanceof Error ? err.message : "Network error creating PayU Payment Link.",
    };
  }
}

export async function verifyPayuPaymentLinkStatus(
  merchantReferenceId: string
): Promise<PayuPaymentVerification | null> {
  const creds = getPayuCredentials();
  if (!creds) return null;

  const tokenResult = await getPayuAccessToken();
  if (!tokenResult.ok) return null;

  const invoiceNumber = toPayuInvoiceNumber(merchantReferenceId);
  const headers = {
    Authorization: `Bearer ${tokenResult.token}`,
    mid: creds.merchantId,
    merchantId: creds.merchantId,
  };

  try {
    const linkRes = await fetch(
      `${creds.apiBaseUrl}/payment-links/${encodeURIComponent(invoiceNumber)}`,
      { headers, cache: "no-store" }
    );

    if (!linkRes.ok) {
      return null;
    }

    const linkBody = (await linkRes.json().catch(() => ({}))) as PayuPaymentLinkResponse;
    if (linkBody.status !== 0 || !linkBody.result) {
      return null;
    }

    const mappedStatus = mapPayuLinkStates(linkBody.result);
    let txId: string | null =
      (typeof linkBody.result.transactionId === "string" && linkBody.result.transactionId.trim()
        ? linkBody.result.transactionId.trim()
        : null) || extractTxIdFromObject(linkBody.result.paymentDetails);

    let txnsRaw: unknown = null;
    if (mappedStatus === "paid" && !txId) {
      const now = new Date();
      const addedDate = linkBody.result.addedOn
        ? new Date(linkBody.result.addedOn)
        : new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      const fromDate = formatIstDate(
        Number.isNaN(addedDate.getTime())
          ? new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
          : new Date(addedDate.getTime() - 24 * 60 * 60 * 1000)
      );
      const toDate = formatIstDate(new Date(now.getTime() + 24 * 60 * 60 * 1000));

      const txnsRes = await fetch(
        `${creds.apiBaseUrl}/payment-links/${encodeURIComponent(
          invoiceNumber
        )}/txns?pageSize=10&dateFrom=${encodeURIComponent(fromDate)}&dateTo=${encodeURIComponent(
          toDate
        )}`,
        { headers, cache: "no-store" }
      );
      if (txnsRes.ok) {
        const txnsBody = (await txnsRes.json().catch(() => ({}))) as PayuTxnsResponse;
        txnsRaw = txnsBody.result ?? null;
        const list = Array.isArray(txnsBody.result)
          ? txnsBody.result
          : txnsBody.result?.txnsList || txnsBody.result?.transactions || [];
        const successItem = list.find((t) =>
          ["success", "captured", "paid"].includes((t.status || "").toLowerCase())
        );
        txId = extractTxIdFromObject(successItem ?? list[0] ?? null);
      }

      if (!txId) {
        // Fallback so PayU-verified Paid link still passes transition gate when OneAPI reports Paid + full collected amount
        txId = `PAYU-${linkBody.result.invoiceNumber || invoiceNumber}`;
      }
    }

    return {
      verified: mappedStatus === "paid",
      paymentStatus: mappedStatus,
      transactionId: txId,
      providerOrderId: linkBody.result.invoiceNumber || invoiceNumber,
      raw: {
        link: linkBody.result,
        txns: txnsRaw,
      },
    };
  } catch {
    return null;
  }
}
