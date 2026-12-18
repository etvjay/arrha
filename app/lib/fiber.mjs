// Thin bridge to the two local Fiber nodes through fnn-cli.
// The product backend runs next to the nodes; amount handling stays in
// decimal shannons because that is what fnn-cli accepts.
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { network } from "./network.mjs";

const run = promisify(execFile);

const FNN_BIN = process.env.FNN_BIN ?? "/root/.fiber/fnn-cli";
export const PAYER_RPC = network.fiber.payer;
export const PAYEE_RPC = network.fiber.payee;
// The supplier runs on its own node so the money is paid to the party that is
// owed it, not to the provider that wrote the receipt.
export const SUPPLIER_RPC = network.fiber.supplier;
export const CURRENCY = network.currency;

async function cli(url, args, { raw = false } = {}) {
  try {
    const extra = raw ? ["-o", "json", "--raw-data"] : ["-o", "json"];
    const { stdout } = await run(FNN_BIN, ["-u", url, ...args, ...extra], {
      timeout: 20_000,
      maxBuffer: 8 * 1024 * 1024,
    });
    const payload = JSON.parse(stdout);
    // --raw-data returns the JSON-RPC envelope; the pretty printer unwraps it and
    // drops fields such as the invoice status, so reads use the envelope.
    return raw ? (payload.result ?? payload) : payload;
  } catch (error) {
    const detail = (error.stderr || error.stdout || error.message || "").trim();
    throw new Error(`fiber ${args[0]} ${args[1] ?? ""} failed: ${detail}`);
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function createHoldInvoice({ paymentHash, amountShannons, description, expirySeconds = 900, rpc = PAYEE_RPC }) {
  const result = await cli(rpc, [
    "invoice", "new_invoice",
    "--amount", amountShannons.toString(),
    "--currency", CURRENCY,
    "--payment-hash", paymentHash,
    "--description", description,
    "--expiry", String(expirySeconds),
  ]);
  const address = result.invoice_address;
  const returned = result.invoice?.data?.payment_hash;
  if (!address) throw new Error("fiber returned no invoice address");
  if (returned !== paymentHash) {
    throw new Error(`fiber invoice hash mismatch: ${returned} vs ${paymentHash}`);
  }
  return { invoiceAddress: address, paymentHash };
}

export async function sendPayment(invoiceAddress, { rpc = PAYER_RPC } = {}) {
  const result = await cli(rpc, ["payment", "send_payment", "--invoice", invoiceAddress]);
  return result;
}

// An invoice can only be cancelled while it is Open, so a withholding decided
// after the payer has paid cannot shrink that hold. The withheld part travels
// the other way instead: the payer issues an invoice and the supplier pays it
// back over the same channel.
export async function createRefundInvoice({ paymentHash, amountShannons, description, expirySeconds = 900, rpc = PAYER_RPC }) {
  return createHoldInvoice({ paymentHash, amountShannons, description, expirySeconds, rpc });
}

export async function paymentStatus(paymentHash, { rpc = PAYER_RPC } = {}) {
  const result = await cli(rpc, ["payment", "get_payment", "--payment-hash", paymentHash], { raw: true });
  return result.status;
}

export async function invoiceStatus(paymentHash, { rpc = PAYEE_RPC } = {}) {
  const result = await cli(rpc, ["invoice", "get_invoice", "--payment-hash", paymentHash], { raw: true });
  return result.status;
}

export async function settleInvoice({ paymentHash, preimage, rpc = PAYEE_RPC }) {
  return cli(rpc, [
    "invoice", "settle_invoice",
    "--payment-hash", paymentHash,
    "--payment-preimage", preimage,
  ]);
}

export async function waitForPayment({ paymentHash, want = ["Inflight", "Success"], timeoutMs = 90_000, intervalMs = 1_500, rpc = PAYER_RPC }) {
  const start = Date.now();
  let last = "unknown";
  while (Date.now() - start < timeoutMs) {
    try {
      last = await paymentStatus(paymentHash, { rpc });
    } catch (error) {
      last = `error: ${error.message}`;
    }
    if (want.includes(last)) return last;
    if (last === "Failed") throw new Error("payment failed before it could be held");
    await sleep(intervalMs);
  }
  throw new Error(`payment did not reach ${want.join(" or ")} within ${timeoutMs}ms (last: ${last})`);
}

export async function health() {
  const probe = async (url) => {
    try {
      await cli(url, ["invoice", "get_invoice", "--payment-hash", "0x" + "00".repeat(32)]);
      return { url, reachable: true };
    } catch (error) {
      // A reachable node answers with "not found" style errors, which still proves liveness.
      const message = error.message.toLowerCase();
      const reachable = !/econnrefused|timeout|enoent|failed to connect/i.test(message);
      return { url, reachable, detail: message.split("\n")[0].slice(0, 120) };
    }
  };
  return { payee: await probe(PAYEE_RPC), payer: await probe(PAYER_RPC), supplier: await probe(SUPPLIER_RPC) };
}
