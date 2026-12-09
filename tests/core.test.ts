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
import { mapPhonePeOrderState } from "../src/lib/phonepe/client";
import { DATA_RETENTION_UNTIL_ISO } from "../src/lib/constants";
import {
  createRegistrationRecord,
  getRemainingCapacitySummary,
  purgeExpiredParticipants,
} from "../src/lib/data/repository";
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
