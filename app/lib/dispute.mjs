// Withholding arithmetic for a disputed invoice.
//
// California lets a contractor withhold 150% of a disputed amount
// (Civ. Code § 8814(c)) and gives ten days to pay what is not disputed
// (§ 8814(a)); the subcontractor collects 2% a month on what is late past
// that (B&P § 7108.5(b)). Those are the only numbers this module trusts, and
// it refuses a notice that asks for more than the statute allows instead of
// clamping it quietly, because a silently reduced number is how a payee ends
// up believing it withheld lawfully when it did not.
//
// This module decides the arithmetic and the deadlines. It does not touch
// Fiber: whether the withheld money is never held or is refunded is fixed by
// whoever wires it, not here.

export const DISPUTE_STATUTE = Object.freeze({
  cap: {
    code: "Cal. Civ. Code § 8814(c)",
    rate: 1.5,
    text: "a withholding may not exceed 150% of the amount in dispute",
  },
  release_by: {
    code: "Cal. Civ. Code § 8814(a)",
    days: 10,
    text: "amounts not in dispute are due within 10 days after the undisputed portion is established",
  },
  late_fee: {
    code: "Cal. Bus. & Prof. Code § 7108.5(b)",
    percent_per_month: 2,
    text: "2% a month on amounts wrongfully withheld",
  },
});

const DAY_MS = 86_400_000;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function dayOf(iso) {
  const match = ISO_DATE.exec(String(iso ?? ""));
  if (!match) return null;
  return Math.floor(Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))) / DAY_MS);
}

export function isoFromDay(day) {
  return new Date(day * DAY_MS).toISOString().slice(0, 10);
}

/** The most that may be withheld from this check on account of this dispute. */
export function withholdingCap(disputedCents) {
  return Math.floor(Number(disputedCents) * DISPUTE_STATUTE.cap.rate);
}

/**
 * Decide a withholding notice against the check it answers.
 *
 * `withheldCents` is what the payer says it is keeping back, `disputedCents` is
 * the part of the check it disputes. Everything else is arithmetic and a date.
 */
export function evaluateDispute({ checkCents, disputedCents, withheldCents = disputedCents, noticeDate, asOfDate }) {
  const reasons = [];
  const check = Math.round(Number(checkCents));
  const disputed = Math.round(Number(disputedCents));
  const withheld = Math.round(Number(withheldCents));

  if (!Number.isFinite(check) || check <= 0) {
    reasons.push({ code: "check_amount_invalid", detail: "the check has no amount to dispute" });
  }
  if (!Number.isFinite(disputed) || disputed <= 0) {
    reasons.push({ code: "dispute_amount_invalid", detail: "a dispute needs a positive disputed amount" });
  }
  if (Number.isFinite(disputed) && disputed > check) {
    reasons.push({
      code: "dispute_exceeds_check",
      detail: `the disputed amount (${disputed}) is larger than the check (${check})`,
    });
  }
  if (!Number.isFinite(withheld) || withheld < 0) {
    reasons.push({ code: "withheld_amount_invalid", detail: "the withheld amount must be zero or more" });
  }

  const capCents = Number.isFinite(disputed) && disputed > 0 ? withholdingCap(disputed) : 0;
  if (Number.isFinite(withheld) && withheld > capCents) {
    reasons.push({
      code: "withheld_exceeds_cap",
      detail: `withholding ${withheld} exceeds the ${DISPUTE_STATUTE.cap.code} cap of ${capCents} (150% of ${disputed})`,
    });
  }
  if (Number.isFinite(withheld) && withheld > check) {
    reasons.push({
      code: "withheld_exceeds_check",
      detail: `the withheld amount (${withheld}) is larger than the check (${check})`,
    });
  }

  const noticeDay = dayOf(noticeDate);
  if (noticeDay === null) {
    reasons.push({ code: "notice_date_invalid", detail: "the notice date must be YYYY-MM-DD" });
  }
  const asOfDay = dayOf(asOfDate ?? noticeDate);
  if (asOfDay === null) {
    reasons.push({ code: "as_of_invalid", detail: "the as-of date must be YYYY-MM-DD" });
  }

  const releaseBy = noticeDay === null ? null : isoFromDay(noticeDay + DISPUTE_STATUTE.release_by.days);
  const releaseByDay = noticeDay === null ? null : noticeDay + DISPUTE_STATUTE.release_by.days;
  const expired = releaseByDay !== null && asOfDay !== null && asOfDay > releaseByDay;
  if (expired) {
    reasons.push({
      code: "notice_expired",
      detail: `the ${DISPUTE_STATUTE.release_by.days}-day window closed on ${releaseBy}; the withheld amount is now past due`,
    });
  }

  const ok = reasons.length === 0;
  const payableCents = ok ? check - withheld : null;
  return {
    ok,
    reasons,
    statute: DISPUTE_STATUTE,
    checkCents: check,
    disputedCents: disputed,
    withheldCents: withheld,
    capCents,
    payableCents,
    // What still has to be paid once the dispute is resolved: the withheld
    // amount, capped at what the statute allows, never the whole check.
    withheldLawfulCents: ok ? Math.min(withheld, capCents) : null,
    noticeDate: ISO_DATE.test(String(noticeDate)) ? noticeDate : null,
    releaseBy,
    expired,
    daysToRelease: releaseByDay === null || asOfDay === null ? null : releaseByDay - asOfDay,
  };
}

/** Plain-language lines for the page and the receipt, one fact each. */
export function disputeLines(result) {
  if (!result.ok) return result.reasons.map((reason) => reason.detail);
  const money = (cents) => `$${(cents / 100).toFixed(2)}`;
  const lines = [
    `Disputed: ${money(result.disputedCents)} of ${money(result.checkCents)}.`,
    `Withheld: ${money(result.withheldCents)}, which is inside the ${result.statute.cap.code} cap of ${money(result.capCents)}.`,
    `Paid now: ${money(result.payableCents)}.`,
    `${result.statute.release_by.code}: the withheld amount is due by ${result.releaseBy} (${result.daysToRelease} days from the notice).`,
  ];
  if (result.expired) {
    lines.push(`${result.statute.late_fee.text} accrues from ${result.releaseBy}.`);
  }
  return lines;
}

// ---------------------------------------------------------------------------
// The notice as a record
//
// A notice is a v3 capsule, so the verifier already deployed on testnet governs
// it and no redeploy is needed. The ten-day window is not prose beside the
// record: the notice is anchored as a dated claim whose invoice date is the
// notice date, whose terms are the ten days, and whose amount is what was
// withheld. The script then checks notice + 10 = due and that the verdict
// agrees with the as-of date.
// ---------------------------------------------------------------------------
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
import { secp256k1 } from "@noble/curves/secp256k1.js";

export const DISPUTE_SCHEMA = "settlement-dispute/1";

/** The dated claim a notice makes: the withheld amount is due ten days on. */
export function disputeClaim({ noticeDate, withheldCents, asOfDate }) {
  const notice = daysFromIso(noticeDate);
  const asOf = daysFromIso(asOfDate ?? noticeDate);
  const due = notice + DISPUTE_STATUTE.release_by.days;
  const verdict = asOf > due ? "past_due" : asOf === due ? "due_today" : "within_terms";
  return {
    verdict,
    verdict_code: VERDICT_CODES[verdict],
    invoice_date: isoFromDay(notice),
    invoice_days: notice,
    terms_days: DISPUTE_STATUTE.release_by.days,
    due_date: isoFromDay(due),
    due_days: due,
    as_of: isoFromDay(asOf),
    as_of_days: asOf,
    amount_cents: Math.round(Number(withheldCents)),
  };
}

export function disputeBody({ sheet, check, notice, evaluation, refund, ratifications }) {
  return {
    schema: DISPUTE_SCHEMA,
    sheet: { digest: sheet.digest, outpoint: sheet.outpoint ?? null },
    check: { outpoint: check.outpoint ?? null, frame_hash: check.frame_hash ?? null, verdict: check.verdict ?? null },
    notice: {
      notice_date: notice.notice_date,
      check_cents: evaluation.checkCents,
      disputed_cents: evaluation.disputedCents,
      withheld_cents: evaluation.withheldCents,
      cap_cents: evaluation.capCents,
      reason: notice.reason,
      statutory_basis: notice.statutory_basis ?? DISPUTE_STATUTE.cap.code,
      release_by: evaluation.releaseBy,
    },
    statute: {
      cap: DISPUTE_STATUTE.cap.code,
      release_by: DISPUTE_STATUTE.release_by.code,
      late_fee: DISPUTE_STATUTE.late_fee.code,
    },
    refund: { payment_hash: refund.payment_hash, amount_shannons: String(refund.amount_shannons), rail: "fiber" },
    ratified_by: (ratifications ?? []).map((r) => ({ role: r.role, lock_args: r.lock_args })),
  };
}

/** Build and sign a notice without touching the chain, so tests and CLI agree. */
export function buildDisputeCapsule({
  sheet,
  check,
  notice,
  evaluation,
  refund,
  ratifications,
  blockNumber,
  providerLockArgs,
  providerPubkey,
  providerKeyHex,
}) {
  const body = disputeBody({ sheet, check, notice, evaluation, refund, ratifications });
  const claim = disputeClaim({
    noticeDate: notice.notice_date,
    withheldCents: evaluation.withheldCents,
    asOfDate: notice.as_of_date,
  });
  const unsigned = {
    schema: DISPUTE_SCHEMA,
    created_at: new Date().toISOString(),
    provider: { pubkey: providerPubkey ?? publicKeyFromPrivate(providerKeyHex), lock_args: providerLockArgs },
    sheet: body.sheet,
    check: body.check,
    notice: body.notice,
    statute: body.statute,
    refund: body.refund,
    ratified_by: body.ratified_by,
    claim,
    output: { hash: blake2b256(canonicalize(body)), summary: notice.reason?.slice(0, 200) ?? null },
    sources: [{ kind: "sheet", content_hash: sheet.digest }],
    payment: { rail: "fiber", payment_hash: refund.payment_hash, amount_shannons: String(refund.amount_shannons) },
    anchor: { block_number: Number(blockNumber) },
    attestation: { type: "provider-signature", quote_hash: null },
  };
  const capsule = signCapsule3(unsigned, providerKeyHex);
  return { capsule, frame: Buffer.from(capsule3Frame(capsule)), body, claim };
}

export async function anchorDispute(args) {
  const { anchorFrame, fetchFrame, makeClient, providerAddress, providerKey, tip } = await import("./chain.mjs");
  const client = await makeClient();
  const { lock } = await providerAddress(client);
  const head = await tip();
  const built = buildDisputeCapsule({
    ...args,
    blockNumber: head.number,
    providerLockArgs: lock.args,
    providerPubkey: publicKeyFromPrivate(providerKey()),
    providerKeyHex: providerKey(),
  });
  const anchored = await anchorFrame(built.frame);
  const onChain = await fetchFrame(anchored.outpoint);
  const parsed = parseCapsule3Frame(onChain.frame);
  return {
    outpoint: anchored.outpoint,
    txHash: anchored.txHash,
    frameBytes: anchored.frameBytes,
    digest: built.digest ?? blake2b256(canonicalize(built.body)),
    paymentHash: parsed.payment_hash,
    claim: parsed.claim,
    anchorBlock: parsed.anchor_block_number.toString(),
    frameHex: "0x" + onChain.frame.toString("hex"),
    capsule: built.capsule,
  };
}

export function verifyDisputeRecord(frame, expected = {}) {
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
  if (capsule.schema !== DISPUTE_SCHEMA) reasons.push(`not a dispute record: ${capsule.schema ?? "(no schema)"}`);

  const body = {
    schema: capsule.schema,
    sheet: capsule.sheet,
    check: capsule.check,
    notice: capsule.notice,
    statute: capsule.statute,
    refund: capsule.refund,
    ratified_by: capsule.ratified_by,
  };
  if (blake2b256(canonicalize(body)) !== capsule.output?.hash) reasons.push("the body does not hash to the committed output");
  if (parsed.output_hash !== capsule.output?.hash) reasons.push("the header output hash is not the body hash");
  if (capsule.sheet?.digest && parsed.source_hash !== capsule.sheet.digest) reasons.push("the header source hash is not the sheet digest");
  if (parsed.source_hash !== capsule.sources?.[0]?.content_hash) reasons.push("header source hash differs from the body");
  reasons.push(...checkClaim(capsule.claim).reasons);

  const notice = capsule.notice ?? {};
  if (Number(capsule.claim?.amount_cents) !== Number(notice.withheld_cents)) {
    reasons.push("the claimed amount is not the withheld amount");
  }
  const noticeDay = daysFromIso(notice.notice_date);
  if (Number(capsule.claim?.invoice_days) !== noticeDay) reasons.push("the claim does not start on the notice date");
  if (Number(capsule.claim?.due_days) !== noticeDay + DISPUTE_STATUTE.release_by.days) {
    reasons.push("the claim does not fall due ten days after the notice");
  }
  if (Number(notice.withheld_cents) > Number(notice.cap_cents)) {
    reasons.push("the record withholds more than its own cap");
  }

  try {
    const raw = parsed.signature;
    const recovered = "0x" + Buffer.from(secp256k1.recoverPublicKey(
      Buffer.concat([raw.subarray(64), raw.subarray(0, 64)]),
      Buffer.from(capsule3Digest(capsule).replace(/^0x/, ""), "hex"),
      { prehash: false, format: "recovered" },
    )).toString("hex");
    if (String(capsule.provider?.pubkey).toLowerCase() !== recovered.toLowerCase()) {
      reasons.push("the declared provider key is not the signer");
    }
    if (blake160(recovered) !== capsule.provider?.lock_args) reasons.push("signature does not recover to the provider identity");
    if (expected.providerArgs && capsule.provider?.lock_args !== expected.providerArgs) {
      reasons.push("provider identity does not match the deployed receipt script");
    }
  } catch (error) {
    reasons.push(`provider signature failed to recover: ${String(error.message).slice(0, 120)}`);
  }

  if (expected.sheetDigest && capsule.sheet?.digest !== expected.sheetDigest) reasons.push("the notice answers a different sheet");
  if (expected.paymentHash && parsed.payment_hash !== expected.paymentHash) {
    reasons.push("the notice does not commit the refund payment hash");
  }
  return {
    ok: reasons.length === 0,
    reasons,
    notice: capsule.notice ?? null,
    claim: capsule.claim ?? null,
    payment_hash: parsed.payment_hash,
    refund: capsule.refund ?? null,
    ratified_by: capsule.ratified_by ?? [],
    frameBytes: frame.length,
  };
}
