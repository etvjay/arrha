// The receipt is the thing a buyer keeps. It carries the plain-language sheet,
// both party signatures, the anchored sheet and the anchored check, the held
// payment and how it settled, and the list of clauses the chain does not judge.
// verifyReceipt re-reads the chain from the outpoints and compares, so a receipt
// that was edited anywhere stops verifying.
import { verifySheetRecord } from "./sheet.mjs";
import { verifyCheckRecord } from "./check.mjs";
import { formatUsd, renderSheet, sheetDigest, humanOnlyClauses } from "./terms.mjs";

export const RECEIPT_SCHEMA = "settlement-receipt/1";

export function buildReceipt({
  session,
  sheetRecord,
  checkRecord,
  payment,
  settlement,
  sheetOutpoint,
  checkOutpoint,
  fetchedAt = new Date().toISOString(),
}) {
  const terms = sheetRecord.terms;
  return {
    schema: RECEIPT_SCHEMA,
    issued_at: fetchedAt,
    session: session ?? null,
    sheet: {
      outpoint: sheetOutpoint,
      digest: sheetRecord.digest,
      anchor_block: sheetRecord.anchorBlock,
      frame_bytes: sheetRecord.header?.frameBytes ?? null,
      header: sheetRecord.header ?? null,
      ratified_by: (sheetRecord.ratifications ?? []).map((r) => ({
        role: r.role,
        lock_args: r.lock_args,
        public_key: r.public_key,
      })),
      terms,
      text: renderSheet(terms, sheetRecord.digest),
    },
    check: {
      outpoint: checkOutpoint,
      anchor_block: checkRecord.anchor_block,
      sheet_digest: checkRecord.sheet_digest,
      verdict: checkRecord.claim?.verdict ?? null,
      claim: checkRecord.claim ?? null,
      invoice: checkRecord.invoice ?? null,
      checks: checkRecord.checks ?? [],
      frame_bytes: checkRecord.frameBytes ?? null,
    },
    payment: {
      rail: "fiber",
      payment_hash: payment.paymentHash,
      amount_shannons: payment.amountShannons,
      currency: payment.currency ?? "Fibd",
      usd_cents: terms.amount.cents,
      fx: payment.fx ?? null,
      payee: payment.payee ?? null,
      invoice_address: payment.invoiceAddress ?? null,
    },
    settlement: {
      settled: settlement?.settled ?? false,
      invoice_status: settlement?.invoice ?? null,
      payment_status: settlement?.payment ?? null,
      at: settlement?.at ?? null,
    },
    not_judged_by_the_chain: humanOnlyClauses(),
  };
}

/**
 * Verify a receipt from scratch: fetch both frames, re-run the same checks the
 * CLI and the page run, and compare what the chain says with what the receipt
 * claims. `fetchFrame(outpoint)` supplies the bytes; nothing else is trusted.
 */
export async function verifyReceipt(receipt, { fetchFrame, providerArgs, expectedPaymentHash }) {
  const reasons = [];
  if (receipt?.schema !== RECEIPT_SCHEMA) reasons.push(`not a receipt: ${receipt?.schema ?? "(no schema)"}`);

  let sheet = null;
  let check = null;
  try {
    const frame = await fetchFrame(receipt.sheet.outpoint);
    sheet = verifySheetRecord(frame.frame, {
      providerArgs,
      paymentHash: receipt.payment?.payment_hash,
    });
  } catch (error) {
    return { ok: false, reasons: [...reasons, `sheet could not be read: ${String(error.message).slice(0, 160)}`] };
  }
  if (!sheet.ok) reasons.push(...sheet.reasons.map((r) => `sheet: ${r}`));
  if (sheet.digest !== receipt.sheet.digest) reasons.push("the anchored sheet digest differs from the receipt");
  if (sheetDigest(sheet.terms) !== receipt.sheet.digest) reasons.push("the sheet terms do not hash to the receipt digest");
  if (JSON.stringify(sheet.terms) !== JSON.stringify(receipt.sheet.terms)) {
    reasons.push("the receipt's terms differ from the anchored terms");
  }
  const roles = (sheet.ratifications ?? []).map((r) => r.role).sort().join(",");
  if (roles !== "buyer,supplier") reasons.push("the anchored sheet is not signed by both parties");

  try {
    const frame = await fetchFrame(receipt.check.outpoint);
    check = verifyCheckRecord(frame.frame, {
      providerArgs,
      sheetDigest: sheet.digest,
      paymentHash: receipt.payment?.payment_hash,
    });
  } catch (error) {
    return { ok: false, reasons: [...reasons, `check could not be read: ${String(error.message).slice(0, 160)}`] };
  }
  if (!check.ok) reasons.push(...check.reasons.map((r) => `check: ${r}`));
  if (check.sheet_digest !== receipt.sheet.digest) reasons.push("the check was made against another sheet");
  if (check.payment_hash !== receipt.payment?.payment_hash) reasons.push("the check commits another payment");
  if (expectedPaymentHash && check.payment_hash !== expectedPaymentHash) {
    reasons.push("the check commits a payment other than the one expected");
  }
  if (String(check.claim?.amount_cents ?? "") !== String(receipt.check.claim?.amount_cents ?? "")) {
    reasons.push("the receipt's claim differs from the anchored claim");
  }
  if ((check.claim?.verdict ?? null) !== (receipt.check.verdict ?? null)) {
    reasons.push("the receipt's verdict differs from the anchored verdict");
  }
  if (receipt.settlement?.settled && (receipt.settlement.invoice_status !== "Paid" || receipt.settlement.payment_status !== "Success")) {
    reasons.push("the receipt claims settlement without a paid invoice and a successful payment");
  }

  return {
    ok: reasons.length === 0,
    reasons,
    sheet_digest: sheet.digest,
    verdict: check.claim?.verdict ?? null,
    due_date: check.claim?.due_date ?? null,
    amount_cents: check.claim?.amount_cents ?? 0,
    ratified_by: (sheet.ratifications ?? []).map((r) => r.role),
    payment_hash: check.payment_hash,
  };
}

/** A short, honest summary for a reader who will not open the JSON. */
export function summariseReceipt(receipt) {
  const verdict = receipt.check?.verdict ?? "unknown";
  const due = receipt.check?.claim?.due_date ?? "unknown";
  const cents = receipt.check?.claim?.amount_cents;
  const shannons = receipt.payment?.amount_shannons;
  const paid = shannons !== undefined && shannons !== null
    ? `${Number(shannons).toLocaleString("en-US")} shannons (${(Number(shannons) / 1e8).toLocaleString("en-US", { maximumFractionDigits: 2 })} CKB)`
    : "?";
  return [
    `Term sheet ${receipt.sheet?.terms?.reference ?? "(no reference)"} ratified by both parties.`,
    `Invoice ${receipt.check?.invoice?.invoice_date ?? "?"} for ${cents ? formatUsd(cents) : "?"} checked: ${verdict}, due ${due}.`,
    receipt.settlement?.settled
      ? `Paid ${paid} over Fiber (${receipt.settlement.invoice_status}/${receipt.settlement.payment_status}).`
      : "Not settled.",
  ].join(" ");
}
