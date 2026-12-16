import test from "node:test";
import assert from "node:assert/strict";
import {
  SHEET_SCHEMA,
  buildSheetCapsule,
  claimTermsDays,
  sheetClaim,
  unboundPaymentHash,
  verifySheetRecord,
} from "../lib/sheet.mjs";
import { capsule3Frame, signCapsule3 } from "../lib/capsule3.mjs";
import { blake160, publicKeyFromPrivate } from "../lib/capsule.mjs";
import { providerKey } from "../lib/chain.mjs";
import { signSheet } from "../lib/ratify.mjs";
import { renderSheet, sheetDigest, textHash, validateTerms } from "../lib/terms.mjs";

const BUYER_KEY = "44".repeat(32);
const SUPPLIER_KEY = "55".repeat(32);

function terms(overrides = {}) {
  return {
    schema: "settlement-terms/1",
    reference: "PO-4417",
    currency: "USD",
    parties: { buyer: { name: "Northwind Factors" }, supplier: { name: "Harbour Logistics" } },
    amount: { cents: 1_250_000, rule: "exactly" },
    due: { rule: "net_days", days: 30 },
    delivery: { condition: "40 pallets delivered to the depot, signed for on arrival." },
    late_fee: { rule: "none" },
    as_of_date: "2026-12-16",
    source: { text_hash: textHash("net 30, 12500 usd"), compiler: "deterministic" },
    ...overrides,
  };
}

function ratify(sheet) {
  const digest = sheetDigest(sheet);
  return [signSheet(digest, BUYER_KEY, "buyer"), signSheet(digest, SUPPLIER_KEY, "supplier")];
}

const PROVIDER_LOCK_ARGS = blake160(publicKeyFromPrivate(providerKey()));

function build(overrides = {}, paymentHash = null) {
  const sheet = terms(overrides);
  assert.equal(validateTerms(sheet).ok, true);
  const digest = sheetDigest(sheet);
  const providerPubkey = publicKeyFromPrivate(providerKey());
  const built = buildSheetCapsule({
    terms: sheet,
    digest,
    ratifications: ratify(sheet),
    paymentHash,
    blockNumber: 1234,
    pubkey: providerPubkey,
    lockArgs: PROVIDER_LOCK_ARGS,
  });
  return { sheet, digest, built };
}

test("a net-30 sheet anchors as a terms_found claim with no due date", () => {
  const { built, digest } = build();
  const parsed = built.capsule;
  assert.equal(parsed.schema, SHEET_SCHEMA);
  assert.equal(parsed.claim.verdict, "terms_found");
  assert.equal(parsed.claim.verdict_code, 3);
  assert.equal(parsed.claim.due_days, 0);
  assert.equal(parsed.claim.terms_days, 30);
  assert.equal(parsed.claim.amount_cents, 1_250_000);
  assert.equal(parsed.sheet_digest, digest);
  assert.equal(parsed.output.hash, digest);
  assert.equal(parsed.sources[0].content_hash, parsed.sheet.source.text_hash);
  assert.equal(parsed.payment.rail, "unbound");
  assert.equal(parsed.payment.payment_hash, unboundPaymentHash(digest));

  // The frame is the v3 layout the deployed script reads.
  assert.equal(built.frame[4], 3);
  assert.equal(built.frame.subarray(0, 4).toString("utf8"), "ICAP");
  assert.equal(built.frame.readUInt32LE(5), built.frame.length - 136 - 65);
});

test("an anchored sheet verifies: chain rules plus two party signatures", () => {
  const sheet = terms();
  const digest = sheetDigest(sheet);
  const { built } = build();
  const result = verifySheetRecord(built.frame, { providerArgs: PROVIDER_LOCK_ARGS });
  assert.equal(result.ok, true, result.reasons.join("; "));
  assert.equal(result.digest, digest);
  assert.deepEqual(result.ratifications.map((r) => r.role).sort(), ["buyer", "supplier"]);
  assert.deepEqual(result.terms, sheet);
  assert.equal(result.paymentRail, "unbound");
  assert.equal(sheetClaim(sheet).invoice_days, sheetClaim(sheet).as_of_days);
});

test("an explicit-date sheet carries zero terms days and still verifies", () => {
  const { built } = build({ due: { rule: "explicit_date", date: "2027-01-31" } });
  assert.equal(claimTermsDays({ due: { rule: "explicit_date", date: "2027-01-31" } }), 0);
  const result = verifySheetRecord(built.frame);
  assert.equal(result.ok, true, result.reasons.join("; "));
  assert.match(renderSheet(result.terms, result.digest), /Due on 2027-01-31\./);
});

test("editing a term after ratification breaks the provider signature", () => {
  const { built } = build();
  const edited = JSON.parse(JSON.stringify(built.capsule));
  edited.sheet.amount.cents = 9_900_000;
  edited.sheet_digest = sheetDigest(edited.sheet);
  edited.output.hash = edited.sheet_digest;
  edited.claim.amount_cents = 9_900_000;
  // Re-framing recomputes the header, but the signature still covers the
  // original bytes, so recovery lands on a different key.
  const reframed = Buffer.from(capsule3Frame({ ...edited, signature: built.capsule.signature }));
  const result = verifySheetRecord(reframed);
  assert.equal(result.ok, false);
  assert.ok(result.reasons.some((r) => /provider key|recover/.test(r)), result.reasons.join("; "));
});

test("a sheet missing a ratifier is refused", () => {
  const sheet = terms();
  const digest = sheetDigest(sheet);
  const built = buildSheetCapsule({
    terms: sheet,
    digest,
    ratifications: ratify(sheet).slice(0, 1),
    paymentHash: null,
    blockNumber: 1234,
    pubkey: publicKeyFromPrivate(providerKey()),
    lockArgs: PROVIDER_LOCK_ARGS,
  });
  const result = verifySheetRecord(built.frame);
  assert.equal(result.ok, false);
  assert.ok(result.reasons.includes("the supplier has not ratified this sheet"), result.reasons.join("; "));
});

test("a sheet that commits a due date is refused, matching the script rule", () => {
  const sheet = terms();
  const digest = sheetDigest(sheet);
  const providerPrivate = providerKey();
  const capsule = signCapsule3({
    schema: SHEET_SCHEMA,
    created_at: new Date().toISOString(),
    provider: { pubkey: publicKeyFromPrivate(providerPrivate), lock_args: PROVIDER_LOCK_ARGS },
    ratifiers: ratify(sheet),
    sheet,
    sheet_digest: digest,
    claim: { ...sheetClaim(sheet), due_days: 20829, due_date: "2027-01-15" },
    output: { hash: digest, text: renderSheet(sheet, digest) },
    sources: [{ kind: "negotiation", content_hash: sheet.source.text_hash }],
    payment: { rail: "unbound", payment_hash: unboundPaymentHash(digest), amount_shannons: null },
    anchor: { block_number: 9 },
  }, providerPrivate);
  const result = verifySheetRecord(Buffer.from(capsule3Frame(capsule)));
  assert.equal(result.ok, false);
  assert.ok(result.reasons.some((r) => r.includes("without a due date commits one")), result.reasons.join("; "));
});

test("a sheet claiming a Fiber hold it does not have is refused", () => {
  const sheet = terms();
  const digest = sheetDigest(sheet);
  const providerPrivate = providerKey();
  const capsule = signCapsule3({
    schema: SHEET_SCHEMA,
    created_at: new Date().toISOString(),
    provider: { pubkey: publicKeyFromPrivate(providerPrivate), lock_args: PROVIDER_LOCK_ARGS },
    ratifiers: ratify(sheet),
    sheet,
    sheet_digest: digest,
    claim: sheetClaim(sheet),
    output: { hash: digest, text: renderSheet(sheet, digest) },
    sources: [{ kind: "negotiation", content_hash: sheet.source.text_hash }],
    payment: { rail: "fiber", payment_hash: unboundPaymentHash(digest), amount_shannons: null },
    anchor: { block_number: 9 },
  }, providerPrivate);
  const result = verifySheetRecord(Buffer.from(capsule3Frame(capsule)));
  assert.equal(result.ok, false);
  assert.ok(result.reasons.some((r) => r.includes("unbound placeholder hash")), result.reasons.join("; "));
});

test("a bound sheet commits the held payment hash and verifies against it", () => {
  const paymentHash = "0x" + "ab".repeat(32);
  const { built } = build({}, paymentHash);
  const ok = verifySheetRecord(built.frame, { paymentHash });
  assert.equal(ok.ok, true, ok.reasons.join("; "));
  assert.equal(ok.paymentRail, "fiber");
  const wrong = verifySheetRecord(built.frame, { paymentHash: "0x" + "cd".repeat(32) });
  assert.equal(wrong.ok, false);
  assert.ok(wrong.reasons.includes("the anchored payment hash is not the held payment"));
});

test("the provider signature covers the ratifications too", () => {
  const { built } = build();
  const swapped = JSON.parse(JSON.stringify(built.capsule));
  swapped.ratifiers[1] = signSheet(sheetDigest(terms()), "99".repeat(32), "supplier");
  const result = verifySheetRecord(Buffer.from(capsule3Frame({ ...swapped, signature: built.capsule.signature })));
  assert.equal(result.ok, false);
  assert.ok(result.reasons.some((r) => /provider key|recover|ratif/.test(r)), result.reasons.join("; "));
});
