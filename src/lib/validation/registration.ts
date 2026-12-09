import { z } from "zod";
import { GENDERS, PACKAGES, TSHIRT_SIZES } from "@/lib/constants";

export const INDIAN_PHONE_REGEX = /^[6-9]\d{9}$/;

export function normalizeIndianPhone(value: string): string {
  const digits = value.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith("0")) {
    return digits.slice(1);
  }
  return digits;
}

const indianPhoneSchema = z
  .string()
  .trim()
  .transform(normalizeIndianPhone)
  .refine((val) => INDIAN_PHONE_REGEX.test(val), {
    message: "Enter a valid 10-digit Indian mobile number starting with 6-9.",
  });

export const registrationSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters.")
    .max(120, "Full name must be 120 characters or fewer."),
  age: z.coerce
    .number({ message: "Enter a valid age." })
    .int("Age must be a whole number.")
    .min(10, "Participant must be at least 10 years old.")
    .max(100, "Please enter a valid age (10–100)."),
  gender: z.enum(GENDERS, {
    message: "Please select a gender option.",
  }),
  mobile: indianPhoneSchema,
  whatsapp: indianPhoneSchema,
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Enter a valid email address.")
    .max(160, "Email address is too long."),
  city: z
    .string()
    .trim()
    .min(2, "City is required.")
    .max(100, "City must be 100 characters or fewer."),
  emergencyContact: indianPhoneSchema,
  tshirtSize: z.enum(TSHIRT_SIZES, {
    message: "Please select a T-shirt size.",
  }),
  packageId: z.enum(["5k", "10k"], {
    message: "Please select a race category (5 KM ₹799 or 10 KM ₹999).",
  }),
  privacyConsent: z.literal(true, {
    errorMap: () => ({
      message: "You must accept the terms, safety waiver, and privacy policy to register.",
    }),
  }),
  turnstileToken: z.string().trim().optional().default(""),
});

export type RegistrationInput = z.input<typeof registrationSchema>;
export type ValidatedRegistration = z.output<typeof registrationSchema>;

export function getPackageAmountPaise(packageId: keyof typeof PACKAGES): number {
  return PACKAGES[packageId].amountPaise;
}

export const statusLookupSchema = z
  .object({
    registrationId: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^TS1-[A-Z0-9]{6,12}$/, "Enter a valid Registration ID (e.g. TS1-AB12CD)."),
    mobile: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v ? normalizeIndianPhone(v) : undefined)),
    token: z.string().trim().optional(),
  })
  .refine(
    (data) => Boolean(data.token) || (Boolean(data.mobile) && INDIAN_PHONE_REGEX.test(data.mobile!)),
    {
      message: "Provide your 10-digit registered mobile number or a valid status link token.",
      path: ["mobile"],
    }
  );
