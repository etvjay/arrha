// The term sheet is the object both parties read and ratify, and the object the
// invoice check is measured against. It is deliberately small: every field here
// is either checked by the chain (amount, dates, terms days) or printed in plain
// language for a human to read. Anything the chain cannot check is marked in
// `human_only` so the receipt never implies more than it proves.
import { blake2b256, canonicalize } from "./capsule.mjs";

export const TERMS_SCHEMA = "settlement-terms/1";
export const MAX_TERMS_DAYS = 365;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;

/** Reasons that make a sheet unusable. Codes are stable; the page maps them. */
export const TERM_ERRORS = {
  schema_unknown: "the sheet does not declare a supported schema",
  currency_unsupported: "only USD term sheets are supported",
  reference_missing: "the sheet needs a reference the buyer can quote back",
  party_missing: "both a buyer and a supplier must be named",
  parties_identical: "buyer and supplier cannot be the same party",
  amount_invalid: "the amount must be a positive number of cents",
  amount_rule_unknown: "the amount rule must be exactly or up_to",
  due_rule_unknown: "the due date rule is not one this build checks",
  due_days_out_of_range: "payment terms must be between 0 and 365 days",
  due_date_invalid: "an explicit due date must be a real date, YYYY-MM-DD",
  discount_window_invalid: "the discount window must fall inside the payment terms",
  delivery_condition_missing: "the sheet must state the delivery condition",
  late_fee_invalid: "the late fee rule is not one this build understands",
  as_of_date_invalid: "the sheet must record the date it was compiled",
  source_text_missing: "the sheet must commit the text it was compiled from",
};

export function isoDays(iso) {
  if (!ISO_DATE.test(String(iso ?? ""))) return null;
  const [y, m, d] = String(iso).split("-").map(Number);
  const ms = Date.UTC(y, m - 1, d);
  if (Number.isNaN(ms)) return null;
  // Reject 2026-02-31 style input: the round trip must be identical.
  if (new Date(ms).toISOString().slice(0, 10) !== iso) return null;
  return Math.floor(ms / DAY_MS);
}

export function isoFromDays(days) {
  return new Date(days * DAY_MS).toISOString().slice(0, 10);
}

export function addDays(iso, days) {
  const base = isoDays(iso);
  if (base === null) return null;
  return isoFromDays(base + days);
}

function isPositiveInt(value) {
  return Number.isInteger(value) && value > 0;
}

/**
 * Validate a compiled sheet. Returns every reason, not only the first, because
 * a clarification round should ask about all of the gaps at once.
 */
export function validateTerms(terms) {
  const errors = [];
  const push = (code, field) => errors.push({ code, field, message: TERM_ERRORS[code] });

  if (!terms || typeof terms !== "object") {
    push("schema_unknown", "schema");
    return { ok: false, errors };
  }
  if (terms.schema !== TERMS_SCHEMA) push("schema_unknown", "schema");
  if (terms.currency !== "USD") push("currency_unsupported", "currency");

  if (typeof terms.reference !== "string" || terms.reference.trim().length === 0) {
    push("reference_missing", "reference");
  } else if (terms.reference.length > 64) {
    push("reference_missing", "reference");
  }

  const buyer = terms.parties?.buyer?.name?.trim();
  const supplier = terms.parties?.supplier?.name?.trim();
  if (!buyer || !supplier) push("party_missing", "parties");
  else if (buyer.toLowerCase() === supplier.toLowerCase()) push("parties_identical", "parties");

  const amount = terms.amount;
  if (!amount || !isPositiveInt(amount.cents)) push("amount_invalid", "amount.cents");
  if (!amount || (amount.rule !== "exactly" && amount.rule !== "up_to")) {
    push("amount_rule_unknown", "amount.rule");
  }

  const due = terms.due ?? {};
  if (due.rule === "net_days" || due.rule === "discount_window") {
    if (!Number.isInteger(due.days) || due.days < 0 || due.days > MAX_TERMS_DAYS) {
      push("due_days_out_of_range", "due.days");
    }
    if (due.rule === "discount_window") {
      const pctOk = typeof due.discount_pct === "number" && due.discount_pct > 0 && due.discount_pct < 100;
      const winOk = Number.isInteger(due.discount_days)
        && due.discount_days > 0
        && Number.isInteger(due.days)
        && due.discount_days < due.days;
      if (!pctOk || !winOk) push("discount_window_invalid", "due.discount_window");
    }
  } else if (due.rule === "explicit_date") {
    if (isoDays(due.date) === null) push("due_date_invalid", "due.date");
  } else {
    push("due_rule_unknown", "due.rule");
  }

  const condition = terms.delivery?.condition?.trim();
  if (!condition) push("delivery_condition_missing", "delivery.condition");

  const lateFee = terms.late_fee ?? { rule: "none" };
  if (lateFee.rule === "flat_cents") {
    if (!isPositiveInt(lateFee.cents)) push("late_fee_invalid", "late_fee.cents");
  } else if (lateFee.rule === "pct_per_month") {
    if (typeof lateFee.pct !== "number" || lateFee.pct < 0 || lateFee.pct > 10) {
      push("late_fee_invalid", "late_fee.pct");
    }
  } else if (lateFee.rule !== "none") {
    push("late_fee_invalid", "late_fee.rule");
  }

  if (isoDays(terms.as_of_date) === null) push("as_of_date_invalid", "as_of_date");

  const textHash = terms.source?.text_hash;
  if (typeof textHash !== "string" || !/^0x[0-9a-f]{64}$/.test(textHash)) {
    push("source_text_missing", "source.text_hash");
  }

  return { ok: errors.length === 0, errors };
}

/** Deterministic bytes both parties sign. Key order cannot change the digest. */
export function sheetDigest(terms) {
  return blake2b256(canonicalize(terms));
}

export function textHash(text) {
  return blake2b256(String(text ?? ""));
}

/**
 * The due date this sheet implies for an invoice raised on `invoiceDate`.
 * Returns terms days as well, because the check capsule must commit them and
 * the chain recomputes due = invoice + terms for every dated verdict.
 */
export function dueFor(terms, invoiceDate) {
  const invoiceDays = isoDays(invoiceDate);
  if (invoiceDays === null) return { ok: false, reason: "invoice_date_invalid" };
  const due = terms.due ?? {};
  if (due.rule === "net_days" || due.rule === "discount_window") {
    return { ok: true, due_date: isoFromDays(invoiceDays + due.days), terms_days: due.days };
  }
  if (due.rule === "explicit_date") {
    const dueDays = isoDays(due.date);
    const termsDays = dueDays - invoiceDays;
    if (termsDays < 0) return { ok: false, reason: "invoice_after_due_date" };
    if (termsDays > MAX_TERMS_DAYS) return { ok: false, reason: "due_days_out_of_range" };
    return { ok: true, due_date: due.date, terms_days: termsDays };
  }
  return { ok: false, reason: "due_rule_unknown" };
}

export function formatUsd(cents) {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  return `${sign}$${Math.floor(abs / 100).toLocaleString("en-US")}.${String(abs % 100).padStart(2, "0")}`;
}

export function describeDue(terms) {
  const due = terms.due ?? {};
  if (due.rule === "net_days") return `Net ${due.days} days from the invoice date.`;
  if (due.rule === "explicit_date") return `Due on ${due.date}.`;
  if (due.rule === "discount_window") {
    return `Net ${due.days} days, with ${due.discount_pct}% off if paid within ${due.discount_days} days.`;
  }
  return "Due date rule not recognised.";
}

export function describeAmount(terms) {
  const amount = terms.amount ?? {};
  if (amount.rule === "up_to") return `Up to ${formatUsd(amount.cents ?? 0)}`;
  return `Exactly ${formatUsd(amount.cents ?? 0)}`;
}

export function describeLateFee(terms) {
  const fee = terms.late_fee ?? { rule: "none" };
  if (fee.rule === "flat_cents") return `${formatUsd(fee.cents)} per month late.`;
  if (fee.rule === "pct_per_month") return `${fee.pct}% per month on the unpaid amount.`;
  return "No late fee.";
}

/**
 * The plain-language sheet. Fixed wording on purpose: two parties comparing
 * receipts must see the same sentences, and a screen reader or a diff can be
 * trusted only if the rendering is deterministic.
 */
export function renderSheet(terms, digest) {
  const lines = [
    `TERM SHEET ${terms.reference ?? "(no reference)"}`,
    ``,
    `Buyer: ${terms.parties?.buyer?.name ?? "(not named)"}`,
    `Supplier: ${terms.parties?.supplier?.name ?? "(not named)"}`,
    `Reference: ${terms.reference ?? "(none)"} dated ${terms.as_of_date ?? "(no date)"}`,
    ``,
    `Amount: ${describeAmount(terms)} ${terms.currency ?? ""}`.replace(/\s+$/, ""),
    `Payment: ${describeDue(terms)}`,
    `Late fee: ${describeLateFee(terms)}`,
    `Delivery: ${terms.delivery?.condition ?? "(not stated)"}`,
    ``,
    `Compiled from: ${terms.source?.compiler ?? "(unknown source)"}`,
    `Compiled text hash: ${terms.source?.text_hash ?? "(none)"}`,
    // The digest is deliberately not a field of the sheet: it covers the sheet,
    // so storing it inside would make the hash depend on itself.
    `Sheet digest: ${digest ?? "(not yet ratified)"}`,
  ];
  return lines.join("\n");
}

/** What the chain does not check, stated once so no surface can overclaim. */
export function humanOnlyClauses() {
  return [
    "Whether the work described in the delivery condition was actually done is judged by the parties, not the chain.",
    "The buyer and supplier keys are demo keys held in the browser; they prove agreement on these bytes, not legal identity.",
    "The amount and dates are enforced by the deployed verifier, but only for the sheet and checks anchored with it.",
  ];
}
