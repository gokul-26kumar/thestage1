import { z } from "zod";
import { EVENT_DETAILS, PACKAGES, type PackageType } from "./constants";
import { getStorageMode } from "./env";
import { createSupabaseAdminClient } from "./supabase/admin";
import type { QrPackagePaymentInfo, QrPaymentConfig } from "./types";
import { INDIAN_PHONE_REGEX, normalizeIndianPhone } from "./validation/registration";

const STORAGE_BUCKET = "payment-assets";
const PROOF_STORAGE_BUCKET = "payment-proofs";
const CONFIG_OBJECT_PATH = "qr-config.json";
const MAX_QR_FILE_BYTES = 4 * 1024 * 1024; // 4 MB
const MAX_PROOF_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_IMAGE_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/webp": "webp",
};

const DEFAULT_QR_CONFIG: QrPaymentConfig = {
  qr5kUrl: "/images/phonepe-akshay-qr.jpg",
  qr10kUrl: "/images/phonepe-akshay-qr.jpg",
  upiId: null,
  payeeName: "AKSHAY KUMAR N G",
  sameQrForBoth: true,
  updatedAt: null,
};

const globalForQr = globalThis as typeof globalThis & {
  __stage1QrConfig?: QrPaymentConfig;
  __stage1Proofs?: Map<string, { buffer: Buffer; mime: string }>;
};

function getMemoryProofStore(): Map<string, { buffer: Buffer; mime: string }> {
  if (!globalForQr.__stage1Proofs) {
    globalForQr.__stage1Proofs = new Map();
  }
  return globalForQr.__stage1Proofs;
}

function getMemoryQrConfig(): QrPaymentConfig {
  if (!globalForQr.__stage1QrConfig) {
    globalForQr.__stage1QrConfig = { ...DEFAULT_QR_CONFIG };
  }
  return globalForQr.__stage1QrConfig;
}

export function normalizeQrConfig(raw: Partial<QrPaymentConfig> | null | undefined): QrPaymentConfig {
  const payeeName = (raw?.payeeName || EVENT_DETAILS.brandName).trim().slice(0, 80);
  const upiId = raw?.upiId?.trim() ? raw.upiId.trim().slice(0, 120) : null;
  const sameQrForBoth = Boolean(raw?.sameQrForBoth);
  const qr5kUrl = raw?.qr5kUrl?.trim() || null;
  const qr10kUrl = raw?.qr10kUrl?.trim() || null;

  return {
    qr5kUrl,
    qr10kUrl,
    upiId,
    payeeName: payeeName || EVENT_DETAILS.brandName,
    sameQrForBoth,
    updatedAt: raw?.updatedAt || null,
  };
}

export function buildUpiDeepLink(params: {
  upiId: string | null;
  payeeName: string;
  amountInr: number;
  note: string;
}): string | null {
  if (!params.upiId) return null;
  const qs = new URLSearchParams({
    pa: params.upiId,
    pn: params.payeeName || EVENT_DETAILS.brandName,
    am: String(params.amountInr),
    cu: "INR",
    tn: params.note,
  });
  return `upi://pay?${qs.toString()}`;
}

export function resolveQrPaymentForPackage(
  config: QrPaymentConfig,
  packageId: PackageType,
  registrationId: string
): QrPackagePaymentInfo {
  const pkg = PACKAGES[packageId];
  const primaryUrl = packageId === "5k" ? config.qr5kUrl : config.qr10kUrl;
  const sharedFallback = config.sameQrForBoth
    ? config.qr5kUrl || config.qr10kUrl
    : null;
  const qrImageUrl = primaryUrl || sharedFallback;

  return {
    packageId,
    packageLabel: pkg.label,
    amountInr: pkg.amountInr,
    amountPaise: pkg.amountPaise,
    qrImageUrl,
    upiPayUri: buildUpiDeepLink({
      upiId: config.upiId,
      payeeName: config.payeeName,
      amountInr: pkg.amountInr,
      note: `TheStage1 ${registrationId}`,
    }),
    upiId: config.upiId,
    payeeName: config.payeeName,
  };
}

export const qrUtrSubmissionSchema = z
  .object({
    registrationId: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^TS1-[A-Z0-9]{6,12}$/, "Invalid Registration ID."),
    mobile: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v ? normalizeIndianPhone(v) : undefined)),
    token: z.string().trim().optional(),
    packageId: z.enum(["5k", "10k"], {
      message: "Select the paid race category (5K ₹799 or 10K ₹999).",
    }),
    paidAmountInr: z.coerce
      .number({ message: "Select the paid fee amount (₹799 or ₹999)." })
      .int(),
    utr: z
      .string()
      .trim()
      .transform((val) => val.toUpperCase().replace(/\s+/g, ""))
      .pipe(
        z
          .string()
          .regex(
            /^[A-Z0-9]{6,40}$/,
            "Enter a valid UPI UTR / Transaction Reference ID (6–40 letters or digits)."
          )
      ),
  })
  .refine(
    (data) => Boolean(data.token) || (Boolean(data.mobile) && INDIAN_PHONE_REGEX.test(data.mobile!)),
    {
      message: "Provide a valid status link token or registered 10-digit mobile number.",
      path: ["mobile"],
    }
  )
  .refine((data) => data.paidAmountInr === PACKAGES[data.packageId].amountInr, {
    message: "Selected payment amount must match the registered package fee (₹799 for 5K or ₹999 for 10K).",
    path: ["paidAmountInr"],
  });

export type ValidatedQrUtrSubmission = z.output<typeof qrUtrSubmissionSchema>;

async function ensurePublicAssetsBucket() {
  const supabase = createSupabaseAdminClient();
  const { data: buckets, error: listError } = await supabase.storage.listBuckets();
  if (listError) {
    throw new Error(`Unable to inspect storage buckets: ${listError.message}`);
  }
  const exists = (buckets ?? []).some((b) => b.name === STORAGE_BUCKET);
  if (!exists) {
    const { error: createError } = await supabase.storage.createBucket(STORAGE_BUCKET, {
      public: true,
      fileSizeLimit: MAX_QR_FILE_BYTES,
      allowedMimeTypes: ["image/png", "image/jpeg", "image/webp", "application/json"],
    });
    if (createError && !createError.message.toLowerCase().includes("already exists")) {
      throw new Error(`Unable to create storage bucket: ${createError.message}`);
    }
  }
  return supabase;
}

export async function getQrPaymentConfig(): Promise<QrPaymentConfig> {
  if (getStorageMode() === "memory") {
    return normalizeQrConfig(getMemoryQrConfig());
  }

  try {
    const supabase = createSupabaseAdminClient();
    const { data, error } = await supabase.storage
      .from(STORAGE_BUCKET)
      .download(CONFIG_OBJECT_PATH);

    if (error || !data) {
      return { ...DEFAULT_QR_CONFIG };
    }

    const text = await data.text();
    const parsed = JSON.parse(text) as Partial<QrPaymentConfig>;
    return normalizeQrConfig(parsed);
  } catch {
    return { ...DEFAULT_QR_CONFIG };
  }
}

function validateQrFile(file: File): { ext: string; mime: string } {
  if (file.size <= 0 || file.size > MAX_QR_FILE_BYTES) {
    throw new Error("QR code image must be between 1 byte and 4 MB.");
  }
  const mime = file.type.toLowerCase();
  const ext = ALLOWED_IMAGE_TYPES[mime];
  if (!ext) {
    throw new Error("Upload a valid PNG, JPG, or WEBP QR code image.");
  }
  return { ext, mime };
}

export async function saveQrPaymentConfig(input: {
  qr5kFile?: File | null;
  qr10kFile?: File | null;
  clear5k?: boolean;
  clear10k?: boolean;
  upiId?: string | null;
  payeeName?: string | null;
  sameQrForBoth?: boolean;
}): Promise<QrPaymentConfig> {
  const current = await getQrPaymentConfig();
  const next: QrPaymentConfig = {
    ...current,
    upiId:
      input.upiId !== undefined
        ? input.upiId?.trim() || null
        : current.upiId,
    payeeName:
      input.payeeName !== undefined
        ? input.payeeName?.trim() || EVENT_DETAILS.brandName
        : current.payeeName,
    sameQrForBoth:
      input.sameQrForBoth !== undefined ? input.sameQrForBoth : current.sameQrForBoth,
    updatedAt: new Date().toISOString(),
  };

  if (input.clear5k) next.qr5kUrl = null;
  if (input.clear10k) next.qr10kUrl = null;

  if (getStorageMode() === "memory") {
    if (input.qr5kFile) {
      const { mime } = validateQrFile(input.qr5kFile);
      const buf = Buffer.from(await input.qr5kFile.arrayBuffer());
      next.qr5kUrl = `data:${mime};base64,${buf.toString("base64")}`;
    }
    if (input.qr10kFile) {
      const { mime } = validateQrFile(input.qr10kFile);
      const buf = Buffer.from(await input.qr10kFile.arrayBuffer());
      next.qr10kUrl = `data:${mime};base64,${buf.toString("base64")}`;
    }
    if (next.sameQrForBoth) {
      const shared = next.qr5kUrl || next.qr10kUrl;
      if (shared) {
        next.qr5kUrl = next.qr5kUrl || shared;
        next.qr10kUrl = next.qr10kUrl || shared;
      }
    }
    globalForQr.__stage1QrConfig = normalizeQrConfig(next);
    return globalForQr.__stage1QrConfig;
  }

  const supabase = await ensurePublicAssetsBucket();
  const stamp = Date.now();

  if (input.qr5kFile) {
    const { ext, mime } = validateQrFile(input.qr5kFile);
    const objectName = `qr-5k-${stamp}.${ext}`;
    const buf = Buffer.from(await input.qr5kFile.arrayBuffer());
    const { error: uploadErr } = await supabase.storage
      .from(STORAGE_BUCKET)
      .upload(objectName, buf, { contentType: mime, upsert: true });
    if (uploadErr) {
      throw new Error(`Failed to upload 5K QR image: ${uploadErr.message}`);
    }
    const { data: pub } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(objectName);
    next.qr5kUrl = pub.publicUrl;
  }

  if (input.qr10kFile) {
    const { ext, mime } = validateQrFile(input.qr10kFile);
    const objectName = `qr-10k-${stamp}.${ext}`;
    const buf = Buffer.from(await input.qr10kFile.arrayBuffer());
    const { error: uploadErr } = await supabase.storage
      .from(STORAGE_BUCKET)
      .upload(objectName, buf, { contentType: mime, upsert: true });
    if (uploadErr) {
      throw new Error(`Failed to upload 10K QR image: ${uploadErr.message}`);
    }
    const { data: pub } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(objectName);
    next.qr10kUrl = pub.publicUrl;
  }

  if (next.sameQrForBoth) {
    const shared = next.qr5kUrl || next.qr10kUrl;
    if (shared) {
      next.qr5kUrl = next.qr5kUrl || shared;
      next.qr10kUrl = next.qr10kUrl || shared;
    }
  }

  const normalized = normalizeQrConfig(next);
  const configBlob = Buffer.from(JSON.stringify(normalized, null, 2), "utf8");
  const { error: cfgErr } = await supabase.storage
    .from(STORAGE_BUCKET)
    .upload(CONFIG_OBJECT_PATH, configBlob, {
      contentType: "application/json",
      upsert: true,
    });
  if (cfgErr) {
    throw new Error(`Failed to save QR configuration: ${cfgErr.message}`);
  }

  return normalized;
}

async function ensurePrivateProofBucket() {
  const supabase = createSupabaseAdminClient();
  const { data: buckets, error: listError } = await supabase.storage.listBuckets();
  if (listError) {
    throw new Error(`Unable to inspect storage buckets: ${listError.message}`);
  }
  const exists = (buckets ?? []).some((b) => b.name === PROOF_STORAGE_BUCKET);
  if (!exists) {
    const { error: createError } = await supabase.storage.createBucket(PROOF_STORAGE_BUCKET, {
      public: false,
      fileSizeLimit: MAX_PROOF_FILE_BYTES,
      allowedMimeTypes: ["image/png", "image/jpeg", "image/webp"],
    });
    if (createError && !createError.message.toLowerCase().includes("already exists")) {
      throw new Error(`Unable to create proof storage bucket: ${createError.message}`);
    }
  }
  return supabase;
}

function validateProofFile(file: File): { ext: string; mime: string } {
  if (file.size <= 0 || file.size > MAX_PROOF_FILE_BYTES) {
    throw new Error("Payment screenshot must be between 1 byte and 5 MB.");
  }
  const mime = file.type.toLowerCase();
  const ext = ALLOWED_IMAGE_TYPES[mime];
  if (!ext) {
    throw new Error("Upload a valid PNG, JPG, or WEBP payment screenshot.");
  }
  return { ext, mime };
}

export async function savePaymentScreenshot(params: {
  file: File;
  registrationId: string;
  merchantReferenceId: string;
}): Promise<{ path: string; mime: string }> {
  const { ext, mime } = validateProofFile(params.file);
  const safeReg = params.registrationId.replace(/[^A-Za-z0-9_-]/g, "");
  const safeRef = params.merchantReferenceId.replace(/[^A-Za-z0-9_-]/g, "");
  const objectPath = `proofs/${safeReg}/${safeRef}-${Date.now()}.${ext}`;
  const buffer = Buffer.from(await params.file.arrayBuffer());

  if (getStorageMode() === "memory") {
    getMemoryProofStore().set(objectPath, { buffer, mime });
    return { path: objectPath, mime };
  }

  const supabase = await ensurePrivateProofBucket();
  const { error } = await supabase.storage
    .from(PROOF_STORAGE_BUCKET)
    .upload(objectPath, buffer, { contentType: mime, upsert: true });

  if (error) {
    throw new Error(`Failed to upload payment screenshot: ${error.message}`);
  }

  return { path: objectPath, mime };
}

export async function readPaymentScreenshot(
  objectPath: string
): Promise<{ buffer: Buffer; mime: string } | null> {
  const cleanPath = objectPath.trim();
  if (!cleanPath || !cleanPath.startsWith("proofs/")) {
    return null;
  }

  if (getStorageMode() === "memory") {
    return getMemoryProofStore().get(cleanPath) ?? null;
  }

  const supabase = createSupabaseAdminClient();
  const { data, error } = await supabase.storage
    .from(PROOF_STORAGE_BUCKET)
    .download(cleanPath);

  if (error || !data) {
    return null;
  }

  const buffer = Buffer.from(await data.arrayBuffer());
  const ext = cleanPath.split(".").pop()?.toLowerCase();
  const mime =
    ext === "png"
      ? "image/png"
      : ext === "webp"
      ? "image/webp"
      : "image/jpeg";

  return { buffer, mime };
}
