import assert from "node:assert/strict";
import { createHash, createHmac } from "node:crypto";
import test from "node:test";
import {
  buildParticipantsExportCsv,
  buildPhonePeBulkLinksCsv,
  parseReconciliationCsv,
  sanitizeCsvCell,
} from "../src/lib/phonepe/csv";
import {
  generateXVerify,
  verifyHmacWebhookSignature,
  verifyXVerifyCallback,
} from "../src/lib/phonepe/crypto";
import { createStatusToken, verifyStatusToken } from "../src/lib/security/status-token";
import {
  safeJsonParse,
  safePickOwnProperty,
  sanitizeWorkerOptions,
  stripDangerousKeys,
} from "../src/lib/security/prototype-guard";
import { mapPhonePeOrderState } from "../src/lib/phonepe/client";
import { DATA_RETENTION_UNTIL_ISO, PACKAGES } from "../src/lib/constants";
import {
  applyVerifiedPaymentTransition,
  createRegistrationRecord,
  deleteParticipantRecord,
  deleteUnpaidParticipantsBulk,
  DuplicateUtrError,
  getParticipantDetail,
  getRemainingCapacitySummary,
  purgeExpiredParticipants,
  submitQrPaymentUtr,
} from "../src/lib/data/repository";
import {
  annotateFollowUpDuplicates,
  computeParticipantBreakdown,
} from "../src/lib/admin/followups";
import { ensureRacePassPdf, ensureRacePassPng } from "../src/lib/race-pass/service";
import {
  qrUtrSubmissionSchema,
  resolveQrPaymentForPackage,
} from "../src/lib/qr-payment";
import {
  mapCashfreeStates,
  signCashfreeWebhookPayload,
  verifyCashfreeWebhookSignature,
} from "../src/lib/cashfree/client";
import { resolveBccAddress, isEmailRateLimitError } from "../src/lib/notifications/dispatch";
import { collaborationPartners } from "../src/components/collaboration-partners";
import { buildFormalRacePassEmail } from "../src/lib/notifications/race-pass-email";
import { buildFormalRetryPaymentEmail } from "../src/lib/notifications/retry-payment-email";
import {
  getPackageAmountPaise,
  registrationSchema,
} from "../src/lib/validation/registration";
import type { ParticipantRecord, PaymentAttemptWithParticipant } from "../src/lib/types";

test("registrationSchema accepts valid Indian participant and derives package amount", () => {
  const parsed = registrationSchema.safeParse({
    fullName: "Priya Nair",
    age: "23",
    gender: "Female",
    mobile: "+91 9876543210",
    whatsapp: "09876543210",
    email: "Priya.Nair@Example.COM",
    city: "Kochi",
    emergencyContact: "9123456789",
    tshirtSize: "M",
    packageId: "10k",
    privacyConsent: true,
  });

  assert.equal(parsed.success, true);
  if (parsed.success) {
    assert.equal(parsed.data.mobile, "9876543210");
    assert.equal(parsed.data.whatsapp, "9876543210");
    assert.equal(parsed.data.email, "priya.nair@example.com");
    assert.equal(getPackageAmountPaise(parsed.data.packageId), 99900);
    assert.equal(getPackageAmountPaise("5k"), 79900);
  }
});

test("registrationSchema rejects invalid mobile, missing consent, and out-of-range age", () => {
  const parsed = registrationSchema.safeParse({
    fullName: "A",
    age: 5,
    gender: "Male",
    mobile: "1234567890",
    whatsapp: "98765",
    email: "bad-email",
    city: "",
    emergencyContact: "0000000000",
    tshirtSize: "XXL",
    packageId: "vip",
    privacyConsent: false,
  });

  assert.equal(parsed.success, false);
});

test("sanitizeCsvCell neutralizes spreadsheet formula injection", () => {
  assert.equal(sanitizeCsvCell("=SUM(A1:A2)"), "'=SUM(A1:A2)");
  assert.equal(sanitizeCsvCell("+cmd|' /C calc'!A0"), "'+cmd|' /C calc'!A0");
  assert.equal(sanitizeCsvCell("-1+1"), "'-1+1");
  assert.equal(sanitizeCsvCell("@HYPERLINK"), "'@HYPERLINK");
  assert.equal(sanitizeCsvCell("Normal Name"), "Normal Name");
});

test("CSV export and reconciliation parser enforce transaction_id for paid rows", () => {
  const participant: ParticipantRecord = {
    participant_id: "p1",
    registration_id: "TS1-ABC234",
    full_name: "=Malicious",
    age: 25,
    gender: "Male",
    mobile: "9876543210",
    whatsapp: "9876543210",
    email: "test@example.com",
    city: "Pune",
    emergency_contact: "9876543211",
    tshirt_size: "L",
    package: "5k",
    amount: 79900,
    payment_status: "pending",
    privacy_consent: true,
    privacy_consent_at: "2026-12-08T10:00:00Z",
    expires_at: DATA_RETENTION_UNTIL_ISO,
    created_at: "2026-12-08T10:00:00Z",
    updated_at: "2026-12-08T10:00:00Z",
  };

  const exported = buildParticipantsExportCsv([participant]);
  assert.ok(exported.includes("'=Malicious"));

  const attempts: PaymentAttemptWithParticipant[] = [
    {
      payment_id: "pay1",
      participant_id: "p1",
      merchant_reference_id: "TS1PAY-TS1ABC234-1-ABCD",
      provider_order_id: null,
      amount: 79900,
      payment_status: "pending",
      transaction_id: null,
      payment_link: null,
      source: "bulk_csv",
      raw_metadata: {},
      created_at: "2026-12-08T10:00:00Z",
      updated_at: "2026-12-08T10:00:00Z",
      participant: {
        registration_id: "TS1-ABC234",
        full_name: "Test User",
        mobile: "9876543210",
        whatsapp: "9876543210",
        email: "test@example.com",
        package: "5k",
      },
    },
  ];
  const bulkCsv = buildPhonePeBulkLinksCsv(attempts);
  assert.ok(bulkCsv.includes("TS1PAY-TS1ABC234-1-ABCD"));

  const missingTxn = parseReconciliationCsv(
    "merchant_reference_id,payment_status,transaction_id\nTS1PAY-1,paid,"
  );
  assert.equal(missingTxn.rows.length, 0);
  assert.equal(missingTxn.errors.length, 1);

  const validReconcile = parseReconciliationCsv(
    "merchant_reference_id,payment_status,transaction_id,payment_link\nTS1PAY-1,paid,TXN999,https://phon.pe/1"
  );
  assert.equal(validReconcile.errors.length, 0);
  assert.equal(validReconcile.rows[0]?.newStatus, "paid");
  assert.equal(validReconcile.rows[0]?.transactionId, "TXN999");
});

test("PhonePe X-VERIFY, HMAC webhook, and status token verification work accurately", () => {
  const payload = Buffer.from(JSON.stringify({ ok: true })).toString("base64");

  const outboundSig = generateXVerify(payload, "/pg/v1/pay", "salt-secret", 1);
  const expectedOutbound = `${createHash("sha256")
    .update(`${payload}/pg/v1/pay` + "salt-secret")
    .digest("hex")}###1`;
  assert.equal(outboundSig, expectedOutbound);

  const callbackSig = `${createHash("sha256")
    .update(`${payload}salt-secret`)
    .digest("hex")}###1`;
  assert.equal(verifyXVerifyCallback(payload, callbackSig, "salt-secret", 1), true);
  assert.equal(verifyXVerifyCallback(payload, callbackSig, "wrong-secret", 1), false);

  const rawBody = JSON.stringify({ event: "PAYMENT_SUCCESS", state: "COMPLETED" });
  const hmacHex = createHmac("sha256", "wh-secret")
    .update(rawBody)
    .digest("hex");
  assert.equal(
    verifyHmacWebhookSignature(rawBody, hmacHex, "key1", "wh-secret", "key1"),
    true
  );
  assert.equal(
    verifyHmacWebhookSignature(rawBody, hmacHex, "wrong-key", "wh-secret", "key1"),
    false
  );

  const token = createStatusToken("TS1-XYZ789");
  assert.equal(verifyStatusToken("TS1-XYZ789", token), true);
  assert.equal(verifyStatusToken("TS1-OTHER1", token), false);

  assert.equal(mapPhonePeOrderState("COMPLETED"), "paid");
  assert.equal(mapPhonePeOrderState("PAYMENT_SUCCESS"), "paid");
  assert.equal(mapPhonePeOrderState("FAILED"), "failed");
  assert.equal(mapPhonePeOrderState("EXPIRED"), "expired");
  assert.equal(mapPhonePeOrderState("PENDING"), "processing");
});

test("participant retention keeps records before Feb 20, 2027 and auto-deletes after expiry", async () => {
  const created = await createRegistrationRecord({
    fullName: "Retention Runner",
    age: 26,
    gender: "Male",
    mobile: "9876543299",
    whatsapp: "9876543299",
    email: "retention@example.com",
    city: "Bengaluru",
    emergencyContact: "9876543298",
    tshirtSize: "M",
    packageId: "5k",
    privacyConsent: true,
    turnstileToken: "",
  });

  assert.equal(created.participant.expires_at, DATA_RETENTION_UNTIL_ISO);

  const beforeExpiry = await purgeExpiredParticipants(Date.parse("2027-02-19T12:00:00+05:30"));
  assert.equal(beforeExpiry, 0);

  const capBefore = await getRemainingCapacitySummary();
  assert.equal(capBefore.totalRegistrations >= 1, true);

  const afterExpiry = await purgeExpiredParticipants(Date.parse("2027-02-21T00:00:00+05:30"));
  assert.equal(afterExpiry >= 1, true);

  const capAfter = await getRemainingCapacitySummary();
  assert.equal(capAfter.totalRegistrations, 0);
});

test("dual-package QR payment accepts 5K (₹799) and 10K (₹999), validates amount, and blocks duplicate UTR", async () => {
  const separateConfig = {
    qr5kUrl: "https://cdn.example.com/qr-5k.png",
    qr10kUrl: "https://cdn.example.com/qr-10k.png",
    upiId: "thestage1@ybl",
    payeeName: "THE STAGE 1",
    sameQrForBoth: false,
    updatedAt: null,
  };

  const fiveKInfo = resolveQrPaymentForPackage(separateConfig, "5k", "TS1-AAA111");
  assert.equal(fiveKInfo.amountInr, 799);
  assert.equal(fiveKInfo.qrImageUrl, "https://cdn.example.com/qr-5k.png");
  assert.ok(fiveKInfo.upiPayUri?.includes("am=799"));

  const tenKInfo = resolveQrPaymentForPackage(separateConfig, "10k", "TS1-BBB222");
  assert.equal(tenKInfo.amountInr, 999);
  assert.equal(tenKInfo.qrImageUrl, "https://cdn.example.com/qr-10k.png");
  assert.ok(tenKInfo.upiPayUri?.includes("am=999"));

  const sharedConfig = {
    qr5kUrl: "https://cdn.example.com/shared-qr.png",
    qr10kUrl: null,
    upiId: null,
    payeeName: "THE STAGE 1",
    sameQrForBoth: true,
    updatedAt: null,
  };
  assert.equal(
    resolveQrPaymentForPackage(sharedConfig, "10k", "TS1-BBB222").qrImageUrl,
    "https://cdn.example.com/shared-qr.png"
  );

  // Mismatched fee amount must fail validation
  const badAmount = qrUtrSubmissionSchema.safeParse({
    registrationId: "TS1-AAA111",
    mobile: "9876543210",
    packageId: "10k",
    paidAmountInr: 799,
    utr: "434512345678",
  });
  assert.equal(badAmount.success, false);

  const r5 = await createRegistrationRecord({
    fullName: "Runner FiveK",
    age: 24,
    gender: "Male",
    mobile: "9876500001",
    whatsapp: "9876500001",
    email: "fivek@example.com",
    city: "Bengaluru",
    emergencyContact: "9876500002",
    tshirtSize: "M",
    packageId: "5k",
    privacyConsent: true,
    turnstileToken: "",
  });

  const r10 = await createRegistrationRecord({
    fullName: "Runner TenK",
    age: 28,
    gender: "Female",
    mobile: "9876500003",
    whatsapp: "9876500003",
    email: "tenk@example.com",
    city: "Bengaluru",
    emergencyContact: "9876500004",
    tshirtSize: "L",
    packageId: "10k",
    privacyConsent: true,
    turnstileToken: "",
  });

  const sub5 = await submitQrPaymentUtr({
    registrationId: r5.participant.registration_id,
    mobile: "9876500001",
    validToken: false,
    packageId: "5k",
    paidAmountInr: 799,
    utr: "UTR5K12345678",
  });
  assert.equal(sub5.paymentStatus, "processing");
  assert.equal(sub5.submittedUtr, "UTR5K12345678");
  assert.equal(sub5.submittedAmountInr, 799);

  await assert.rejects(
    () =>
      submitQrPaymentUtr({
        registrationId: r10.participant.registration_id,
        mobile: "9876500003",
        validToken: false,
        packageId: "10k",
        paidAmountInr: 999,
        utr: "UTR5K12345678",
      }),
    DuplicateUtrError
  );

  const sub10 = await submitQrPaymentUtr({
    registrationId: r10.participant.registration_id,
    mobile: "9876500003",
    validToken: false,
    packageId: "10k",
    paidAmountInr: 999,
    utr: "UTR10K87654321",
  });
  assert.equal(sub10.paymentStatus, "processing");
  assert.equal(sub10.submittedUtr, "UTR10K87654321");
  assert.equal(sub10.submittedAmountInr, 999);
});

test("Cashfree webhook HMAC signature verification and order state mapping work accurately", () => {
  const secret = "cfsk_ma_test_secret_example";
  const ts = "1733890000000";
  const rawBody = JSON.stringify({
    type: "PAYMENT_SUCCESS_WEBHOOK",
    data: {
      order: { order_id: "TS1PAY-TEST-1", order_amount: 799 },
      payment: { cf_payment_id: "1453002795", payment_status: "SUCCESS" },
    },
  });

  const validSig = signCashfreeWebhookPayload(ts, rawBody, secret);
  assert.equal(
    verifyCashfreeWebhookSignature({
      rawBody,
      signature: validSig,
      timestamp: ts,
      secretKey: secret,
    }).verified,
    true
  );

  assert.equal(
    verifyCashfreeWebhookSignature({
      rawBody: rawBody.replace("799", "1"),
      signature: validSig,
      timestamp: ts,
      secretKey: secret,
    }).verified,
    false
  );

  assert.equal(
    verifyCashfreeWebhookSignature({
      rawBody,
      signature: validSig,
      timestamp: "1733890000999",
      secretKey: secret,
    }).verified,
    false
  );

  assert.equal(
    mapCashfreeStates("PAID", [{ cf_payment_id: "99", payment_status: "SUCCESS" }]).status,
    "paid"
  );
  assert.equal(
    mapCashfreeStates("ACTIVE", [{ cf_payment_id: "99", payment_status: "FAILED" }]).status,
    "failed"
  );
  assert.equal(mapCashfreeStates("EXPIRED", []).status, "expired");
  assert.equal(mapCashfreeStates("ACTIVE", []).status, "link_generated");
});

test("Race Pass generates PNG and PDF only after verified Paid status, deduplicates, and enforces mobile auth", async () => {
  const created = await createRegistrationRecord({
    fullName: "Ananya Deshmukh",
    age: 29,
    gender: "Female",
    mobile: "9876540011",
    whatsapp: "9876540011",
    email: "ananya@example.com",
    city: "Bengaluru",
    emergencyContact: "9876540012",
    tshirtSize: "M",
    packageId: "10k",
    privacyConsent: true,
    turnstileToken: "",
  });

  // Scenario B: Pending registration must not generate a Race Pass
  const pendingRes = await ensureRacePassPng({
    registrationId: created.participant.registration_id,
    mobile: "9876540011",
  });
  assert.equal(pendingRes.ok, false);
  if (!pendingRes.ok) {
    assert.equal(pendingRes.reason, "not_paid");
  }

  // Wrong mobile must be rejected
  const wrongMobile = await ensureRacePassPng({
    registrationId: created.participant.registration_id,
    mobile: "9876549999",
  });
  assert.equal(wrongMobile.ok, false);
  if (!wrongMobile.ok) {
    assert.equal(wrongMobile.reason, "not_found");
  }

  // Scenario C: Failed payment must not generate a Race Pass
  await applyVerifiedPaymentTransition({
    merchantReferenceId: created.paymentAttempt.merchant_reference_id,
    newStatus: "failed",
  });
  const failedRes = await ensureRacePassPng({
    registrationId: created.participant.registration_id,
    mobile: "9876540011",
  });
  assert.equal(failedRes.ok, false);
  if (!failedRes.ok) {
    assert.equal(failedRes.reason, "not_paid");
    assert.equal(failedRes.paymentStatus, "failed");
  }

  // Scenario A: Verified Paid payment unlocks high-res PNG + PDF without duplicate regeneration
  await applyVerifiedPaymentTransition({
    merchantReferenceId: created.paymentAttempt.merchant_reference_id,
    newStatus: "paid",
    transactionId: "CF_PAY_987654321",
  });

  const firstGen = await ensureRacePassPng({
    registrationId: created.participant.registration_id,
    mobile: "9876540011",
  });
  assert.equal(firstGen.ok, true);
  if (firstGen.ok) {
    assert.equal(firstGen.newlyGenerated, true);
    assert.equal(firstGen.pngBuffer.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
  }

  const secondGen = await ensureRacePassPng({
    registrationId: created.participant.registration_id,
    mobile: "9876540011",
  });
  assert.equal(secondGen.ok, true);
  if (secondGen.ok) {
    assert.equal(secondGen.newlyGenerated, false);
  }

  const pdfRes = await ensureRacePassPdf({
    registrationId: created.participant.registration_id,
    mobile: "9876540011",
  });
  assert.equal(pdfRes.ok, true);
  if (pdfRes.ok) {
    assert.equal(pdfRes.pdfBuffer.subarray(0, 5).toString("utf8"), "%PDF-");
  }
});

test("prototype pollution guards strip dangerous JSON keys and ignore inherited properties", () => {
  const maliciousPayload =
    '{"__proto__":{"polluted":true},"constructor":{"prototype":{"admin":true}},"nested":{"prototype":{"x":1},"ok":"yes"}}';
  const parsed = safeJsonParse<Record<string, unknown>>(maliciousPayload);

  assert.equal(Object.hasOwn(parsed, "__proto__"), false);
  assert.equal(Object.hasOwn(parsed, "constructor"), false);
  assert.equal(({} as Record<string, unknown>).polluted, undefined);
  assert.equal(({} as Record<string, unknown>).admin, undefined);

  const nested = safePickOwnProperty(parsed, "nested") as Record<string, unknown>;
  assert.equal(nested.ok, "yes");
  assert.equal(Object.hasOwn(nested, "prototype"), false);

  const rawWithOwnProto = JSON.parse(
    '{"__proto__":{"execArgv":["--eval=1"]},"constructor":{"env":{"NODE_OPTIONS":"--require=evil"}},"safeField":"value"}'
  ) as Record<string, unknown>;
  const merged = stripDangerousKeys(rawWithOwnProto);
  assert.equal(Object.hasOwn(merged, "safeField"), true);
  assert.equal(Object.hasOwn(merged, "__proto__"), false);
  assert.equal(Object.hasOwn(merged, "constructor"), false);
  assert.equal((merged as Record<string, unknown>).execArgv, undefined);
});

test("worker option sanitizer blocks inherited Object.prototype gadgets and unsafe flags", () => {
  const proto = Object.prototype as Record<string, unknown>;
  try {
    proto.filename = "/tmp/attacker-rce.js";
    proto.execArgv = ["--eval", "process.exit(1)"];
    proto.env = { NODE_OPTIONS: "--require=/tmp/attacker.js" };
    proto.argv = ["--malicious"];
    proto.resourceLimits = { maxOldGenerationSizeMb: 4096 };

    // Inherited properties must NEVER influence empty or unrelated worker options
    const sanitized = sanitizeWorkerOptions({});
    assert.equal(Object.getPrototypeOf(sanitized), null);
    assert.equal(sanitized.filename, undefined);
    assert.equal(sanitized.execArgv, undefined);
    assert.equal(sanitized.env, undefined);
    assert.equal(sanitized.argv, undefined);
    assert.equal(sanitized.resourceLimits, undefined);
    assert.equal(safePickOwnProperty({}, "filename"), undefined);
  } finally {
    delete proto.filename;
    delete proto.execArgv;
    delete proto.env;
    delete proto.argv;
    delete proto.resourceLimits;
  }

  // Own malicious execArgv / unauthorized filename / NODE_OPTIONS env must be rejected
  assert.throws(() =>
    sanitizeWorkerOptions({ execArgv: ["--eval=require('fs')"] })
  );
  assert.throws(() =>
    sanitizeWorkerOptions(
      { filename: "unlisted-worker.js" },
      { allowedFilenames: ["trusted-worker.js"] }
    )
  );
  assert.throws(() =>
    sanitizeWorkerOptions({ env: { NODE_OPTIONS: "--inspect" } }, { allowCustomEnv: true })
  );

  // Valid allowlisted own properties are preserved cleanly
  const valid = sanitizeWorkerOptions(
    {
      filename: "trusted-worker.js",
      execArgv: ["--max-old-space-size=512"],
      resourceLimits: { maxOldGenerationSizeMb: 512 },
    },
    { allowedFilenames: ["trusted-worker.js"] }
  );
  assert.equal(valid.filename, "trusted-worker.js");
  assert.deepEqual(valid.execArgv, ["--max-old-space-size=512"]);
  assert.equal(valid.resourceLimits?.maxOldGenerationSizeMb, 512);
});

test("deleteParticipantRecord removes participant and attempts, and 10k uses Fitness Run", async () => {
  process.env.STORAGE_MODE = "memory";
  assert.ok(PACKAGES["10k"].description.toLowerCase().includes("fitness run"));

  const created = await createRegistrationRecord({
    fullName: "Uninterested Runner",
    age: 31,
    gender: "Female",
    mobile: "9876548899",
    whatsapp: "9876548899",
    email: "uninterested@example.com",
    city: "Bengaluru",
    emergencyContact: "9876548800",
    tshirtSize: "L",
    packageId: "10k",
    privacyConsent: true,
    turnstileToken: "",
  });

  const before = await getParticipantDetail(created.participant.participant_id);
  assert.ok(before);

  const deleted = await deleteParticipantRecord({
    participantId: created.participant.participant_id,
  });
  assert.ok(deleted);
  assert.equal(deleted.deleted.registration_id, created.participant.registration_id);
  assert.equal(deleted.attemptsDeleted, 1);

  const after = await getParticipantDetail(created.participant.participant_id);
  assert.equal(after, null);
});

test("buildFormalRacePassEmail builds formal subject, plain text, and XSS-safe HTML", () => {
  const email = buildFormalRacePassEmail({
    participant: {
      participant_id: "pid-1",
      registration_id: "TS1-EMAIL1",
      full_name: "Ananya <script>alert(1)</script> Rao",
      age: 26,
      gender: "Female",
      mobile: "9876500112",
      whatsapp: "9876500112",
      email: "ananya@example.com",
      city: "Bengaluru",
      emergency_contact: "9876500113",
      tshirt_size: "M",
      package: "10k",
      amount: 99900,
      payment_status: "paid",
      privacy_consent: true,
      privacy_consent_at: "2026-12-25T10:00:00Z",
      expires_at: DATA_RETENTION_UNTIL_ISO,
      created_at: "2026-12-25T10:00:00Z",
      updated_at: "2026-12-25T10:00:00Z",
    },
    transactionId: "CF_TXN_7788",
    statusUrl: "https://thestage1.com/payment/status?ref=TS1-EMAIL1&token=abc",
  });

  assert.ok(email.subject.includes("TS1-EMAIL1"));
  assert.ok(email.text.includes("10 KM Fitness Run"));
  assert.ok(email.text.includes("support@thestage1.com"));
  assert.ok(email.text.includes("PAID / CONFIRMED"));
  assert.equal(email.html.includes("<script>alert(1)</script>"), false);
  assert.ok(email.html.includes("&lt;script&gt;alert(1)&lt;/script&gt;"));
});

test("buildFormalRetryPaymentEmail renders formal subject, CTA link, and safe HTML", () => {
  const retryEmail = buildFormalRetryPaymentEmail({
    participant: {
      participant_id: "pid-2",
      registration_id: "TS1-RETRY1",
      full_name: "Kiran <img src=x onerror=1> Patel",
      age: 30,
      gender: "Male",
      mobile: "9876500222",
      whatsapp: "9876500222",
      email: "kiran@example.com",
      city: "Bengaluru",
      emergency_contact: "9876500223",
      tshirt_size: "L",
      package: "5k",
      amount: 79900,
      payment_status: "pending",
      privacy_consent: true,
      privacy_consent_at: "2026-12-25T10:00:00Z",
      expires_at: DATA_RETENTION_UNTIL_ISO,
      created_at: "2026-12-25T10:00:00Z",
      updated_at: "2026-12-25T10:00:00Z",
    },
    statusUrl: "https://thestage1.com/payment/status?ref=TS1-RETRY1&token=xyz",
    paymentStatus: "pending",
  });

  assert.ok(retryEmail.subject.includes("TS1-RETRY1"));
  assert.ok(retryEmail.text.includes("https://thestage1.com/payment/status?ref=TS1-RETRY1&token=xyz"));
  assert.ok(retryEmail.text.includes("support@thestage1.com"));
  assert.equal(retryEmail.html.includes("<img src=x"), false);
  assert.ok(retryEmail.html.includes("&lt;img src=x onerror=1&gt;"));
});

test("resolveBccAddress copies support@thestage1.com for participant emails and skips self-BCC", () => {
  assert.equal(resolveBccAddress("runner@example.com"), "support@thestage1.com");
  assert.equal(resolveBccAddress("SUPPORT@thestage1.com"), undefined);
  assert.equal(
    isEmailRateLimitError("Message failed: 451 4.7.1 Sender domain is newly registered: rate limited, try again later"),
    true
  );
  assert.equal(isEmailRateLimitError("Invalid recipient"), false);
});

test("computeParticipantBreakdown & annotateFollowUpDuplicates track kits, categories, and paid duplicates", () => {
  const breakdown = computeParticipantBreakdown([
    { payment_status: "paid", amount: 79900, package: "5k", tshirt_size: "M" },
    { payment_status: "paid", amount: 99900, package: "10k", tshirt_size: "L" },
    { payment_status: "pending", amount: 99900, package: "10k", tshirt_size: "L" },
  ]);
  assert.equal(breakdown.categoryCounts.k5Paid, 1);
  assert.equal(breakdown.categoryCounts.k10Paid, 1);
  assert.equal(breakdown.categoryCounts.k10Pending, 1);
  assert.equal(breakdown.tshirtCounts.M.paid, 1);
  assert.equal(breakdown.tshirtCounts.L.paid, 1);
  assert.equal(breakdown.tshirtCounts.L.pending, 1);

  const followUps: PaymentAttemptWithParticipant[] = [
    {
      payment_id: "pay-1",
      participant_id: "p-unpaid-1",
      merchant_reference_id: "TS1PAY-1",
      provider_order_id: null,
      amount: 79900,
      payment_status: "pending",
      transaction_id: null,
      payment_link: null,
      source: "api",
      raw_metadata: {},
      created_at: "2026-12-25T10:00:00Z",
      updated_at: "2026-12-25T10:00:00Z",
      participant: {
        registration_id: "TS1-DUP001",
        full_name: "Runner Dup",
        mobile: "9876500111",
        whatsapp: "9876500111",
        email: "dup@example.com",
        package: "5k",
      },
    },
    {
      payment_id: "pay-2",
      participant_id: "p-unpaid-2",
      merchant_reference_id: "TS1PAY-2",
      provider_order_id: null,
      amount: 79900,
      payment_status: "pending",
      transaction_id: null,
      payment_link: null,
      source: "api",
      raw_metadata: {},
      created_at: "2026-12-25T10:05:00Z",
      updated_at: "2026-12-25T10:05:00Z",
      participant: {
        registration_id: "TS1-DUP002",
        full_name: "Runner Dup",
        mobile: "9876500111",
        whatsapp: "9876500111",
        email: "dup@example.com",
        package: "5k",
      },
    },
  ];

  const annotated = annotateFollowUpDuplicates(followUps, [
    {
      registration_id: "TS1-PAID99",
      mobile: "9876500111",
      whatsapp: "9876500111",
      email: "dup@example.com",
    },
  ]);

  assert.deepEqual(annotated[0]?.alreadyPaidRegIds, ["TS1-PAID99"]);
  assert.equal(annotated[0]?.duplicatePendingCount, 2);
});

test("deleteUnpaidParticipantsBulk deletes unpaid rows and protects paid rows", async () => {
  process.env.ALLOW_MEMORY_STORAGE = "true";
  const unpaid = await createRegistrationRecord({
    fullName: "Bulk Unpaid",
    age: 26,
    gender: "Male",
    mobile: "9876547701",
    whatsapp: "9876547701",
    email: "bulkunpaid@example.com",
    city: "Bengaluru",
    emergencyContact: "9876547702",
    tshirtSize: "M",
    packageId: "5k",
    privacyConsent: true,
    turnstileToken: "",
  });

  const paid = await createRegistrationRecord({
    fullName: "Bulk Paid Protected",
    age: 27,
    gender: "Female",
    mobile: "9876547703",
    whatsapp: "9876547703",
    email: "bulkpaid@example.com",
    city: "Bengaluru",
    emergencyContact: "9876547704",
    tshirtSize: "S",
    packageId: "10k",
    privacyConsent: true,
    turnstileToken: "",
  });
  await applyVerifiedPaymentTransition({
    merchantReferenceId: paid.paymentAttempt.merchant_reference_id,
    newStatus: "paid",
    transactionId: "TXN-PROTECTED-1",
    metadata: { verificationSource: "test" },
  });

  const result = await deleteUnpaidParticipantsBulk([
    unpaid.participant.registration_id,
    paid.participant.registration_id,
  ]);
  assert.equal(result.deleted.length, 1);
  assert.equal(result.deleted[0]?.registrationId, unpaid.participant.registration_id);
  assert.deepEqual(result.skippedPaid, [paid.participant.registration_id]);
  assert.ok(await getParticipantDetail(paid.participant.registration_id));
});

test("collaborationPartners matches exact order, local WebP assets, and intrinsic dimensions", () => {
  assert.deepEqual(
    collaborationPartners.map((p) => p.id),
    ["beda-bro", "manipal-hospitals", "indian-police-tv"]
  );
  assert.deepEqual(
    collaborationPartners.map((p) => p.logo),
    [
      "/images/partners/beda-bro.webp",
      "/images/partners/manipal-hospitals.webp",
      "/images/partners/indian-police-tv.webp",
    ]
  );
  for (const partner of collaborationPartners) {
    assert.ok(partner.width > 0 && partner.height > 0);
    assert.ok(partner.alt.length > 0);
  }
});
