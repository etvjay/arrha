import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_CKB_PER_USD,
  GATE_REASONS,
  formatCkb,
  fxRate,
  settlementGate,
  shannonsForCents,
} from "../lib/supplier.mjs";

const SUPPLIER = { rpc: "http://127.0.0.1:21716" };
const PAYMENT_HASH = "0x" + "ab".repeat(32);

function passing() {
  return {
    sheet: { verification: { ok: true }, ratified_by: ["buyer", "supplier"], digest: "0xd1" },
    check: {
      verified: { ok: true },
      sheet_digest: "0xd1",
      payment_hash: PAYMENT_HASH,
      claim: { verdict_code: 0, verdict: "past_due" },
    },
    payment: { paymentHash: PAYMENT_HASH, status: "Inflight", payee: { rpc: SUPPLIER.rpc } },
    supplier: SUPPLIER,
  };
}

test("the gate passes only when sheet, check and held payment agree", () => {
  const gate = settlementGate(passing());
  assert.equal(gate.ok, true, JSON.stringify(gate.reasons));
  assert.deepEqual(gate.reasons, []);
});

test("a sheet that is not verified blocks settlement", () => {
  const input = passing();
  input.sheet.verification.ok = false;
  const gate = settlementGate(input);
  assert.equal(gate.ok, false);
  assert.equal(gate.reasons[0].code, "sheet_not_verified");
  assert.ok(gate.reasons[0].message.length > 10);
});

test("a sheet signed by only one party blocks settlement", () => {
  const input = passing();
  input.sheet.ratified_by = ["buyer"];
  assert.equal(settlementGate(input).reasons[0].code, "sheet_not_ratified");
});

test("a check against another sheet blocks settlement", () => {
  const input = passing();
  input.check.sheet_digest = "0xother";
  assert.equal(settlementGate(input).reasons[0].code, "check_for_other_sheet");
});

test("review_needed and undated verdicts block settlement", () => {
  const review = passing();
  review.check.claim = { verdict_code: 4, verdict: "review_needed" };
  const codes = settlementGate(review).reasons.map((r) => r.code);
  assert.ok(codes.includes("review_needed"));
  assert.ok(codes.includes("check_not_due"));

  const termsFound = passing();
  termsFound.check.claim = { verdict_code: 3, verdict: "terms_found" };
  assert.ok(settlementGate(termsFound).reasons.some((r) => r.code === "check_not_due"));
});

test("a payment hash mismatch blocks settlement", () => {
  const input = passing();
  input.payment.paymentHash = "0x" + "cd".repeat(32);
  assert.ok(settlementGate(input).reasons.some((r) => r.code === "payment_hash_mismatch"));
});

test("a payment that is not in flight blocks settlement", () => {
  const input = passing();
  input.payment.status = "Success";
  assert.ok(settlementGate(input).reasons.some((r) => r.code === "payment_not_held"));
});

test("a hold with a different payee node blocks settlement", () => {
  const input = passing();
  input.payment.payee.rpc = "http://127.0.0.1:21715";
  assert.ok(settlementGate(input).reasons.some((r) => r.code === "payee_not_supplier"));
});

test("the amount conversion is exact for the demo rate and states it is a constant", () => {
  const rate = fxRate({});
  assert.equal(rate.ckb_per_usd, DEFAULT_CKB_PER_USD);
  assert.match(rate.source, /not a market rate/);
  // 12,500.00 USD at 0.002 CKB per USD is 25 CKB.
  assert.equal(shannonsForCents(1_250_000, rate), 2_500_000_000n);
  assert.equal(formatCkb(2_500_000_000n), "25 CKB");
  // 1 cent is 0.00002 CKB: 2,000 shannons, rounded, never negative.
  assert.equal(shannonsForCents(1, rate), 2_000n);
  assert.throws(() => shannonsForCents(100, { ckb_per_usd: 0 }), /invalid CKB\/USD rate/);
  assert.equal(Object.keys(GATE_REASONS).length, 9);
});
