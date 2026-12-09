import { randomBytes } from "node:crypto";

const SAFE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

function randomChars(length: number): string {
  const bytes = randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i += 1) {
    out += SAFE_ALPHABET[bytes[i] % SAFE_ALPHABET.length];
  }
  return out;
}

export function generateRegistrationId(): string {
  return `TS1-${randomChars(6)}`;
}

export function generateMerchantReferenceId(registrationId: string, attempt = 1): string {
  const compact = registrationId.replace(/[^A-Z0-9]/gi, "").toUpperCase();
  const suffix = randomChars(4);
  return `TS1PAY-${compact}-${attempt}-${suffix}`;
}
