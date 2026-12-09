export interface TurnstileVerificationResult {
  success: boolean;
  error?: string;
}

export async function verifyTurnstileToken(
  token: string | undefined,
  remoteIp?: string
): Promise<TurnstileVerificationResult> {
  const secretKey = process.env.TURNSTILE_SECRET_KEY?.trim();

  // In local dev or when explicit staging bypass is enabled before domain Turnstile keys are added
  if (!secretKey) {
    if (
      process.env.NODE_ENV === "production" &&
      process.env.TURNSTILE_BYPASS !== "true"
    ) {
      return {
        success: false,
        error: "Bot protection is not configured on the server.",
      };
    }
    return { success: true };
  }

  if (!token || token.trim().length === 0) {
    return {
      success: false,
      error: "Please complete the bot verification check.",
    };
  }

  const formData = new URLSearchParams();
  formData.append("secret", secretKey);
  formData.append("response", token.trim());
  if (remoteIp && remoteIp !== "unknown") {
    formData.append("remoteip", remoteIp);
  }

  try {
    const response = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: formData.toString(),
      }
    );

    if (!response.ok) {
      return {
        success: false,
        error: "Unable to verify bot protection challenge.",
      };
    }

    const result = (await response.json()) as {
      success: boolean;
      "error-codes"?: string[];
    };

    if (!result.success) {
      return {
        success: false,
        error: "Bot verification failed. Please retry.",
      };
    }

    return { success: true };
  } catch {
    return {
      success: false,
      error: "Bot verification service unreachable.",
    };
  }
}
