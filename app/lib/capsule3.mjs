// Capsule frame version 3: the commitments of v2 plus the claim the answer
// makes, as integers in the header. The deployed script recomputes the date
// arithmetic and the verdict, so a capsule whose own numbers disagree is
// rejected on-chain. The body repeats the claim; this module checks the two
// agree before anyone relies on the text.
import { ccc } from "@ckb-ccc/core";
import { secp256k1 } from "@noble/curves/secp256k1.js";
import { blake2b256, canonicalize } from "./capsule.mjs";

export const CAPSULE3_MAGIC = "ICAP";
export const CAPSULE3_VERSION = 3;
export const CAPSULE3_HEADER_LEN = 136;
export const CAPSULE3_OFFSETS = {
  paymentHash: [9, 41],
  sourceHash: [41, 73],
  outputHash: [73, 105],
  anchorBlock: [105, 113],
  invoiceDate: [113, 117],
  termsDays: [117, 119],
  dueDate: [119, 123],
  asOf: [123, 127],
  amountCents: [127, 135],
  verdict: [135, 136],
};

export const VERDICT_CODES = {
  past_due: 0,
  within_terms: 1,
  due_today: 2,
  terms_found: 3,
  review_needed: 4,
};
const VERDICT_NAMES = Object.fromEntries(Object.entries(VERDICT_CODES).map(([k, v]) => [v, k]));
const NO_DATE_CLAIM = new Set([3, 4]);

const DAY_MS = 86_400_000;

export function daysFromIso(iso) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso ?? ""));
  if (!match) return 0;
  const [, y, m, d] = match;
  return Math.floor(Date.UTC(Number(y), Number(m) - 1, Number(d)) / DAY_MS);
}

export function isoFromDays(days) {
  return new Date(days * DAY_MS).toISOString().slice(0, 10);
}

export function claimFromAnswer(answer, asOfIso) {
  const asOf = asOfIso ?? new Date().toISOString().slice(0, 10);
  return {
    verdict: answer.verdict,
    verdict_code: VERDICT_CODES[answer.verdict] ?? 4,
    invoice_date: answer.invoice_date ?? null,
    invoice_days: daysFromIso(answer.invoice_date),
    terms_days: Number.isInteger(answer.terms_days) ? answer.terms_days : 0,
    due_date: answer.due_date ?? null,
    due_days: daysFromIso(answer.due_date),
    as_of: asOf,
    as_of_days: daysFromIso(asOf),
    amount_cents: Math.round(Number(answer.amount_due ?? 0) * 100),
  };
}

/** The same rules the type script enforces, so the client agrees with the chain. */
export function checkClaim(claim) {
  const reasons = [];
  const terms = Number(claim.terms_days ?? 0);
  const verdict = Number(claim.verdict_code ?? 4);
  const invoice = Number(claim.invoice_days ?? 0);
  const due = Number(claim.due_days ?? 0);
  const asOf = Number(claim.as_of_days ?? 0);
  const amount = Number(claim.amount_cents ?? 0);

  const rangeOk = terms >= 0 && terms <= 365;
  if (!rangeOk) reasons.push("payment terms are outside 0..365 days");

  if (NO_DATE_CLAIM.has(verdict)) {
    const verdictOk = due === 0;
    if (!verdictOk) reasons.push("an answer without a due date commits one");
    return { rangeOk, arithmeticOk: true, verdictOk, reasons };
  }

  const known = verdict === 0 || verdict === 1 || verdict === 2;
  const arithmeticOk = known && invoice > 0 && invoice + terms === due;
  if (!arithmeticOk) reasons.push("due date does not equal invoice date plus terms");

  const verdictOk = known && (
    verdict === 0 ? asOf > due : verdict === 1 ? asOf <= due : asOf === due
  );
  if (!verdictOk) reasons.push("the verdict contradicts the dates it commits to");
  if (known && (amount === 0 || invoice === 0 || asOf === 0)) {
    reasons.push("a dated answer is missing its amount or dates");
  }
  return { rangeOk, arithmeticOk, verdictOk, reasons };
}

export function capsule3Body(capsule) {
  const { signature, ...body } = capsule;
  return body;
}

function fixedHash(value, field) {
  const buf = Buffer.from(String(value ?? "").replace(/^0x/, ""), "hex");
  if (buf.length !== 32) throw new Error(`${field} must be 32 bytes, got ${buf.length}`);
  return buf;
}

export function capsule3Header(capsule) {
  const body = Buffer.from(canonicalize(capsule3Body(capsule)), "utf8");
  const claim = capsule.claim ?? {};
  const header = Buffer.alloc(CAPSULE3_HEADER_LEN);
  header.write(CAPSULE3_MAGIC, 0, "utf8");
  header[4] = CAPSULE3_VERSION;
  header.writeUInt32LE(body.length, 5);
  fixedHash(capsule.payment?.payment_hash, "payment_hash").copy(header, 9);
  fixedHash(capsule.sources?.[0]?.content_hash, "source_hash").copy(header, 41);
  fixedHash(capsule.output?.hash, "output_hash").copy(header, 73);
  header.writeBigUInt64LE(BigInt(capsule.anchor?.block_number ?? 0), 105);
  header.writeUInt32LE(Number(claim.invoice_days ?? 0), 113);
  header.writeUInt16LE(Number(claim.terms_days ?? 0), 117);
  header.writeUInt32LE(Number(claim.due_days ?? 0), 119);
  header.writeUInt32LE(Number(claim.as_of_days ?? 0), 123);
  header.writeBigUInt64LE(BigInt(claim.amount_cents ?? 0), 127);
  header.writeUInt8(Number(claim.verdict_code ?? 4), 135);
  return { header, body };
}

export function capsule3Digest(capsule) {
  const { header, body } = capsule3Header(capsule);
  return blake2b256(Buffer.concat([header, body]));
}

export function signCapsule3(capsule, privateKeyHex) {
  const body = capsule3Body(capsule);
  const digest = capsule3Digest(body);
  const key = Buffer.from(String(privateKeyHex).replace(/^0x/, ""), "hex");
  const sig = secp256k1.sign(Buffer.from(digest.replace(/^0x/, ""), "hex"), key, {
    format: "recovered",
    prehash: false,
  });
  const value = ccc.hexFrom(Buffer.concat([sig.subarray(1), sig.subarray(0, 1)]));
  const publicKey = ccc.hexFrom(secp256k1.getPublicKey(key, true));
  return {
    ...body,
    signature: {
      alg: "secp256k1-blake2b256-v3",
      public_key: publicKey,
      digest,
      value,
    },
  };
}

export function capsule3Frame(capsule) {
  const { header, body } = capsule3Header(capsule);
  const sig = Buffer.from(capsule.signature.value.replace(/^0x/, ""), "hex");
  if (sig.length !== 65) throw new Error(`signature must be 65 bytes, got ${sig.length}`);
  return Buffer.concat([header, body, sig]);
}

export function parseCapsule3Frame(buf) {
  if (buf.length < CAPSULE3_HEADER_LEN + 65) throw new Error("frame too short");
  if (buf.subarray(0, 4).toString("utf8") !== CAPSULE3_MAGIC) throw new Error("bad magic");
  if (buf[4] !== CAPSULE3_VERSION) throw new Error(`unsupported frame version ${buf[4]}`);
  const bodyLen = buf.readUInt32LE(5);
  if (buf.length !== CAPSULE3_HEADER_LEN + bodyLen + 65) throw new Error("bad frame length");
  return {
    header: buf.subarray(0, CAPSULE3_HEADER_LEN),
    body: buf.subarray(CAPSULE3_HEADER_LEN, CAPSULE3_HEADER_LEN + bodyLen).toString("utf8"),
    signature: buf.subarray(CAPSULE3_HEADER_LEN + bodyLen),
    payment_hash: ccc.hexFrom(buf.subarray(9, 41)),
    source_hash: ccc.hexFrom(buf.subarray(41, 73)),
    output_hash: ccc.hexFrom(buf.subarray(73, 105)),
    anchor_block_number: buf.readBigUInt64LE(105),
    claim: {
      invoice_days: buf.readUInt32LE(113),
      terms_days: buf.readUInt16LE(117),
      due_days: buf.readUInt32LE(119),
      as_of_days: buf.readUInt32LE(123),
      amount_cents: buf.readBigUInt64LE(127).toString(),
      verdict_code: buf.readUInt8(135),
      verdict: VERDICT_NAMES[buf.readUInt8(135)] ?? "unknown",
    },
  };
}
