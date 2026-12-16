import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  keyIdentity,
  loadOrCreateKey,
  ratificationBytes,
  readKey,
  signSheet,
  verifyRatification,
  verifySignature,
} from "../lib/ratify.mjs";
import { sheetDigest, textHash } from "../lib/terms.mjs";

const BUYER_KEY = "11".repeat(32);
const SUPPLIER_KEY = "22".repeat(32);
const OTHER_KEY = "33".repeat(32);

function sheet() {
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

const ratify = (terms, keys = [BUYER_KEY, SUPPLIER_KEY]) => {
  const digest = sheetDigest(terms);
  return [signSheet(digest, keys[0], "buyer"), signSheet(digest, keys[1], "supplier")];
};

test("both parties signing the same sheet verifies", () => {
  const terms = sheet();
  const ratifications = ratify(terms);
  const result = verifyRatification(terms, ratifications);
  assert.equal(result.ok, true, result.reasons.join("; "));
  assert.deepEqual(result.ratified_by.sort(), ["buyer", "supplier"]);
  assert.equal(result.digest, sheetDigest(terms));
});

test("a missing ratifier is rejected by role", () => {
  const terms = sheet();
  const result = verifyRatification(terms, ratify(terms).slice(0, 1));
  assert.equal(result.ok, false);
  assert.ok(result.reasons.includes("the supplier has not ratified this sheet"), result.reasons.join("; "));
});

test("a signature from the wrong key is rejected when the key is pinned", () => {
  const terms = sheet();
  const ratifications = ratify(terms, [BUYER_KEY, OTHER_KEY]);
  const expected = {
    buyer: keyIdentity("buyer", BUYER_KEY).lock_args,
    supplier: keyIdentity("supplier", SUPPLIER_KEY).lock_args,
  };
  const result = verifyRatification(terms, ratifications, expected);
  assert.equal(result.ok, false);
  assert.ok(result.reasons.some((r) => r.includes("supplier signature is not from the expected key")), result.reasons.join("; "));
});

test("one key signing as both parties is rejected", () => {
  const terms = sheet();
  const result = verifyRatification(terms, ratify(terms, [BUYER_KEY, BUYER_KEY]));
  assert.equal(result.ok, false);
  assert.ok(result.reasons.includes("the same key signed as both parties"));
});

test("a signature over a different sheet is rejected", () => {
  const terms = sheet();
  const other = sheet();
  other.amount = { cents: 9_900_000, rule: "exactly" };
  const result = verifyRatification(terms, ratify(other));
  assert.equal(result.ok, false);
  assert.ok(result.reasons.filter((r) => r.includes("different sheet digest")).length === 2, result.reasons.join("; "));
});

test("changing a term after signing invalidates ratification", () => {
  const terms = sheet();
  const ratifications = ratify(terms);
  const edited = { ...terms, due: { rule: "net_days", days: 90 } };
  const result = verifyRatification(edited, ratifications);
  assert.equal(result.ok, false);
});

test("a forged signature does not recover to its key", () => {
  const terms = sheet();
  const ratifications = ratify(terms);
  const forged = { ...ratifications[0], value: `0x${"ab".repeat(65)}` };
  assert.equal(verifySignature(forged).ok, false);
  const result = verifyRatification(terms, [forged, ratifications[1]]);
  assert.equal(result.ok, false);
});

test("an unknown algorithm or short signature is rejected", () => {
  const terms = sheet();
  const ratifications = ratify(terms);
  const wrongAlg = { ...ratifications[0], alg: "ed25519" };
  const short = { ...ratifications[0], value: "0x1234" };
  assert.match(verifySignature(wrongAlg).reasons.join("; "), /unsupported signature algorithm/);
  assert.match(verifySignature(short).reasons.join("; "), /65 bytes/);
});

test("ratification bytes are canonical across role order", () => {
  const terms = sheet();
  const ratifications = ratify(terms).reverse();
  assert.deepEqual(ratificationBytes(ratifications), ratificationBytes([...ratifications].reverse()));
});

test("demo keys are created once, kept private, and reused", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "settlement-keys-"));
  const previous = process.env.SETTLEMENT_KEY_DIR;
  process.env.SETTLEMENT_KEY_DIR = dir;
  try {
    const buyer = loadOrCreateKey("buyer");
    const supplier = loadOrCreateKey("supplier");
    assert.match(buyer, /^[0-9a-f]{64}$/);
    assert.notEqual(buyer, supplier);
    assert.equal(loadOrCreateKey("buyer"), buyer, "second call must reuse the key");
    assert.equal(readKey("supplier"), supplier);
    const mode = fs.statSync(path.join(dir, "buyer.key")).mode & 0o777;
    assert.equal(mode, 0o600);
    assert.throws(() => loadOrCreateKey("bank"), /unknown ratifier role/);
  } finally {
    if (previous === undefined) delete process.env.SETTLEMENT_KEY_DIR;
    else process.env.SETTLEMENT_KEY_DIR = previous;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
