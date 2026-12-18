import test from "node:test";
import assert from "node:assert/strict";
import { applyDraw, decodeLedger, encodeLedger, openLedger } from "../lib/ledger.mjs";

const DIGEST = "0x" + "11".repeat(32);
const A = "0x" + "aa".repeat(32);
const B = "0x" + "bb".repeat(32);

test("a fresh ledger holds the whole cap and nothing drawn", () => {
  const record = decodeLedger(openLedger({ sheetDigest: DIGEST, cap: 1_000_000n }));
  assert.equal(record.balance, 1_000_000n);
  assert.equal(record.released, 0n);
  assert.deepEqual(record.drawn, []);
  assert.equal(record.sheetDigest, DIGEST);
});

test("a draw moves the balance and appends the hash", () => {
  const first = applyDraw(decodeLedger(openLedger({ sheetDigest: DIGEST, cap: 1_000_000n })), { paymentHash: A, cents: 250_000 });
  assert.equal(first.ok, true, first.reasons.join("; "));
  const after = decodeLedger(first.record);
  assert.equal(after.balance, 750_000n);
  assert.equal(after.released, 250_000n);
  assert.deepEqual(after.drawn, [A]);
});

test("the same invoice cannot be drawn twice", () => {
  const once = applyDraw(decodeLedger(openLedger({ sheetDigest: DIGEST, cap: 1_000_000n })), { paymentHash: A, cents: 250_000 });
  const twice = applyDraw(decodeLedger(once.record), { paymentHash: A, cents: 250_000 });
  assert.equal(twice.ok, false);
  assert.equal(twice.reasons[0], "this invoice has already been drawn against");
});

test("a draw larger than the balance is refused before it is sent", () => {
  const record = decodeLedger(openLedger({ sheetDigest: DIGEST, cap: 100_000n }));
  const over = applyDraw(record, { paymentHash: A, cents: 100_001 });
  assert.equal(over.ok, false);
  assert.match(over.reasons[0], /exceeds the balance/);
});

test("a zero draw is refused", () => {
  const zero = applyDraw(decodeLedger(openLedger({ sheetDigest: DIGEST, cap: 100_000n })), { paymentHash: B, cents: 0 });
  assert.equal(zero.ok, false);
  assert.ok(zero.reasons.includes("a draw must be positive"));
});

test("encoding round trips, and a wrong length is caught", () => {
  const bytes = encodeLedger({ sheetDigest: DIGEST, cap: 5n, balance: 3n, released: 2n, drawn: [A, B] });
  const back = decodeLedger(bytes);
  assert.equal(back.balance, 3n);
  assert.equal(back.released, 2n);
  assert.deepEqual(back.drawn, [A, B]);
  assert.throws(() => decodeLedger(bytes.subarray(0, bytes.length - 1)), /length does not match/);
});
