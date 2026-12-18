// The retention ledger, as the client sees it.
//
// The type script deployed at code hash 0x98391079… decides whether a draw is
// allowed; this module only has to produce the record the script will accept and
// refuse to propose one it already knows is illegal. Every rule here mirrors
// contracts/retention-ledger/src/main.rs, so a disagreement shows up in a test
// rather than in a rejected transaction.
//
// Layout: 32-byte sheet digest, four u64s (cap, balance, released, count), eight
// reserved zero bytes, then the drawn payment hashes, 32 bytes each.

export const LEDGER_HEADER_LEN = 72;
export const LEDGER_CODE_HASH = "0x983910790aea65b0867f4298e6adf2a2db025467fa8fa5b09757bdfecd8c21db";
export const LEDGER_OUTPOINT = {
  txHash: "0x4a2da760db0b2ffbfaccc62d86b7f43584b8e01c2fc7ea0d0f3a5bb0a3fbdb78",
  index: 0,
};

const HASH = /^0x[0-9a-fA-F]{64}$/;

export function encodeLedger({ sheetDigest, cap, balance, released, drawn = [] }) {
  if (!HASH.test(String(sheetDigest))) throw new Error("sheet digest must be a 32-byte hex string");
  for (const hash of drawn) if (!HASH.test(String(hash))) throw new Error(`drawn hash is not 32 bytes: ${hash}`);
  const data = new Uint8Array(LEDGER_HEADER_LEN + drawn.length * 32);
  const view = new DataView(data.buffer);
  const digest = Buffer.from(sheetDigest.slice(2), "hex");
  data.set(digest, 0);
  view.setBigUint64(32, BigInt(cap), true);
  view.setBigUint64(40, BigInt(balance), true);
  view.setBigUint64(48, BigInt(released), true);
  view.setBigUint64(56, BigInt(drawn.length), true);
  drawn.forEach((hash, i) => data.set(Buffer.from(hash.slice(2), "hex"), LEDGER_HEADER_LEN + i * 32));
  return Buffer.from(data);
}

export function decodeLedger(bytes) {
  const data = Buffer.from(bytes);
  if (data.length < LEDGER_HEADER_LEN) throw new Error("ledger record is shorter than its header");
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const count = Number(view.getBigUint64(56, true));
  if (data.length !== LEDGER_HEADER_LEN + count * 32) throw new Error("ledger record length does not match its count");
  return {
    sheetDigest: "0x" + data.subarray(0, 32).toString("hex"),
    cap: view.getBigUint64(32, true),
    balance: view.getBigUint64(40, true),
    released: view.getBigUint64(48, true),
    drawn: Array.from({ length: count }, (_, i) => "0x" + data.subarray(LEDGER_HEADER_LEN + i * 32, LEDGER_HEADER_LEN + (i + 1) * 32).toString("hex")),
  };
}

/**
 * Propose the next record, or refuse. Mirrors rules 4 to 7 in the script so the
 * engine fails here, with a reason, instead of building a transaction the chain
 * will reject without saying why.
 */
export function applyDraw(record, { paymentHash, cents }) {
  const reasons = [];
  const draw = BigInt(Math.round(Number(cents)));
  if (!HASH.test(String(paymentHash))) reasons.push("the payment hash is not 32 bytes");
  if (draw <= 0n) reasons.push("a draw must be positive");
  if (record.drawn.some((h) => h.toLowerCase() === String(paymentHash).toLowerCase())) {
    reasons.push("this invoice has already been drawn against");
  }
  if (draw > record.balance) reasons.push(`the draw of ${draw} exceeds the balance of ${record.balance}`);
  if (reasons.length) return { ok: false, reasons };

  const next = {
    sheetDigest: record.sheetDigest,
    cap: record.cap,
    balance: record.balance - draw,
    released: record.released + draw,
    drawn: [...record.drawn, String(paymentHash)],
  };
  if (next.balance > next.cap) return { ok: false, reasons: ["the balance would sit above the cap"] };
  return { ok: true, reasons: [], next, record: encodeLedger(next) };
}

/** A fresh ledger for a ratified sheet: everything retained, nothing released. */
export function openLedger({ sheetDigest, cap }) {
  return encodeLedger({ sheetDigest, cap, balance: cap, released: 0, drawn: [] });
}
