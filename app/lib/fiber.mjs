// Thin bridge to the two local Fiber nodes through fnn-cli.
// The product backend runs next to the nodes; amount handling stays in
// decimal shannons because that is what fnn-cli accepts.
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);

const FNN_BIN = process.env.FNN_BIN ?? "/root/.fiber/fnn-cli";
export const PAYER_RPC = process.env.FIBER_PAYER_RPC ?? "http://127.0.0.1:21714";
export const PAYEE_RPC = process.env.FIBER_PAYEE_RPC ?? "http://127.0.0.1:21715";
export const CURRENCY = process.env.FIBER_CURRENCY ?? "Fibd";

async function cli(url, args) {
  try {
    const { stdout } = await run(FNN_BIN, ["-u", url, ...args, "-o", "json"], {
      timeout: 20_000,
      maxBuffer: 8 * 1024 * 1024,
    });
    return JSON.parse(stdout);
  } catch (error) {
    const detail = (error.stderr || error.stdout || error.message || "").trim();
    throw new Error(`fiber ${args[0]} ${args[1] ?? ""} failed: ${detail}`);
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function createHoldInvoice({ paymentHash, amountShannons, description, expirySeconds = 900 }) {
  const result = await cli(PAYEE_RPC, [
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

export async function sendPayment(invoiceAddress) {
  const result = await cli(PAYER_RPC, ["payment", "send_payment", "--invoice", invoiceAddress]);
  return result;
}

export async function paymentStatus(paymentHash) {
  const result = await cli(PAYER_RPC, ["payment", "get_payment", "--payment-hash", paymentHash]);
  return result.status;
}

export async function invoiceStatus(paymentHash) {
  const result = await cli(PAYEE_RPC, ["invoice", "get_invoice", "--payment-hash", paymentHash]);
  return result.status;
}

export async function settleInvoice({ paymentHash, preimage }) {
  return cli(PAYEE_RPC, [
    "invoice", "settle_invoice",
    "--payment-hash", paymentHash,
    "--payment-preimage", preimage,
  ]);
}

export async function waitForPayment({ paymentHash, want = ["Inflight", "Success"], timeoutMs = 90_000, intervalMs = 1_500 }) {
  const start = Date.now();
  let last = "unknown";
  while (Date.now() - start < timeoutMs) {
    try {
      last = await paymentStatus(paymentHash);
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
  return { payee: await probe(PAYEE_RPC), payer: await probe(PAYER_RPC) };
}
