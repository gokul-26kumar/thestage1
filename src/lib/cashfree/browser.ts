import { load } from "@cashfreepayments/cashfree-js";
import type { CashfreeCheckoutSession } from "@/lib/types";

export async function launchCashfreeCheckout(
  session: CashfreeCheckoutSession
): Promise<{ ok: boolean; error?: string }> {
  try {
    const cashfree = await load({ mode: session.environment });
    if (!cashfree) {
      return {
        ok: false,
        error: "Unable to load Cashfree Checkout SDK. Please check your connection and try again.",
      };
    }

    const result = await cashfree.checkout({
      paymentSessionId: session.paymentSessionId,
      redirectTarget: "_self",
    });

    if (result?.error?.message) {
      return { ok: false, error: result.error.message };
    }

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Unable to open Cashfree checkout. Please try again.",
    };
  }
}
