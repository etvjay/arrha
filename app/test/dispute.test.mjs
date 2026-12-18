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
