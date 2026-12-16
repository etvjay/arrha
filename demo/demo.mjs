import fs from "node:fs";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { anchorFile, makeClient } from "./anchor-lib.mjs";
import {
  blake2b256,
  capsuleHash,
  publicKeyFromPrivate,
  signCapsule,
  verifyCapsule,
} from "./capsule-lib.mjs";
import { ccc } from "@ckb-ccc/core";

const FNN = "/root/.fiber/fnn-cli";
const PAYER = "http://127.0.0.1:21714"; // node1
const PAYEE = "http://127.0.0.1:21715"; // node2
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function fnn(url, args) {
  const out = execFileSync(FNN, ["-u", url, ...args, "-o", "json"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  return JSON.parse(out);
}

function paymentStatus(url, hash) {
  const res = fnn(url, ["payment", "list_payments"]);
  const list = res.payments ?? res;
  return list
    .filter((p) => p.payment_hash === hash)
    .map((p) => p.status)
    .join(",") || "none";
}

async function waitPayment(url, hash, want, timeoutMs = 90_000) {
  const start = Date.now();
  let last = "";
  while (Date.now() - start < timeoutMs) {
    last = paymentStatus(url, hash);
    if (last.includes(want)) return last;
    await sleep(1500);
  }
  throw new Error(`payment did not reach ${want}; last=${last}`);
}

// --- 1. Source document and deterministic "inference" result -------------
const source = fs.readFileSync(new URL("./source-clause.txt", import.meta.url), "utf8");
const result = {
  clause: "net_30",
  counterparty: "ACME Ltd",
  amount_due: 12500,
  currency: "USD",
  verdict: "payment_due_30_days",
  confidence: 0.94,
};
const resultText = JSON.stringify(result);
const prompt = "Does this clause require payment within 30 days of invoice?";

const sourceHash = blake2b256(Buffer.from(source));
const outputHash = blake2b256(Buffer.from(resultText));
const promptHash = blake2b256(Buffer.from(prompt));

// --- 2. Fiber hold invoice for this exact payment ------------------------
const preimage = ccc.hexFrom(crypto.randomBytes(32));
const paymentHash = blake2b256(preimage);

const invoice = fnn(PAYEE, [
  "invoice", "new_invoice",
  "--amount", "500000000",
  "--currency", "Fibd",
  "--payment-hash", paymentHash,
  "--description", "inference capsule",
  "--expiry", "900",
]);
const invoiceAddress = invoice.invoice_address;
console.log("invoice:", paymentHash.slice(0, 18), "hold, 5 CKB");

fnn(PAYER, ["payment", "send_payment", "--invoice", invoiceAddress]);
console.log("payer sent, status:", await waitPayment(PAYER, paymentHash, "Inflight"));

// --- 3. Provider builds and signs the capsule ----------------------------
const client = await makeClient();
const providerKey = fs.readFileSync(new URL("./provider.key", import.meta.url), "utf8").trim();
const signer = new ccc.SignerCkbPrivateKey(client, providerKey);
const providerAddress = await signer.getAddressObjSecp256k1();
const tip = await client.getTipHeader();

const unsigned = {
  schema: "inference-capsule/0",
  created_at: new Date().toISOString(),
  provider: {
    pubkey: publicKeyFromPrivate(providerKey),
    lock_args: providerAddress.script.args,
  },
  model: { id: "stub-rule-engine-v0", revision: "2026-12-14" },
  request: { prompt_hash: promptHash },
  sources: [
    {
      url: "file://source-clause.txt",
      content_hash: sourceHash,
      fetched_at: new Date().toISOString(),
    },
  ],
  anchor: {
    network: "ckb-devnet",
    block_number: Number(tip.number),
    block_hash: tip.hash,
  },
  output: { hash: outputHash, uri: "file://result.json", summary: result },
  payment: { rail: "fiber", payment_hash: paymentHash, amount_shannons: "500000000" },
  attestation: { type: "provider-signature", quote_hash: null },
};

const capsule = signCapsule(unsigned, providerKey);
const capsuleBytes = Buffer.from(JSON.stringify(capsule), "utf8");
fs.writeFileSync(new URL("./capsule.json", import.meta.url), capsuleBytes);
console.log("capsule hash:", capsuleHash(capsule));

// --- 4. Anchor it on CKB devnet and read it back -------------------------
const anchor = await anchorFile(new URL("./capsule.json", import.meta.url));
console.log("anchored tx:", anchor.txHash);
console.log("cell outpoint:", anchor.outpoint);

const chainCapsule = JSON.parse(Buffer.from(anchor.dataHex.slice(2), "hex").toString("utf8"));
const onChainCheck = verifyCapsule(chainCapsule, {
  payment_hash: paymentHash,
  output_hash: outputHash,
  source_hash: sourceHash,
});
console.log("on-chain capsule hash:", capsuleHash(chainCapsule));
console.log("verify (anchored):", onChainCheck.ok ? "OK" : `FAIL ${onChainCheck.reasons.join("; ")}`);

// --- 5. Tamper with the result; verification must fail -------------------
const tampered = JSON.parse(JSON.stringify(chainCapsule));
tampered.output.summary.amount_due = 999999;
const tamperedCheck = verifyCapsule(tampered, { payment_hash: paymentHash });
console.log("verify (tampered):", tamperedCheck.ok ? "UNEXPECTED OK" : `rejected: ${tamperedCheck.reasons.join("; ")}`);

// --- 6. Release payment only after verification --------------------------
if (!onChainCheck.ok) throw new Error("refusing to settle: capsule failed verification");
fnn(PAYEE, ["invoice", "settle_invoice", "--payment-hash", paymentHash, "--payment-preimage", preimage]);
console.log("settled; payer status:", await waitPayment(PAYER, paymentHash, "Success"));

fs.writeFileSync(
  new URL("./demo-result.json", import.meta.url),
  JSON.stringify(
    {
      payment_hash: paymentHash,
      anchor_tx: anchor.txHash,
      outpoint: anchor.outpoint,
      capsule_hash: capsuleHash(chainCapsule),
      anchored_verify: onChainCheck.ok,
      tampered_verify: tamperedCheck.ok,
      settled: true,
    },
    null,
    2,
  ),
);
console.log("demo-result.json written");
