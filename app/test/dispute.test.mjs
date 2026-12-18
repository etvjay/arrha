import test from "node:test";
import assert from "node:assert/strict";
import {
  DISPUTE_STATUTE,
  disputeLines,
  evaluateDispute,
  withholdingCap,
} from "../lib/dispute.mjs";

// $14,800 check, $2,400 in dispute, notice on 2026-12-16.
const base = { checkCents: 1_480_000, disputedCents: 240_000, noticeDate: "2026-12-16" };

test("the cap is 150% of the disputed amount, rounded down", () => {
  assert.equal(withholdingCap(240_000), 360_000);
  assert.equal(withholdingCap(3_333), 4_999);
  assert.equal(DISPUTE_STATUTE.cap.rate, 1.5);
});

test("a notice at the cap is accepted and the payable part is the rest", () => {
  const result = evaluateDispute({ ...base, withheldCents: 360_000, asOfDate: "2026-12-16" });
  assert.equal(result.ok, true, JSON.stringify(result.reasons));
  assert.equal(result.capCents, 360_000);
  assert.equal(result.withheldCents, 360_000);
  assert.equal(result.payableCents, 1_120_000);
  assert.equal(result.releaseBy, "2026-12-26");
  assert.equal(result.expired, false);
});

test("default withholding is the disputed amount itself", () => {
  const result = evaluateDispute({ ...base, asOfDate: "2026-12-16" });
  assert.equal(result.ok, true);
  assert.equal(result.withheldCents, 240_000);
  assert.equal(result.payableCents, 1_240_000);
});

test("one cent over the cap is refused, not clamped", () => {
  const result = evaluateDispute({ ...base, withheldCents: 360_001, asOfDate: "2026-12-16" });
  assert.equal(result.ok, false);
  assert.equal(result.reasons[0].code, "withheld_exceeds_cap");
  assert.match(result.reasons[0].detail, /cap of 360000/);
  assert.equal(result.payableCents, null);
});

test("a dispute larger than the check is refused", () => {
  const result = evaluateDispute({ ...base, disputedCents: 1_480_001, asOfDate: "2026-12-16" });
  assert.equal(result.ok, false);
  assert.equal(result.reasons[0].code, "dispute_exceeds_check");
});

test("nothing in dispute is not a dispute", () => {
  const result = evaluateDispute({ ...base, disputedCents: 0, withheldCents: 0, asOfDate: "2026-12-16" });
  assert.equal(result.ok, false);
  assert.equal(result.reasons[0].code, "dispute_amount_invalid");
});

test("withholding more than the whole check is refused", () => {
  const result = evaluateDispute({
    checkCents: 100_000,
    disputedCents: 100_000,
    withheldCents: 100_001,
    noticeDate: "2026-12-16",
    asOfDate: "2026-12-16",
  });
  assert.equal(result.ok, false);
  // The cap (150,000) is above the check here, so the check is what refuses it.
  assert.deepEqual(result.reasons.map((r) => r.code), ["withheld_exceeds_check"]);
});

test("the ten-day window is counted from the notice, and expiry makes the money due", () => {
  const onDeadline = evaluateDispute({ ...base, asOfDate: "2026-12-26" });
  assert.equal(onDeadline.expired, false);
  assert.equal(onDeadline.daysToRelease, 0);
  const late = evaluateDispute({ ...base, asOfDate: "2026-12-27" });
  assert.equal(late.ok, false);
  assert.equal(late.reasons.at(-1).code, "notice_expired");
  assert.equal(late.expired, true);
});

test("a malformed notice date is refused rather than guessed", () => {
  const result = evaluateDispute({ ...base, noticeDate: "16/12/2026", asOfDate: "2026-12-16" });
  assert.equal(result.ok, false);
  assert.ok(result.reasons.some((r) => r.code === "notice_date_invalid"));
  assert.equal(result.releaseBy, null);
});

test("the lines state the cap, the payment and the deadline", () => {
  const lines = disputeLines(evaluateDispute({ ...base, withheldCents: 360_000, asOfDate: "2026-12-16" }));
  assert.deepEqual(lines.slice(0, 3), [
    "Disputed: $2400.00 of $14800.00.",
    "Withheld: $3600.00, which is inside the Cal. Civ. Code § 8814(c) cap of $3600.00.",
    "Paid now: $11200.00.",
  ]);
  assert.match(lines[3], /due by 2026-12-26 \(10 days from the notice\)/);
});

// --- the notice as a record -------------------------------------------------
import { blake160, publicKeyFromPrivate } from "../lib/capsule.mjs";
import {
  DISPUTE_SCHEMA,
  buildDisputeCapsule,
  disputeClaim,
  verifyDisputeRecord,
} from "../lib/dispute.mjs";
import { parseCapsule3Frame } from "../lib/capsule3.mjs";

const KEY = "0x" + "11".repeat(32);
const providerPubkey = publicKeyFromPrivate(KEY);
const sheet = { digest: "0x" + "aa".repeat(32), outpoint: { txHash: "0x" + "bb".repeat(32), index: 0 } };
const check = { outpoint: { txHash: "0x" + "cc".repeat(32), index: 0 }, frame_hash: "0x" + "dd".repeat(32), verdict: "within_terms" };
const refund = { payment_hash: "0x" + "ee".repeat(32), amount_shannons: "3600000000000" };
const notice = { notice_date: "2026-12-16", as_of_date: "2026-12-18", reason: "backcharge for rework on the loading bay", statutory_basis: "Cal. Civ. Code § 8814(c)" };

function build(overrides = {}) {
  const evaluation = evaluateDispute({ ...base, withheldCents: 360_000, asOfDate: "2026-12-18" });
  return { evaluation, built: buildDisputeCapsule({
    sheet, check, notice, evaluation, refund,
    ratifications: [{ role: "buyer", lock_args: "0x" + "0b".repeat(20) }, { role: "supplier", lock_args: "0x" + "5a".repeat(20) }],
    blockNumber: 23_428_127,
    providerLockArgs: blake160(providerPubkey),
    providerPubkey,
    providerKeyHex: KEY,
    ...overrides,
  }) };
}

test("the notice claims the withheld amount, due ten days on", () => {
  const claim = disputeClaim({ noticeDate: "2026-12-16", withheldCents: 360_000, asOfDate: "2026-12-18" });
  assert.equal(claim.verdict, "within_terms");
  assert.equal(claim.terms_days, 10);
  assert.equal(claim.due_date, "2026-12-26");
  assert.equal(claim.amount_cents, 360_000);
  const late = disputeClaim({ noticeDate: "2026-12-16", withheldCents: 360_000, asOfDate: "2026-12-27" });
  assert.equal(late.verdict, "past_due");
});

test("a built notice verifies, and commits the sheet, the check and the refund", () => {
  const { built } = build();
  const parsed = parseCapsule3Frame(built.frame);
  assert.equal(JSON.parse(parsed.body).schema, DISPUTE_SCHEMA);
  const verified = verifyDisputeRecord(built.frame, { sheetDigest: sheet.digest, paymentHash: refund.payment_hash });
  assert.equal(verified.ok, true, JSON.stringify(verified.reasons));
  assert.equal(verified.notice.withheld_cents, 360_000);
  assert.equal(verified.notice.cap_cents, 360_000);
  assert.equal(verified.payment_hash, refund.payment_hash);
  assert.deepEqual(verified.ratified_by.map((r) => r.role), ["buyer", "supplier"]);
});

test("a notice that answers another sheet is refused", () => {
  const { built } = build();
  const verified = verifyDisputeRecord(built.frame, { sheetDigest: "0x" + "99".repeat(32) });
  assert.equal(verified.ok, false);
  assert.ok(verified.reasons.includes("the notice answers a different sheet"));
});

test("a record that withholds more than its own cap is refused", () => {
  const { built, evaluation } = build();
  // Same body, but the notice withholds past the cap it also commits.
  const over = buildDisputeCapsule({
    sheet, check, notice, refund,
    evaluation: { ...evaluation, withheldCents: 400_000, capCents: 360_000 },
    ratifications: [],
    blockNumber: 23_428_127,
    providerLockArgs: blake160(providerPubkey),
    providerPubkey,
    providerKeyHex: KEY,
  });
  const verified = verifyDisputeRecord(over.frame, {});
  assert.equal(verified.ok, false);
  assert.ok(verified.reasons.includes("the record withholds more than its own cap"));
  assert.equal(verifyDisputeRecord(built.frame, {}).ok, true);
});
