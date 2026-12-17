import test from "node:test";
import assert from "node:assert/strict";
import { RECEIPT_SCHEMA, buildReceipt, summariseReceipt, verifyReceipt } from "../lib/receipt.mjs";
import { buildSheetCapsule, verifySheetRecord } from "../lib/sheet.mjs";
import { buildCheckCapsule, checkAgainstSheet, verifyCheckRecord } from "../lib/check.mjs";
import { publicKeyFromPrivate, blake160 } from "../lib/capsule.mjs";
import { providerKey } from "../lib/chain.mjs";
import { signSheet } from "../lib/ratify.mjs";
import { sheetDigest, textHash } from "../lib/terms.mjs";

const BUYER_KEY = "66".repeat(32);
const SUPPLIER_KEY = "77".repeat(32);
const PAYMENT_HASH = "0x" + "ee".repeat(32);
const LOCK_ARGS = blake160(publicKeyFromPrivate(providerKey()));

function terms() {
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
  };
}

function ratify(sheet) {
  const digest = sheetDigest(sheet);
  return [signSheet(digest, BUYER_KEY, "buyer"), signSheet(digest, SUPPLIER_KEY, "supplier")];
}

const invoiceText = "INVOICE 8841 dated 2026-12-16 total due USD 12,500.00 net 30";
const invoice = {
  status: "read",
  invoice_date: "2026-12-16",
  amount_cents: 1_250_000,
  stated_terms_days: 30,
  engine: { id: "test", revision: "1", simulated: true },
};

/** Build both records in memory and serve them as if fetched from the chain. */
function fixture() {
  const sheet = terms();
  const digest = sheetDigest(sheet);
  const ratifications = ratify(sheet);
  const sheetBuilt = buildSheetCapsule({
    terms: sheet,
    digest,
    ratifications,
    paymentHash: PAYMENT_HASH,
    blockNumber: 100,
    pubkey: publicKeyFromPrivate(providerKey()),
    lockArgs: LOCK_ARGS,
  });
  const result = checkAgainstSheet(sheet, invoice, { asOf: "2027-01-20" });
  assert.equal(result.ok, true, JSON.stringify(result.reasons));
  const checkBuilt = buildCheckCapsule({
    terms: sheet,
    ratifications,
    sheetOutpoint: { txHash: "0x" + "aa".repeat(32), index: 0 },
    invoiceText,
    invoice,
    result,
    paymentHash: PAYMENT_HASH,
    blockNumber: 101,
    providerLockArgs: LOCK_ARGS,
  });

  const sheetRecord = verifySheetRecord(sheetBuilt.frame, { providerArgs: LOCK_ARGS, paymentHash: PAYMENT_HASH });
  const checkRecord = verifyCheckRecord(checkBuilt.frame, { providerArgs: LOCK_ARGS, sheetDigest: digest, paymentHash: PAYMENT_HASH });
  assert.equal(sheetRecord.ok, true, sheetRecord.reasons.join("; "));
  assert.equal(checkRecord.ok, true, checkRecord.reasons.join("; "));

  const frames = new Map([
    ["sheet", sheetBuilt.frame],
    ["check", checkBuilt.frame],
  ]);
  const fetchFrame = async (outpoint) => {
    const key = outpoint.index === 0 && outpoint.txHash === "0xsheet" ? "sheet" : outpoint.txHash === "0xcheck" ? "check" : null;
    if (!key) throw new Error("not found");
    return { frame: frames.get(key) };
  };

  const receipt = buildReceipt({
    session: "st-test",
    sheetRecord,
    checkRecord,
    payment: {
      paymentHash: PAYMENT_HASH,
      amountShannons: "2500000000",
      currency: "Fibd",
      fx: { pair: "CKB/USD", ckb_per_usd: 0.002 },
      payee: { role: "supplier", rpc: "http://127.0.0.1:21716" },
      invoiceAddress: "fibd...",
    },
    settlement: { settled: true, invoice: "Paid", payment: "Success", at: "2027-01-20T00:00:00Z" },
    sheetOutpoint: { txHash: "0xsheet", index: 0 },
    checkOutpoint: { txHash: "0xcheck", index: 0 },
  });

  return { receipt, fetchFrame, frames, sheetBuilt, checkBuilt };
}

test("a receipt built from both anchored records verifies", async () => {
  const { receipt, fetchFrame } = fixture();
  assert.equal(receipt.schema, RECEIPT_SCHEMA);
  assert.deepEqual(receipt.sheet.ratified_by.map((r) => r.role).sort(), ["buyer", "supplier"]);
  const result = await verifyReceipt(receipt, { fetchFrame, providerArgs: LOCK_ARGS, expectedPaymentHash: PAYMENT_HASH });
  assert.equal(result.ok, true, result.reasons.join("; "));
  assert.equal(result.verdict, "past_due");
  assert.equal(result.due_date, "2027-01-15");
  assert.match(summariseReceipt(receipt), /Paid 2,500,000,000 shannons \(25 CKB\)/);
});

test("editing a term in the receipt stops it verifying", async () => {
  const { receipt, fetchFrame } = fixture();
  receipt.sheet.terms.amount.cents = 9_900_000;
  const result = await verifyReceipt(receipt, { fetchFrame, providerArgs: LOCK_ARGS });
  assert.equal(result.ok, false);
  assert.ok(result.reasons.some((r) => r.includes("differ from the anchored terms")), result.reasons.join("; "));
});

test("editing the digest stops it verifying", async () => {
  const { receipt, fetchFrame } = fixture();
  receipt.sheet.digest = "0x" + "11".repeat(32);
  const result = await verifyReceipt(receipt, { fetchFrame, providerArgs: LOCK_ARGS });
  assert.equal(result.ok, false);
  assert.ok(result.reasons.some((r) => r.includes("digest")));
});

test("claiming settlement without a paid invoice is caught", async () => {
  const { receipt, fetchFrame } = fixture();
  receipt.settlement.invoice_status = "Received";
  const result = await verifyReceipt(receipt, { fetchFrame, providerArgs: LOCK_ARGS });
  assert.equal(result.ok, false);
  assert.ok(result.reasons.some((r) => r.includes("without a paid invoice")));
});

test("a check made against another sheet is caught", async () => {
  const { receipt, fetchFrame } = fixture();
  receipt.sheet.digest = "0x" + "22".repeat(32);
  receipt.sheet.terms.amount.cents = 1;
  const result = await verifyReceipt(receipt, { fetchFrame, providerArgs: LOCK_ARGS });
  assert.equal(result.ok, false);
  assert.ok(result.reasons.some((r) => r.includes("another sheet") || r.includes("digest")));
});

test("a receipt pointing at a missing record fails cleanly", async () => {
  const { receipt } = fixture();
  const fetchFrame = async () => { throw new Error("CELL_NOT_FOUND"); };
  const result = await verifyReceipt(receipt, { fetchFrame, providerArgs: LOCK_ARGS });
  assert.equal(result.ok, false);
  assert.match(result.reasons[0], /could not be read/);
});

test("the not-judged clauses travel with the receipt", async () => {
  const { receipt } = fixture();
  assert.equal(receipt.not_judged_by_the_chain.length, 3);
  assert.ok(receipt.not_judged_by_the_chain.some((c) => c.includes("demo keys")));
});
