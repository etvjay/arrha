// The money side: the supplier holds an invoice on its own Fiber node, the payer
// pays into the hold, and the hold is settled only when the anchored check
// passes. The gate is a plain function so it can be tested without a node, and
// the CLI and any page call the same one.
import crypto from "node:crypto";
import { blake2b256 } from "./capsule.mjs";
import {
  CURRENCY,
  PAYER_RPC,
  SUPPLIER_RPC,
  createHoldInvoice,
  createRefundInvoice,
  invoiceStatus,
  paymentStatus,
  sendPayment,
  settleInvoice,
  waitForPayment,
} from "./fiber.mjs";

/**
 * The rail settles CKB, the agreement is in USD. This is an operator-set
 * constant, not a market rate, and every receipt that carries it says so.
 */
export const DEFAULT_CKB_PER_USD = 0.002;
const SHANNON = 100_000_000n;

export function fxRate(env = process.env) {
  const rate = Number(env.SETTLEMENT_CKB_PER_USD ?? DEFAULT_CKB_PER_USD);
  return {
    pair: "CKB/USD",
    ckb_per_usd: rate,
    source: "operator constant for this demo, not a market rate",
  };
}

export function shannonsForCents(cents, rate = fxRate()) {
  if (!Number.isFinite(rate.ckb_per_usd) || rate.ckb_per_usd <= 0) throw new Error("invalid CKB/USD rate");
  const ckb = (Number(cents) / 100) * rate.ckb_per_usd;
  return (BigInt(Math.round(ckb * 1e6)) * SHANNON) / 1_000_000n;
}

export function formatCkb(shannons) {
  const value = Number(BigInt(shannons)) / 1e8;
  return `${value.toFixed(8).replace(/0+$/, "").replace(/\.$/, "")} CKB`;
}

/** Open the supplier's hold. The preimage stays with the service until settle. */
export async function openSupplierHold({ terms, sessionId, expirySeconds = 900, rpc = SUPPLIER_RPC, rate = fxRate() }) {
  const preimage = "0x" + crypto.randomBytes(32).toString("hex");
  const paymentHash = blake2b256(preimage);
  const amountShannons = shannonsForCents(terms.amount.cents, rate);
  const hold = await createHoldInvoice({
    paymentHash,
    amountShannons,
    description: `settlement ${terms.reference} ${String(sessionId).slice(0, 8)}`,
    expirySeconds,
    rpc,
  });
  return {
    paymentHash,
    preimage,
    amountShannons: amountShannons.toString(),
    invoiceAddress: hold.invoiceAddress,
    currency: CURRENCY,
    payee: { role: "supplier", rpc },
    fx: rate,
    expiresAt: new Date(Date.now() + expirySeconds * 1000).toISOString(),
  };
}

/** Pay the hold from the payer node. The payment stops in flight, not settled. */
export async function payHold(payment, { timeoutMs = 90_000 } = {}) {
  await sendPayment(payment.invoiceAddress, { rpc: PAYER_RPC });
  const status = await waitForPayment({ paymentHash: payment.paymentHash, want: ["Inflight", "Success"], timeoutMs, rpc: PAYER_RPC });
  return status;
}

/**
 * The withheld part of a disputed check travels the other way: the payer issues
 * the invoice, the supplier pays it over the same channel, and the payer
 * settles it. An invoice can only be cancelled while it is open, so shrinking
 * the forward hold after the fact is not available to us.
 */
export async function openRefundHold({ cents, sessionId, expirySeconds = 900, rate = fxRate() }) {
  const preimage = "0x" + crypto.randomBytes(32).toString("hex");
  const paymentHash = blake2b256(preimage);
  const amountShannons = shannonsForCents(cents, rate);
  const hold = await createRefundInvoice({
    paymentHash,
    amountShannons,
    description: `withholding ${String(sessionId).slice(0, 8)}`,
    expirySeconds,
    rpc: PAYER_RPC,
  });
  return {
    paymentHash,
    preimage,
    amountShannons: amountShannons.toString(),
    invoiceAddress: hold.invoiceAddress,
    currency: CURRENCY,
    payee: { role: "payer", rpc: PAYER_RPC },
    fx: rate,
    expiresAt: new Date(Date.now() + expirySeconds * 1000).toISOString(),
  };
}

/** The supplier pays the payer's invoice, and the payer takes the money. */
export async function collectRefund(refund, { from = SUPPLIER_RPC, timeoutMs = 90_000 } = {}) {
  await sendPayment(refund.invoiceAddress, { rpc: from });
  await waitForPayment({ paymentHash: refund.paymentHash, want: ["Inflight", "Success"], timeoutMs, rpc: from });
  // "Inflight" means the payer saw it leave; only once the invoice is Received
  // does the money sit on the payer's node and become claimable.
  const paid = await waitForInvoice({ paymentHash: refund.paymentHash, rpc: PAYER_RPC, until: ["Received", "Paid"], timeoutMs });
  if (!["Received", "Paid"].includes(paid)) throw new Error(`the refund payment never reached the payer's node (last: ${paid})`);
  const status = await settleInvoice({ paymentHash: refund.paymentHash, preimage: refund.preimage, rpc: PAYER_RPC });
  const invoice = await invoiceStatus(refund.paymentHash, { rpc: PAYER_RPC }).catch(() => null);
  return { paid, settled: true, invoice: typeof invoice === "string" ? invoice : invoice?.status ?? null, settleResult: status };
}

export async function holdStatus(payment, { rpc = SUPPLIER_RPC } = {}) {
  const [invoice, payment_] = await Promise.all([
    invoiceStatus(payment.paymentHash, { rpc }).catch((error) => `error: ${error.message}`),
    paymentStatus(payment.paymentHash, { rpc: PAYER_RPC }).catch((error) => `error: ${error.message}`),
  ]);
  return { invoice, payment: payment_ };
}

async function waitForInvoice({ paymentHash, rpc, until, timeoutMs = 30_000, intervalMs = 1_000 }) {
  const started = Date.now();
  let last = "unknown";
  while (Date.now() - started < timeoutMs) {
    last = await invoiceStatus(paymentHash, { rpc }).catch((error) => `error: ${error.message}`);
    if (until.includes(last)) return last;
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
  return last;
}

export const GATE_REASONS = {
  sheet_not_verified: "the ratified sheet is not verified on chain",
  sheet_not_ratified: "the sheet is not signed by both parties",
  check_not_verified: "the invoice check is not verified on chain",
  check_for_other_sheet: "the check was made against a different sheet",
  check_not_due: "the receipt says the money moves only on a dated verdict",
  review_needed: "the receipt says a human must review this invoice first",
  payment_hash_mismatch: "the held payment is not the payment the check commits",
  payment_not_held: "the payment is not held in flight",
  payee_not_supplier: "the hold is not with the supplier node",
};

/**
 * Everything that must be true before the supplier's hold is settled. Pure, so
 * the same rule can be quoted in the docs and tested without a node.
 */
function isVerified(record) {
  // Callers pass a verification result, a wrapper with `verified`, or a
  // wrapper with `verification`; all three mean "the chain re-check passed".
  if (!record) return false;
  if (record.verified) return record.verified.ok === true;
  if (record.verification) return record.verification.ok === true;
  return record.ok === true;
}

export function settlementGate({ sheet, check, payment, supplier }) {
  const reasons = [];
  if (!isVerified(sheet)) reasons.push("sheet_not_verified");
  if (sheet?.ratified_by?.slice().sort().join(",") !== "buyer,supplier") reasons.push("sheet_not_ratified");
  if (!isVerified(check)) reasons.push("check_not_verified");
  if (check?.claim?.verdict_code === 4) reasons.push("review_needed");
  if (check?.sheet_digest && sheet?.digest && check.sheet_digest !== sheet.digest) reasons.push("check_for_other_sheet");
  const dated = [0, 1, 2];
  if (!dated.includes(Number(check?.claim?.verdict_code))) reasons.push("check_not_due");
  if (!payment?.paymentHash || payment.paymentHash !== check?.payment_hash) reasons.push("payment_hash_mismatch");
  if (payment?.status !== "Inflight") reasons.push("payment_not_held");
  if (supplier?.rpc && payment?.payee?.rpc && supplier.rpc !== payment.payee.rpc) reasons.push("payee_not_supplier");
  return {
    ok: reasons.length === 0,
    reasons: reasons.map((code) => ({ code, message: GATE_REASONS[code] })),
  };
}

/**
 * Settle the hold. Refuses to send the preimage unless the gate passed, so a
 * refusal leaves the money in flight for the expiry to return it.
 */
export async function settleHold({ gate, payment, rpc = SUPPLIER_RPC }) {
  if (!gate?.ok) {
    throw Object.assign(new Error("settlement refused: the gate did not pass"), {
      code: "GATE_BLOCKED",
      reasons: gate?.reasons ?? [],
    });
  }
  // Fiber reports a held payment on the payee as "Received"; the payer side
  // calls the same state "Inflight". Settling is only legal while it is held.
  const before = await invoiceStatus(payment.paymentHash, { rpc });
  if (before !== "Received" && before !== "Paid" && before !== "Inflight") {
    throw Object.assign(new Error(`invoice is ${before}, so it cannot be settled`), { code: "NOT_HELD", status: before });
  }
  const result = await settleInvoice({ paymentHash: payment.paymentHash, preimage: payment.preimage, rpc });
  // The payee flips the invoice to Paid once it has processed the revealed
  // preimage, which lands a moment after the payer reports Success.
  const invoice = await waitForInvoice({
    paymentHash: payment.paymentHash,
    rpc,
    until: ["Paid"],
    timeoutMs: 30_000,
  });
  const payer = await paymentStatus(payment.paymentHash, { rpc: PAYER_RPC });
  return { result, invoice, payer, settled: invoice === "Paid" && payer === "Success" };
}
