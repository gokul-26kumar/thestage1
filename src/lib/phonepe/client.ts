import {
  Env,
  MetaInfo,
  StandardCheckoutClient,
  StandardCheckoutPayRequest,
} from "@phonepe-pg/pg-sdk-node";
import { createCashfreeOrder, verifyCashfreeOrderStatus } from "@/lib/cashfree/client";
import { createPayuPaymentLink, verifyPayuPaymentLinkStatus } from "@/lib/payu/client";
import { getAppUrl, getPhonePeMode } from "@/lib/env";
import type { PaymentStatus } from "@/lib/constants";
import { generateStatusXVerify, generateXVerify } from "./crypto";

export interface CreatePaymentLinkRequest {
  registrationId: string;
  merchantReferenceId: string;
  amountPaise: number;
  fullName: string;
  mobile: string;
  email: string;
  statusUrl: string;
}

export interface CreatePaymentLinkResult {
  mode: "payu" | "cashfree" | "api" | "bulk" | "qr" | "mock";
  paymentStatus: PaymentStatus;
  paymentLink: string | null;
  providerOrderId: string | null;
  metadata: Record<string, unknown>;
}

export interface PhonePeStatusCheckResult {
  verified: boolean;
  paymentStatus: PaymentStatus;
  transactionId: string | null;
  providerOrderId: string | null;
  raw: Record<string, unknown>;
}

function isProductionEnv(): boolean {
  return (process.env.PHONEPE_ENV || "SANDBOX").trim().toUpperCase() === "PRODUCTION";
}

function hasV2Credentials(): boolean {
  return Boolean(
    process.env.PHONEPE_CLIENT_ID?.trim() && process.env.PHONEPE_CLIENT_SECRET?.trim()
  );
}

function hasV1Credentials(): boolean {
  return Boolean(
    process.env.PHONEPE_MERCHANT_ID?.trim() && process.env.PHONEPE_SALT_KEY?.trim()
  );
}

export function getPhonePeSdkClient(): StandardCheckoutClient | null {
  const clientId = process.env.PHONEPE_CLIENT_ID?.trim();
  const clientSecret = process.env.PHONEPE_CLIENT_SECRET?.trim();
  const clientVersion = Number(process.env.PHONEPE_CLIENT_VERSION?.trim() || "1") || 1;

  if (!clientId || !clientSecret) return null;

  const env = isProductionEnv() ? Env.PRODUCTION : Env.SANDBOX;
  // Disable background event queue flush in serverless / edge-compatible Next.js handlers
  return StandardCheckoutClient.getInstance(
    clientId,
    clientSecret,
    clientVersion,
    env,
    false
  );
}

export function mapPhonePeOrderState(rawState: string | undefined): PaymentStatus {
  const s = (rawState || "").toUpperCase();
  if (s === "COMPLETED" || s === "PAYMENT_SUCCESS" || s === "SUCCESS" || s === "PAID") {
    return "paid";
  }
  if (s === "FAILED" || s === "PAYMENT_ERROR" || s === "DECLINED") {
    return "failed";
  }
  if (s === "EXPIRED" || s === "TIMED_OUT") {
    return "expired";
  }
  return "processing";
}

export async function createPhonePePaymentLink(
  input: CreatePaymentLinkRequest
): Promise<CreatePaymentLinkResult> {
  const mode = getPhonePeMode();

  if (mode === "payu") {
    const link = await createPayuPaymentLink(input);
    return {
      mode: "payu",
      paymentStatus: link.ok ? "link_generated" : "pending",
      paymentLink: link.paymentLink,
      providerOrderId: link.invoiceNumber,
      metadata: {
        gateway: "payu",
        payuEnv: link.environment.toUpperCase(),
        paymentLink: link.paymentLink,
        linkStatus: link.status,
        error: link.errorMessage,
      },
    };
  }

  if (mode === "cashfree") {
    const order = await createCashfreeOrder(input);
    return {
      mode: "cashfree",
      paymentStatus: order.ok ? "link_generated" : "pending",
      paymentLink: null,
      providerOrderId: order.cfOrderId,
      metadata: {
        gateway: "cashfree",
        cashfreeEnv: order.environment.toUpperCase(),
        paymentSessionId: order.paymentSessionId,
        orderStatus: order.orderStatus,
        error: order.errorMessage,
      },
    };
  }

  if (mode === "qr") {
    return {
      mode: "qr",
      paymentStatus: "pending",
      paymentLink: null,
      providerOrderId: null,
      metadata: {
        paymentMethod: "qr_upi",
        expectedAmountPaise: input.amountPaise,
        note: "Awaiting UPI QR payment and runner UTR reference submission",
      },
    };
  }

  if (mode === "bulk") {
    return {
      mode: "bulk",
      paymentStatus: "pending",
      paymentLink: null,
      providerOrderId: null,
      metadata: { note: "Awaiting PhonePe Bulk Payment Links CSV processing" },
    };
  }

  if (mode === "mock") {
    const appUrl = getAppUrl();
    const mockOrderId = `MOCK-PP-${input.merchantReferenceId}`;
    const separator = input.statusUrl.includes("?") ? "&" : "?";
    const mockUrl = `${input.statusUrl}${separator}checkout=1&mockRef=${encodeURIComponent(
      input.merchantReferenceId
    )}`;

    return {
      mode: "mock",
      paymentStatus: "link_generated",
      paymentLink: mockUrl.startsWith("http") ? mockUrl : `${appUrl}${mockUrl}`,
      providerOrderId: mockOrderId,
      metadata: { simulated: true, createdAt: new Date().toISOString() },
    };
  }

  // Official PhonePe Node.js SDK (@phonepe-pg/pg-sdk-node) for PG v2 Standard Checkout
  if (hasV2Credentials()) {
    try {
      const client = getPhonePeSdkClient();
      if (!client) {
        return {
          mode: "api",
          paymentStatus: "pending",
          paymentLink: null,
          providerOrderId: null,
          metadata: { errorCode: "SDK_INIT_FAILED", message: "Could not initialize PhonePe SDK client." },
        };
      }

      const metaInfo = MetaInfo.builder()
        .udf1(input.registrationId)
        .udf2(input.fullName.slice(0, 250))
        .udf3(input.mobile)
        .udf4(input.email.slice(0, 250))
        .build();

      const payRequest = StandardCheckoutPayRequest.builder()
        .merchantOrderId(input.merchantReferenceId)
        .amount(input.amountPaise)
        .redirectUrl(input.statusUrl)
        .message(`TheStage1 Registration ${input.registrationId}`)
        .metaInfo(metaInfo)
        .expireAfter(1200)
        .build();

      const response = await client.pay(payRequest);

      if (response.redirectUrl) {
        return {
          mode: "api",
          paymentStatus: "link_generated",
          paymentLink: response.redirectUrl,
          providerOrderId: response.orderId ?? input.merchantReferenceId,
          metadata: { sdk: "@phonepe-pg/pg-sdk-node", state: response.state },
        };
      }

      return {
        mode: "api",
        paymentStatus: "pending",
        paymentLink: null,
        providerOrderId: response.orderId ?? null,
        metadata: {
          sdk: "@phonepe-pg/pg-sdk-node",
          errorCode: "NO_REDIRECT_URL",
          message: "PhonePe SDK pay() did not return a redirectUrl.",
        },
      };
    } catch (err) {
      return {
        mode: "api",
        paymentStatus: "pending",
        paymentLink: null,
        providerOrderId: null,
        metadata: {
          sdk: "@phonepe-pg/pg-sdk-node",
          error: err instanceof Error ? err.message : "Error calling PhonePe SDK pay()",
        },
      };
    }
  }

  // PhonePe PG v1 Salt Key fallback (Merchant ID + Salt Key)
  const baseUrl = (
    process.env.PHONEPE_BASE_URL ||
    (isProductionEnv()
      ? "https://api.phonepe.com/apis/hermes"
      : "https://api-preprod.phonepe.com/apis/pg-sandbox")
  ).replace(/\/+$/, "");
  const merchantId = process.env.PHONEPE_MERCHANT_ID?.trim();
  const saltKey = process.env.PHONEPE_SALT_KEY?.trim();
  const saltIndex = process.env.PHONEPE_SALT_INDEX?.trim() || "1";

  if (!merchantId || !saltKey) {
    return {
      mode: "bulk",
      paymentStatus: "pending",
      paymentLink: null,
      providerOrderId: null,
      metadata: {
        fallbackReason:
          "PhonePe API credentials (PHONEPE_CLIENT_ID/SECRET or PHONEPE_MERCHANT_ID/SALT_KEY) not configured",
      },
    };
  }

  const endpoint = "/pg/v1/pay";
  const payload = {
    merchantId,
    merchantTransactionId: input.merchantReferenceId,
    merchantUserId: input.registrationId,
    amount: input.amountPaise,
    redirectUrl: input.statusUrl,
    redirectMode: "REDIRECT",
    callbackUrl: `${getAppUrl()}/api/webhooks/phonepe`,
    mobileNumber: input.mobile,
    paymentInstrument: {
      type: "PAY_PAGE",
    },
  };

  const base64Payload = Buffer.from(JSON.stringify(payload), "utf8").toString("base64");
  const xVerify = generateXVerify(base64Payload, endpoint, saltKey, saltIndex);

  try {
    const response = await fetch(`${baseUrl}${endpoint}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-VERIFY": xVerify,
      },
      body: JSON.stringify({ request: base64Payload }),
    });

    const data = (await response.json()) as {
      success?: boolean;
      code?: string;
      message?: string;
      data?: {
        merchantTransactionId?: string;
        instrumentResponse?: {
          redirectInfo?: { url?: string };
        };
      };
    };

    const redirectUrl = data.data?.instrumentResponse?.redirectInfo?.url ?? null;
    if (response.ok && data.success && redirectUrl) {
      return {
        mode: "api",
        paymentStatus: "link_generated",
        paymentLink: redirectUrl,
        providerOrderId: data.data?.merchantTransactionId ?? input.merchantReferenceId,
        metadata: { apiVersion: "v1", code: data.code, message: data.message },
      };
    }

    return {
      mode: "api",
      paymentStatus: "pending",
      paymentLink: null,
      providerOrderId: null,
      metadata: {
        apiVersion: "v1",
        errorCode: data.code ?? "API_ERROR",
        message: data.message ?? "PhonePe link creation did not return a payment URL.",
      },
    };
  } catch (err) {
    return {
      mode: "api",
      paymentStatus: "pending",
      paymentLink: null,
      providerOrderId: null,
      metadata: {
        apiVersion: "v1",
        error: err instanceof Error ? err.message : "Network error calling PhonePe API",
      },
    };
  }
}

export async function verifyPhonePeTransactionStatus(
  merchantReferenceId: string
): Promise<PhonePeStatusCheckResult | null> {
  const mode = getPhonePeMode();
  if (mode === "payu") {
    return verifyPayuPaymentLinkStatus(merchantReferenceId);
  }
  if (mode === "cashfree") {
    return verifyCashfreeOrderStatus(merchantReferenceId);
  }
  if (mode !== "api") {
    return null;
  }

  // Official PhonePe Node.js SDK (@phonepe-pg/pg-sdk-node) status check
  if (hasV2Credentials()) {
    try {
      const client = getPhonePeSdkClient();
      if (!client) return null;

      const response = await client.getOrderStatus(merchantReferenceId, false);
      const mappedStatus = mapPhonePeOrderState(response.state);
      const completedDetail = response.paymentDetails?.find(
        (d) => d.state?.toUpperCase() === "COMPLETED"
      );
      const txnId =
        completedDetail?.transactionId ??
        response.paymentDetails?.[0]?.transactionId ??
        response.orderId ??
        null;

      return {
        verified: Boolean(mappedStatus === "paid" && txnId),
        paymentStatus: mappedStatus,
        transactionId: txnId,
        providerOrderId: response.orderId ?? merchantReferenceId,
        raw: JSON.parse(JSON.stringify(response)) as Record<string, unknown>,
      };
    } catch {
      return null;
    }
  }

  if (!hasV1Credentials()) {
    return null;
  }

  const baseUrl = (
    process.env.PHONEPE_BASE_URL ||
    (isProductionEnv()
      ? "https://api.phonepe.com/apis/hermes"
      : "https://api-preprod.phonepe.com/apis/pg-sandbox")
  ).replace(/\/+$/, "");
  const merchantId = process.env.PHONEPE_MERCHANT_ID!.trim();
  const saltKey = process.env.PHONEPE_SALT_KEY!.trim();
  const saltIndex = process.env.PHONEPE_SALT_INDEX?.trim() || "1";

  const statusPath = `/pg/v1/status/${merchantId}/${merchantReferenceId}`;
  const xVerify = generateStatusXVerify(statusPath, saltKey, saltIndex);

  try {
    const response = await fetch(`${baseUrl}${statusPath}`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        "X-VERIFY": xVerify,
        "X-MERCHANT-ID": merchantId,
      },
    });

    const body = (await response.json()) as {
      success?: boolean;
      code?: string;
      data?: {
        state?: string;
        transactionId?: string;
        merchantTransactionId?: string;
      };
    };

    const mappedStatus = mapPhonePeOrderState(body.data?.state || body.code);

    return {
      verified: Boolean(response.ok && body.success && mappedStatus === "paid"),
      paymentStatus: mappedStatus,
      transactionId: body.data?.transactionId ?? null,
      providerOrderId: body.data?.merchantTransactionId ?? merchantReferenceId,
      raw: body as Record<string, unknown>,
    };
  } catch {
    return null;
  }
}
