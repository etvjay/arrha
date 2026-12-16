// Anchor the ratified sheet as a capsule the deployed v3 verifier accepts.
//
// A ratified sheet is a claim of the form "these are the terms, and nobody has
// committed a due date yet", which is exactly verdict code 3 (terms_found) with
// due_days = 0. That is why this needs no new script and no redeploy: the sheet
// reuses the framing, the provider signature, the terms range check, and the
// rule that a no-date verdict may not commit a date. The signatures of both
// parties ride in the body, inside the bytes the provider signs.
import { secp256k1 } from "@noble/curves/secp256k1.js";
import { blake160, blake2b256, canonicalize, publicKeyFromPrivate } from "./capsule.mjs";
import {
  VERDICT_CODES,
  capsule3Digest,
  capsule3Frame,
  checkClaim,
  daysFromIso,
  parseCapsule3Frame,
  signCapsule3,
} from "./capsule3.mjs";
import { renderSheet, sheetDigest, validateTerms } from "./terms.mjs";
import { verifyRatification } from "./ratify.mjs";
import { assertJsonBody } from "./check.mjs";
import { anchorFrame, fetchFrame, makeClient, providerAddress, providerKey, tip } from "./chain.mjs";

export const SHEET_SCHEMA = "settlement-sheet/1";

/** Terms days the chain can see for this sheet, or 0 when the due date is a fixed date. */
export function claimTermsDays(terms) {
  const rule = terms.due?.rule;
  if (rule === "net_days" || rule === "discount_window") return terms.due.days;
  return 0;
}

export function sheetClaim(terms) {
  const asOf = terms.as_of_date;
  const days = daysFromIso(asOf);
  return {
    verdict: "terms_found",
    verdict_code: VERDICT_CODES.terms_found,
    invoice_date: asOf,
    invoice_days: days,
    terms_days: claimTermsDays(terms),
    due_date: null,
    due_days: 0,
    as_of: asOf,
    as_of_days: days,
    amount_cents: terms.amount.cents,
  };
}

/**
 * A sheet with no payment yet still needs a non-zero payment hash in the header
 * (the script rejects zero). It commits a derived hash and marks the rail so no
 * reader can mistake it for a funded hold.
 */
export function unboundPaymentHash(digest) {
  return blake2b256(`settlement-sheet:${digest}`);
}

export function buildSheetCapsule({
  terms,
  digest,
  ratifications,
  paymentHash,
  blockNumber,
  pubkey,
  lockArgs,
}) {
  const claim = sheetClaim(terms);
  const unsigned = {
    schema: SHEET_SCHEMA,
    created_at: new Date().toISOString(),
    provider: { pubkey, lock_args: lockArgs },
    ratifiers: ratifications,
    sheet: terms,
    sheet_digest: digest,
    claim,
    output: { hash: digest, text: renderSheet(terms, digest) },
    sources: [{ kind: "negotiation", content_hash: terms.source.text_hash }],
    payment: {
      rail: paymentHash ? "fiber" : "unbound",
      payment_hash: paymentHash ?? unboundPaymentHash(digest),
      amount_shannons: null,
    },
    anchor: { block_number: Number(blockNumber) },
    attestation: { type: "provider-signature+party-ratification", quote_hash: null },
  };
  // Same guard as the check record: the script accepts any bytes, so the
  // signer must refuse a body that a reader could not parse.
  assertJsonBody(unsigned, "sheet");
  const capsule = signCapsule3(unsigned, providerKey());
  return { capsule, frame: Buffer.from(capsule3Frame(capsule)), claim };
}

/** Check an anchored sheet frame: the chain's rules, then the parties' signatures. */
export function verifySheetRecord(frame, expected = {}) {
  const reasons = [];
  let parsed;
  try {
    parsed = parseCapsule3Frame(frame);
  } catch (error) {
    return { ok: false, reasons: [String(error.message)] };
  }
  let capsule;
  try {
    capsule = JSON.parse(parsed.body);
  } catch {
    return { ok: false, reasons: ["body is not valid JSON"] };
  }
  if (capsule.schema !== SHEET_SCHEMA) reasons.push(`not a sheet record: ${capsule.schema ?? "(no schema)"}`);

  const terms = capsule.sheet;
  const termsCheck = validateTerms(terms);
  if (!termsCheck.ok) reasons.push(...termsCheck.errors.map((e) => `${e.code}: ${e.message}`));

  const digest = sheetDigest(terms);
  if (digest !== capsule.sheet_digest) reasons.push("the sheet does not hash to its stated digest");
  if (parsed.output_hash !== digest) reasons.push("the header output hash is not the sheet digest");
  if (parsed.source_hash !== terms.source?.text_hash) reasons.push("the header source hash is not the compiled text hash");

  reasons.push(...checkClaim(capsule.claim).reasons);
  if (Number(capsule.claim?.verdict_code) !== VERDICT_CODES.terms_found) {
    reasons.push("a sheet record must carry the terms_found verdict");
  }
  if (Number(capsule.claim?.amount_cents) !== terms.amount?.cents) {
    reasons.push("the header amount differs from the sheet amount");
  }
  if (Number(capsule.claim?.terms_days) !== claimTermsDays(terms)) {
    reasons.push("the header terms days differ from the sheet");
  }
  if (parsed.anchor_block_number !== BigInt(capsule.anchor?.block_number ?? 0)) {
    reasons.push("header block differs from the body");
  }
  if (capsule.payment?.rail === "fiber" && parsed.payment_hash === unboundPaymentHash(digest)) {
    reasons.push("a sheet claiming a Fiber payment committed the unbound placeholder hash");
  }

  const ratification = verifyRatification(terms, capsule.ratifiers, expected.ratifierKeys ?? {});
  reasons.push(...ratification.reasons);

  // The provider signature covers the header and body, so a ratifier swap or a
  // term edit after anchoring fails here even if the JSON still parses.
  let recoveredHex = null;
  try {
    const raw = parsed.signature;
    recoveredHex = "0x" + Buffer.from(secp256k1.recoverPublicKey(
      Buffer.concat([raw.subarray(64), raw.subarray(0, 64)]),
      Buffer.from(capsule3Digest(capsule).replace(/^0x/, ""), "hex"),
      { prehash: false, format: "recovered" },
    )).toString("hex");
  } catch (error) {
    reasons.push(`provider signature failed to recover: ${String(error.message).slice(0, 120)}`);
  }
  if (recoveredHex) {
    if (String(capsule.provider?.pubkey).toLowerCase() !== recoveredHex.toLowerCase()) {
      reasons.push("the declared provider key is not the signer");
    }
    if (blake160(recoveredHex) !== capsule.provider?.lock_args) reasons.push("signature does not recover to the provider identity");
    if (expected.providerArgs && capsule.provider?.lock_args !== expected.providerArgs) {
      reasons.push("provider identity does not match the deployed receipt script");
    }
  }
  if (expected.paymentHash && parsed.payment_hash !== expected.paymentHash) {
    reasons.push("the anchored payment hash is not the held payment");
  }

  return {
    ok: reasons.length === 0,
    reasons,
    digest,
    terms,
    ratifications: capsule.ratifiers ?? [],
    paymentHash: parsed.payment_hash,
    paymentRail: capsule.payment?.rail,
    anchorBlock: parsed.anchor_block_number.toString(),
    header: {
      version: parsed.header[4],
      paymentHash: parsed.payment_hash,
      sourceHash: parsed.source_hash,
      outputHash: parsed.output_hash,
      anchorBlock: parsed.anchor_block_number.toString(),
      frameBytes: frame.length,
      bodyBytes: parsed.body.length,
    },
  };
}

/** Build, sign, anchor and read back. Returns what the chain actually holds. */
export async function anchorSheet({ compiled, ratifications, paymentHash }) {
  if (compiled?.status !== "compiled") throw new Error("anchorSheet needs a compiled sheet");
  const ratification = verifyRatification(compiled.terms, ratifications);
  if (!ratification.ok) {
    throw Object.assign(new Error("the sheet is not ratified by both parties"), {
      code: "NOT_RATIFIED",
      reasons: ratification.reasons,
    });
  }

  const client = await makeClient();
  const { lock } = await providerAddress(client);
  const pubkey = publicKeyFromPrivate(providerKey());
  const head = await tip();

  const built = buildSheetCapsule({
    terms: compiled.terms,
    digest: compiled.digest,
    ratifications,
    paymentHash,
    blockNumber: head.number,
    pubkey,
    lockArgs: lock.args,
  });
  const anchored = await anchorFrame(built.frame);
  const onChain = await fetchFrame(anchored.outpoint);
  const verified = verifySheetRecord(onChain.frame, { providerArgs: lock.args, paymentHash });

  return {
    outpoint: anchored.outpoint,
    txHash: anchored.txHash,
    frameBytes: anchored.frameBytes,
    digest: compiled.digest,
    paymentHash: verified.paymentHash,
    paymentRail: verified.paymentRail,
    anchorBlock: verified.anchorBlock,
    verification: { ok: verified.ok, reasons: verified.reasons, header: verified.header },
    frameHex: "0x" + onChain.frame.toString("hex"),
    bodyBytes: Buffer.from(canonicalize(built.capsule)).length,
  };
}
