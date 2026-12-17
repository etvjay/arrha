// Check an invoice against the sheet both parties ratified. The rule is simple
// and stated once here: the amount must match the sheet, the due date must be
// the one the sheet implies for this invoice date, and anything the reader
// cannot establish becomes review_needed instead of a guess. The chain then
// enforces the arithmetic of whatever this module claims.
import { blake160, blake2b256, canonicalize, publicKeyFromPrivate } from "./capsule.mjs";
import {
  VERDICT_CODES,
  capsule3Digest,
  capsule3Frame,
  checkClaim,
  daysFromIso,
  isoFromDays,
  parseCapsule3Frame,
  signCapsule3,
} from "./capsule3.mjs";
import { secp256k1 } from "@noble/curves/secp256k1.js";
import {
  addDays,
  dueFor,
  formatUsd,
  isoDays,
  renderSheet,
  sheetDigest,
  textHash,
  validateTerms,
} from "./terms.mjs";
import { verifyRatification } from "./ratify.mjs";
import { unboundPaymentHash } from "./sheet.mjs";
import { anchorFrame, fetchFrame, makeClient, providerAddress, providerKey } from "./chain.mjs";

export const CHECK_SCHEMA = "settlement-check/1";

export const CHECK_REFUSALS = {
  amount_mismatch: "the invoice amount differs from the ratified amount",
  amount_exceeds_cap: "the invoice exceeds the cap the parties ratified",
  terms_conflict: "the invoice states different payment terms from the ratified sheet",
  due_date_mismatch: "the due date is not the one the ratified sheet implies",
  invoice_after_due_date: "the invoice is dated after the ratified due date",
  due_days_out_of_range: "the implied payment terms fall outside 0..365 days",
  invoice_date_missing: "the invoice date could not be read",
  amount_missing: "the invoice amount could not be read",
  sheet_invalid: "the ratified sheet does not validate",
  review_needed: "the invoice could not be read with confidence",
};

const STUB_ENGINE = { id: "deterministic-invoice-v1", revision: "2026-12-16.1", simulated: true };

const INVOICE_PROMPT = `You read a commercial invoice and report only what it states.

Rules:
- Never infer an amount or a date that is not written on the document.
- If the invoice date or the total amount cannot be read, set it to null.
- Totals are reported in integer cents. Currency other than USD is not supported.
- If the document contradicts itself, report the contradiction in "contradictions".

Reply with JSON only:
{"invoice_date":"YYYY-MM-DD|null","amount_cents":1250000,"stated_terms_days":30,"contradictions":[],"confidence":"high|low"}`;

function stubReadInvoice(text) {
  const questions = [];
  const iso = text.match(/(?:invoice\s+date|dated|date)\s*[:\-]?\s*(\d{4}-\d{2}-\d{2})/i)
    ?? text.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  const invoice_date = iso ? iso[1] : null;
  if (!invoice_date) questions.push("What date is the invoice?");

  const amountMatch = text.match(/(?:total(?:\s+due)?|amount\s+due|balance\s+due)\s*[:\-]?\s*(?:usd|us\$|\$)?\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i)
    ?? text.match(/(?:usd|us\$|\$)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i);
  const amount_cents = amountMatch ? Math.round(Number(amountMatch[1].replace(/,/g, "")) * 100) : null;
  if (!amount_cents) questions.push("What total does the invoice state?");

  const terms = text.match(/net\s*\(?\s*(\d{1,3})\s*\)?/i);
  const stated_terms_days = terms ? Number(terms[1]) : null;

  if (questions.length) return { status: "unreadable", questions, engine: STUB_ENGINE };
  return { status: "read", invoice_date, amount_cents, stated_terms_days, contradictions: [], confidence: "high", engine: STUB_ENGINE };
}

async function modelReadInvoice(text, cfg, callModel) {
  const payload = callModel
    ? await callModel({ system: INVOICE_PROMPT, user: text, cfg })
    : await defaultCallModel({ system: INVOICE_PROMPT, user: text, cfg });
  const invoice_date = typeof payload?.invoice_date === "string" ? payload.invoice_date : null;
  const amount_cents = Number.isInteger(payload?.amount_cents) ? payload.amount_cents : null;
  const contradictions = Array.isArray(payload?.contradictions) ? payload.contradictions.map(String) : [];
  const engine = { id: cfg.model, revision: cfg.revision, simulated: false };
  if (contradictions.length) {
    return { status: "unreadable", questions: contradictions, engine };
  }
  if (!invoice_date || isoDays(invoice_date) === null || !amount_cents) {
    return { status: "unreadable", questions: ["The invoice date and total could not both be read."], engine };
  }
  return {
    status: "read",
    invoice_date,
    amount_cents,
    stated_terms_days: Number.isInteger(payload?.stated_terms_days) ? payload.stated_terms_days : null,
    contradictions: [],
    confidence: payload?.confidence === "low" ? "low" : "high",
    engine,
  };
}

async function defaultCallModel({ system, user, cfg }) {
  // Same reasoning-budget problem as the compiler: a truncated answer is retried
  // with a wider budget before the caller falls back to the deterministic read.
  const base = Number(process.env.READER_MAX_TOKENS ?? 2048);
  let last = null;
  for (const budget of [base, base * 2, base * 4]) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), cfg.timeoutMs);
    try {
      const response = await fetch(`${cfg.baseUrl}/chat/completions`, {
        method: "POST",
        signal: controller.signal,
        headers: { "content-type": "application/json", authorization: `Bearer ${cfg.apiKey}` },
        body: JSON.stringify({
          model: cfg.model,
          temperature: 0,
          max_tokens: budget,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: system },
            { role: "user", content: user },
          ],
        }),
      });
      if (!response.ok) throw new Error(`model endpoint returned ${response.status}: ${(await response.text()).slice(0, 160)}`);
      const json = await response.json();
      const choice = json?.choices?.[0] ?? {};
      const message = choice.message ?? {};
      if (!message.content) {
        last = new Error(`model returned no content (finish_reason: ${choice.finish_reason ?? "unknown"})`);
        if (choice.finish_reason === "length") continue;
        throw last;
      }
      return JSON.parse(String(message.content).trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, ""));
    } finally {
      clearTimeout(timer);
    }
  }
  throw last ?? new Error("model returned no content");
}

/** Read the invoice. A low-confidence reading is treated as unreadable on purpose. */
export async function readInvoice(text, { config, callModel } = {}) {
  const body = String(text ?? "").trim();
  if (body.length < 8) return { status: "unreadable", questions: ["Paste the invoice."], engine: STUB_ENGINE };
  const cfg = config ?? { mode: "stub", apiKey: "" };
  if (cfg.mode === "stub" || (!cfg.apiKey && !callModel)) return stubReadInvoice(body);
  try {
    const read = await modelReadInvoice(body, cfg, callModel);
    if (read.status === "read" && read.confidence === "low") {
      return { status: "unreadable", questions: ["The reader was not confident about the date or the total."], engine: read.engine };
    }
    return read;
  } catch (error) {
    const fallback = stubReadInvoice(body);
    const engine = { ...STUB_ENGINE, fallback_from: cfg.model, fallback_reason: String(error.message).slice(0, 160) };
    return { ...fallback, engine };
  }
}

/**
 * Apply the ratified sheet to a read invoice. Pure: no chain, no model, no I/O,
 * so the rule can be tested and quoted exactly.
 */
export function checkAgainstSheet(terms, invoice, { asOf = new Date().toISOString().slice(0, 10) } = {}) {
  const reasons = [];
  const refuse = (code, detail) => reasons.push({ code, message: CHECK_REFUSALS[code], detail });

  const sheetCheck = validateTerms(terms);
  if (!sheetCheck.ok) {
    for (const error of sheetCheck.errors) refuse("sheet_invalid", `${error.code}: ${error.message}`);
    return { ok: false, verdict: null, reasons, claim: null };
  }
  if (invoice?.status !== "read") {
    refuse("review_needed", (invoice?.questions ?? []).join("; ") || "no reading");
    return { ok: false, verdict: "review_needed", reasons, claim: null };
  }

  const amount = terms.amount;
  if (amount.rule === "exactly" && invoice.amount_cents !== amount.cents) {
    refuse("amount_mismatch", {
      ratified_cents: amount.cents,
      invoice_cents: invoice.amount_cents,
      ratified: formatUsd(amount.cents),
      invoice: formatUsd(invoice.amount_cents),
    });
  }
  if (amount.rule === "up_to" && invoice.amount_cents > amount.cents) {
    refuse("amount_exceeds_cap", {
      cap_cents: amount.cents,
      invoice_cents: invoice.amount_cents,
      cap: formatUsd(amount.cents),
      invoice: formatUsd(invoice.amount_cents),
    });
  }

  const implied = dueFor(terms, invoice.invoice_date);
  if (!implied.ok) {
    refuse(implied.reason === "invoice_after_due_date" ? "invoice_after_due_date" : "due_days_out_of_range", {
      invoice_date: invoice.invoice_date,
      reason: implied.reason,
    });
    return { ok: false, verdict: null, reasons, claim: null };
  }

  // If the invoice states its own terms, they must be the ratified ones. A
  // supplier cannot widen the terms by printing a longer one on the invoice.
  const stated = invoice.stated_terms_days;
  const ratifiedDays = terms.due.rule === "explicit_date" ? null : terms.due.days;
  if (Number.isInteger(stated) && ratifiedDays !== null && stated !== ratifiedDays) {
    refuse("terms_conflict", { ratified_terms_days: ratifiedDays, invoice_terms_days: stated });
  }

  if (reasons.length) {
    return { ok: false, verdict: null, reasons, claim: null, due: implied };
  }

  const dueDays = isoDays(implied.due_date);
  const asOfDays = daysFromIso(asOf);
  let verdict;
  if (asOfDays > dueDays) verdict = "past_due";
  else if (asOfDays === dueDays) verdict = "due_today";
  else verdict = "within_terms";

  const claim = {
    verdict,
    verdict_code: VERDICT_CODES[verdict],
    invoice_date: invoice.invoice_date,
    invoice_days: daysFromIso(invoice.invoice_date),
    terms_days: implied.terms_days,
    due_date: implied.due_date,
    due_days: dueDays,
    as_of: asOf,
    as_of_days: asOfDays,
    amount_cents: invoice.amount_cents,
  };

  // Mirrors the script: nothing may be claimed unless the arithmetic holds.
  if (claim.invoice_days + claim.terms_days !== claim.due_days) {
    refuse("due_date_mismatch", { claim });
    return { ok: false, verdict: null, reasons, claim: null };
  }
  if (claim.terms_days > 365) {
    refuse("due_days_out_of_range", { terms_days: claim.terms_days });
    return { ok: false, verdict: null, reasons, claim: null };
  }

  return {
    ok: true,
    verdict,
    verdict_code: VERDICT_CODES[verdict],
    due: implied,
    claim,
    reasons: [],
    checks: [
      { id: "amount", ok: true, detail: `${amount.rule === "up_to" ? "within cap" : "equals"} ${formatUsd(invoice.amount_cents)}` },
      { id: "due_date", ok: true, detail: `${implied.due_date} = ${invoice.invoice_date} + ${implied.terms_days}d` },
      { id: "terms", ok: true, detail: ratifiedDays === null ? "fixed due date" : `net ${ratifiedDays}` },
    ],
  };
}

/** Body of the anchored check. The sheet reference is a hash, not a pointer to trust. */
export function checkBody({ terms, sheetDigest: digest, sheetOutpoint, invoiceText, invoice, result, ratifications }) {
  return {
    schema: CHECK_SCHEMA,
    created_at: new Date().toISOString(),
    sheet: {
      digest,
      terms_text_hash: terms.source.text_hash,
      outpoint: sheetOutpoint ?? null,
      ratified_by: (ratifications ?? []).map((r) => ({ role: r.role, lock_args: r.lock_args })),
    },
    invoice: {
      text_hash: textHash(invoiceText),
      invoice_date: invoice.invoice_date,
      amount_cents: invoice.amount_cents,
      stated_terms_days: invoice.stated_terms_days ?? null,
      reader: invoice.engine ?? null,
    },
    checks: result.checks ?? [],
    claim: result.claim,
  };
}

function summariseChecks(checks) {
  const list = Array.isArray(checks) ? checks : [];
  return list.map((c) => `${c?.id ?? "check"}: ${c?.detail ?? "ok"}`).join("; ");
}

/**
 * The script checks framing, lengths and the signature, not JSON validity, so a
 * body with an undefined field would anchor as unreadable bytes. Refuse to sign
 * one: a record nobody can parse is not a receipt.
 */
export function assertJsonBody(value, label = "capsule") {
  const text = canonicalize(value);
  try {
    JSON.parse(text);
  } catch (error) {
    throw Object.assign(new Error(`${label} body would not be valid JSON`), {
      code: "INVALID_BODY",
      detail: String(error.message).slice(0, 200),
    });
  }
  return text;
}

function signAndFrame(unsigned) {
  assertJsonBody(unsigned, "check");
  const capsule = signCapsule3(unsigned, providerKey());
  return { capsule, frame: Buffer.from(capsule3Frame(capsule)) };
}

/**
 * Build and sign a passing check without touching the chain, so the same record
 * can be produced in a test or in the CLI and verified the same way.
 */
export function buildCheckCapsule({
  terms,
  ratifications,
  sheetOutpoint,
  invoiceText,
  invoice,
  result,
  paymentHash,
  blockNumber,
  providerLockArgs,
}) {
  const digest = sheetDigest(terms);
  const body = checkBody({ terms, sheetDigest: digest, sheetOutpoint, invoiceText, invoice, result, ratifications });
  const unsigned = {
    schema: CHECK_SCHEMA,
    created_at: body.created_at,
    provider: { pubkey: publicKeyFromPrivate(providerKey()), lock_args: providerLockArgs },
    sheet: body.sheet,
    invoice: body.invoice,
    checks: body.checks,
    claim: result.claim,
    output: { hash: blake2b256(canonicalize(body)), summary: summariseChecks(result.checks) },
    sources: [{ kind: "sheet", content_hash: digest }],
    payment: {
      rail: paymentHash ? "fiber" : "unbound",
      payment_hash: paymentHash ?? unboundPaymentHash(digest),
      amount_shannons: null,
    },
    anchor: { block_number: Number(blockNumber) },
    attestation: { type: "provider-signature", quote_hash: null },
  };
  const framed = signAndFrame(unsigned);
  return { ...framed, body, digest };
}

/**
 * Anchor a passing check and return what the chain holds. Fails loudly if the
 * sheet is not ratified: a check is only meaningful against ratified terms.
 */
export async function anchorCheck({
  terms,
  ratifications,
  sheetOutpoint,
  invoiceText,
  invoice,
  result,
  paymentHash,
  providerLockArgs,
}) {
  const ratification = verifyRatification(terms, ratifications);
  if (!ratification.ok) {
    throw Object.assign(new Error("refusing to check against an unratified sheet"), {
      code: "NOT_RATIFIED",
      reasons: ratification.reasons,
    });
  }
  if (!result?.ok || !result.claim) {
    throw Object.assign(new Error("refusing to anchor a check that did not pass"), {
      code: "CHECK_FAILED",
      reasons: result?.reasons ?? [],
    });
  }

  const client = await makeClient();
  const { lock } = await providerAddress(client);
  const head = await client.getTipHeader();
  const built = buildCheckCapsule({
    terms,
    ratifications,
    sheetOutpoint,
    invoiceText,
    invoice,
    result,
    paymentHash,
    blockNumber: head.number,
    providerLockArgs: lock.args,
  });
  const { capsule, frame } = built;
  const anchored = await anchorFrame(frame);
  const onChain = await fetchFrame(anchored.outpoint);
  const parsed = parseCapsule3Frame(onChain.frame);

  return {
    outpoint: anchored.outpoint,
    txHash: anchored.txHash,
    frameBytes: anchored.frameBytes,
    digest: built.digest,
    paymentHash: parsed.payment_hash,
    claim: parsed.claim,
    anchorBlock: parsed.anchor_block_number.toString(),
    frameHex: "0x" + onChain.frame.toString("hex"),
    capsule,
    providerLockArgs: providerLockArgs ?? lock.args,
  };
}

/**
 * When the invoice cannot be read, anchor review_needed instead. Verdict 4 may
 * not commit a due date, so this record asserts only "a human must look", and
 * the chain enforces that it commits nothing else.
 */
export async function anchorReviewNeeded({
  terms,
  ratifications,
  sheetOutpoint,
  invoiceText,
  reason,
  paymentHash,
}) {
  const digest = sheetDigest(terms);
  const ratification = verifyRatification(terms, ratifications);
  if (!ratification.ok) {
    throw Object.assign(new Error("refusing to check against an unratified sheet"), {
      code: "NOT_RATIFIED",
      reasons: ratification.reasons,
    });
  }
  const client = await makeClient();
  const { lock } = await providerAddress(client);
  const head = await client.getTipHeader();
  const claim = {
    verdict: "review_needed",
    verdict_code: VERDICT_CODES.review_needed,
    invoice_date: null,
    invoice_days: 0,
    terms_days: 0,
    due_date: null,
    due_days: 0,
    as_of: null,
    as_of_days: 0,
    amount_cents: 0,
  };
  const body = {
    schema: CHECK_SCHEMA,
    created_at: new Date().toISOString(),
    sheet: {
      digest,
      terms_text_hash: terms.source.text_hash,
      outpoint: sheetOutpoint ?? null,
      ratified_by: (ratifications ?? []).map((r) => ({ role: r.role, lock_args: r.lock_args })),
    },
    invoice: { text_hash: textHash(invoiceText), reason },
    checks: [],
    claim,
  };
  const unsigned = {
    schema: CHECK_SCHEMA,
    created_at: body.created_at,
    provider: { pubkey: publicKeyFromPrivate(providerKey()), lock_args: lock.args },
    sheet: body.sheet,
    invoice: body.invoice,
    checks: [],
    claim,
    output: { hash: blake2b256(canonicalize(body)), summary: reason },
    sources: [{ kind: "sheet", content_hash: digest }],
    payment: {
      rail: paymentHash ? "fiber" : "unbound",
      payment_hash: paymentHash ?? unboundPaymentHash(digest),
      amount_shannons: null,
    },
    anchor: { block_number: Number(head.number) },
    attestation: { type: "provider-signature", quote_hash: null },
  };
  const { frame } = signAndFrame(unsigned);
  const anchored = await anchorFrame(frame);
  const onChain = await fetchFrame(anchored.outpoint);
  const parsed = parseCapsule3Frame(onChain.frame);
  return {
    outpoint: anchored.outpoint,
    txHash: anchored.txHash,
    claim: parsed.claim,
    anchorBlock: parsed.anchor_block_number.toString(),
    frameHex: "0x" + onChain.frame.toString("hex"),
  };
}


/**
 * Check an anchored check frame. Recomputes the claim the script enforces,
 * re-derives the body hash, re-recovers the provider signature, and refuses a
 * check that was made against a different sheet or a different payment.
 */
export function verifyCheckRecord(frame, expected = {}) {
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
  if (capsule.schema !== CHECK_SCHEMA) reasons.push(`not a check record: ${capsule.schema ?? "(no schema)"}`);

  const body = {
    schema: capsule.schema,
    created_at: capsule.created_at,
    sheet: capsule.sheet,
    invoice: capsule.invoice,
    checks: capsule.checks,
    claim: capsule.claim,
  };
  const bodyHash = blake2b256(canonicalize(body));
  if (bodyHash !== capsule.output?.hash) reasons.push("the body does not hash to the committed output");
  if (parsed.output_hash !== capsule.output?.hash) reasons.push("the header output hash is not the body hash");
  if (capsule.sheet?.digest && parsed.source_hash !== capsule.sheet.digest) {
    reasons.push("the header source hash is not the sheet digest");
  }
  if (parsed.source_hash !== capsule.sources?.[0]?.content_hash) reasons.push("header source hash differs from the body");

  reasons.push(...checkClaim(capsule.claim).reasons);
  const claim = capsule.claim ?? {};
  if (Number(claim.amount_cents) !== Number(capsule.invoice?.amount_cents ?? 0) && Number(claim.verdict_code) !== 4) {
    reasons.push("the claimed amount differs from the invoice amount");
  }
  if (parsed.anchor_block_number !== BigInt(capsule.anchor?.block_number ?? 0)) {
    reasons.push("header block differs from the body");
  }
  if (expected.sheetDigest && capsule.sheet?.digest !== expected.sheetDigest) {
    reasons.push("the check was made against a different sheet");
  }
  if (expected.paymentHash && parsed.payment_hash !== expected.paymentHash) {
    reasons.push("the check does not commit the held payment hash");
  }
  if (capsule.payment?.rail === "unbound") reasons.push("the check is not bound to a payment");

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

  return {
    ok: reasons.length === 0,
    reasons,
    schema: capsule.schema,
    sheet_digest: capsule.sheet?.digest ?? null,
    payment_hash: parsed.payment_hash,
    payment_rail: capsule.payment?.rail,
    claim,
    invoice: capsule.invoice ?? null,
    checks: capsule.checks ?? [],
    anchor_block: parsed.anchor_block_number.toString(),
    provider_args: capsule.provider?.lock_args ?? null,
    frameBytes: frame.length,
  };
}

export { renderSheet, addDays, isoFromDays };

