import { createHmac, timingSafeEqual } from "node:crypto";
import type { PaymentStatus } from "@/lib/constants";
import { getAppUrl, getCashfreeCredentials } from "@/lib/env";

export interface CreateCashfreeOrderInput {
  registrationId: string;
  merchantReferenceId: string;
  amountPaise: number;
  fullName: string;
  mobile: string;
  email: string;
  statusUrl: string;
}

export interface CreateCashfreeOrderResult {
  ok: boolean;
  paymentSessionId: string | null;
  cfOrderId: string | null;
  environment: "sandbox" | "production";
  orderStatus: string | null;
  errorMessage?: string;
}

export interface CashfreeOrderVerification {
  verified: boolean;
  paymentStatus: PaymentStatus;
  transactionId: string | null;
  providerOrderId: string | null;
  bankReference: string | null;
  raw: Record<string, unknown>;
}

interface CashfreeOrderResponse {
  cf_order_id?: string | number;
  order_id?: string;
  order_status?: string;
  payment_session_id?: string;
  message?: string;
}

interface CashfreePaymentItem {
  cf_payment_id?: string | number;
  payment_status?: string;
  bank_reference?: string | null;
  payment_amount?: number;
  payment_message?: string | null;
  payment_time?: string;
}

export function mapCashfreeStates(
  orderStatus: string | undefined,
  payments: CashfreePaymentItem[] = []
): { status: PaymentStatus; winningPayment: CashfreePaymentItem | null } {
  const paidPayment = payments.find(
    (p) => (p.payment_status || "").toUpperCase() === "SUCCESS"
  );
  const normalizedOrder = (orderStatus || "").toUpperCase();

  if (paidPayment || normalizedOrder === "PAID") {
    return { status: "paid", winningPayment: paidPayment ?? null };
  }

  if (normalizedOrder === "EXPIRED" || normalizedOrder === "TERMINATED") {
    return { status: "expired", winningPayment: null };
  }

  const pendingPayment = payments.find((p) =>
    ["PENDING", "NOT_ATTEMPTED"].includes((p.payment_status || "").toUpperCase())
  );
  if (pendingPayment) {
    return { status: "processing", winningPayment: pendingPayment };
  }

  const failedPayment = payments.find((p) =>
    ["FAILED", "USER_DROPPED", "CANCELLED", "VOID"].includes(
      (p.payment_status || "").toUpperCase()
    )
  );
  if (failedPayment) {
    return { status: "failed", winningPayment: failedPayment };
  }

  return { status: "link_generated", winningPayment: null };
}

export async function createCashfreeOrder(
  input: CreateCashfreeOrderInput
): Promise<CreateCashfreeOrderResult> {
  const creds = getCashfreeCredentials();
  if (!creds) {
    return {
      ok: false,
      paymentSessionId: null,
      cfOrderId: null,
      environment: "sandbox",
      orderStatus: null,
      errorMessage: "Cashfree credentials (CASHFREE_APP_ID / CASHFREE_SECRET_KEY) are not configured.",
    };
  }

  const appUrl = getAppUrl();
  const separator = input.statusUrl.includes("?") ? "&" : "?";
  const returnUrl = `${input.statusUrl}${separator}cf_order_id={order_id}`;
  const notifyUrl = `${appUrl}/api/webhooks/cashfree`;
  const amountInr = Number((input.amountPaise / 100).toFixed(2));

  try {
    const response = await fetch(`${creds.baseUrl}/orders`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-version": creds.apiVersion,
        "x-client-id": creds.appId,
        "x-client-secret": creds.secretKey,
      },
      body: JSON.stringify({
        order_id: input.merchantReferenceId,
        order_amount: amountInr,
        order_currency: "INR",
        customer_details: {
          customer_id: input.registrationId,
          customer_name: input.fullName.slice(0, 100),
          customer_email: input.email,
          customer_phone: input.mobile,
        },
        order_meta: {
          return_url: returnUrl,
          notify_url: notifyUrl,
        },
        order_note: `TheStage1 ${input.registrationId}`,
      }),
    });

    const data = (await response.json()) as CashfreeOrderResponse;
    if (!response.ok || !data.payment_session_id) {
      return {
        ok: false,
        paymentSessionId: null,
        cfOrderId: data.cf_order_id ? String(data.cf_order_id) : null,
        environment: creds.env === "PRODUCTION" ? "production" : "sandbox",
        orderStatus: data.order_status ?? null,
        errorMessage: data.message || `Cashfree order creation failed (${response.status}).`,
      };
    }

    return {
      ok: true,
      paymentSessionId: data.payment_session_id,
      cfOrderId: data.cf_order_id ? String(data.cf_order_id) : input.merchantReferenceId,
      environment: creds.env === "PRODUCTION" ? "production" : "sandbox",
      orderStatus: data.order_status ?? "ACTIVE",
    };
  } catch (err) {
    return {
      ok: false,
      paymentSessionId: null,
      cfOrderId: null,
      environment: creds.env === "PRODUCTION" ? "production" : "sandbox",
      orderStatus: null,
      errorMessage: err instanceof Error ? err.message : "Network error calling Cashfree API.",
    };
  }
}

export async function verifyCashfreeOrderStatus(
  orderId: string
): Promise<CashfreeOrderVerification | null> {
  const creds = getCashfreeCredentials();
  if (!creds) return null;

  const headers = {
    "x-api-version": creds.apiVersion,
    "x-client-id": creds.appId,
    "x-client-secret": creds.secretKey,
  };

  try {
    const [orderRes, paymentsRes] = await Promise.all([
      fetch(`${creds.baseUrl}/orders/${encodeURIComponent(orderId)}`, { headers }),
      fetch(`${creds.baseUrl}/orders/${encodeURIComponent(orderId)}/payments`, { headers }),
    ]);

    if (!orderRes.ok) return null;
    const orderData = (await orderRes.json()) as CashfreeOrderResponse;
    const paymentsData = paymentsRes.ok
      ? ((await paymentsRes.json()) as CashfreePaymentItem[])
      : [];

    const mapped = mapCashfreeStates(
      orderData.order_status,
      Array.isArray(paymentsData) ? paymentsData : []
    );

    const txnId = mapped.winningPayment?.cf_payment_id
      ? String(mapped.winningPayment.cf_payment_id)
      : null;
    const bankRef = mapped.winningPayment?.bank_reference ?? null;

    return {
      verified: Boolean(mapped.status === "paid" && txnId),
      paymentStatus: mapped.status,
      transactionId: txnId,
      providerOrderId: orderData.cf_order_id ? String(orderData.cf_order_id) : orderId,
      bankReference: bankRef,
      raw: { order: orderData, payments: paymentsData },
    };
  } catch {
    return null;
  }
}

export function signCashfreeWebhookPayload(
  timestamp: string,
  rawBody: string,
  secretKey: string
): string {
  return createHmac("sha256", secretKey)
    .update(`${timestamp}${rawBody}`, "utf8")
    .digest("base64");
}

export function verifyCashfreeWebhookSignature(params: {
  rawBody: string;
  signature: string | null;
  timestamp: string | null;
  secretKey?: string;
}): { verified: boolean; reason?: string } {
  const secretKey = params.secretKey ?? getCashfreeCredentials()?.secretKey ?? "";
  if (!secretKey) {
    return { verified: false, reason: "Missing CASHFREE_SECRET_KEY." };
  }
  if (!params.signature || !params.timestamp) {
    return { verified: false, reason: "Missing x-webhook-signature or x-webhook-timestamp header." };
  }

  const expected = signCashfreeWebhookPayload(params.timestamp.trim(), params.rawBody, secretKey);
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(params.signature.trim(), "utf8");
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return { verified: false, reason: "Invalid Cashfree webhook signature." };
  }
  return { verified: true };
}
