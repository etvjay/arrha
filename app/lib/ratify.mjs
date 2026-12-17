// Ratification: the buyer and the supplier each sign the sheet digest, so the
// anchored record can show two signatures over the same bytes. This proves
// agreement on these terms, not legal identity: the demo keys live on this
// machine and the receipt says which key signed.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { ccc } from "@ckb-ccc/core";
import { secp256k1 } from "@noble/curves/secp256k1.js";
import { blake160, canonicalize, publicKeyFromPrivate } from "./capsule.mjs";
import { sheetDigest, validateTerms } from "./terms.mjs";

export const RATIFIER_ROLES = ["buyer", "supplier"];
const ALG = "secp256k1-blake2b256-sheet-v1";

function keyDir() {
  return process.env.SETTLEMENT_KEY_DIR ?? new URL("../data/keys/", import.meta.url).pathname;
}

function keyFile(role) {
  if (!RATIFIER_ROLES.includes(role)) throw new Error(`unknown ratifier role: ${role}`);
  return path.join(keyDir(), `${role}.key`);
}

/** Create the demo key on first use. The file never leaves this machine. */
export function loadOrCreateKey(role) {
  const file = keyFile(role);
  if (fs.existsSync(file)) {
    const existing = fs.readFileSync(file, "utf8").trim();
    if (/^[0-9a-f]{64}$/.test(existing)) return existing;
  }
  fs.mkdirSync(keyDir(), { recursive: true, mode: 0o700 });
  const created = crypto.randomBytes(32).toString("hex");
  fs.writeFileSync(file, `${created}\n`, { mode: 0o600 });
  return created;
}

export function readKey(role) {
  const file = keyFile(role);
  if (!fs.existsSync(file)) return null;
  return fs.readFileSync(file, "utf8").trim();
}

export function keyIdentity(role, privateKeyHex) {
  const publicKey = publicKeyFromPrivate(privateKeyHex);
  return { role, public_key: publicKey, lock_args: blake160(publicKey) };
}

function digestBytes(digestHex) {
  return Buffer.from(String(digestHex).replace(/^0x/, ""), "hex");
}

/** Sign the sheet digest. Same recovered form the verifier already handles. */
export function signSheet(digestHex, privateKeyHex, role) {
  const key = Buffer.from(String(privateKeyHex).replace(/^0x/, ""), "hex");
  const sig = secp256k1.sign(digestBytes(digestHex), key, { format: "recovered", prehash: false });
  const identity = keyIdentity(role, privateKeyHex);
  return {
    role,
    alg: ALG,
    public_key: identity.public_key,
    lock_args: identity.lock_args,
    digest: digestHex,
    value: ccc.hexFrom(Buffer.concat([sig.subarray(1), sig.subarray(0, 1)])),
    signed_at: new Date().toISOString(),
  };
}

/**
 * Assemble a ratification from a signature produced elsewhere, typically in the
 * browser that holds the key. The private key never reaches this process; the
 * recovered public key is what proves the signature came from it.
 */
export function ratificationFromSignature({ role, digest, publicKey, signature, signedAt }) {
  if (!RATIFIER_ROLES.includes(role)) throw new Error(`unknown ratifier role: ${role}`);
  const pub = String(publicKey ?? "").replace(/^0x/, "").toLowerCase();
  if (!/^(02|03)[0-9a-f]{64}$/.test(pub)) throw new Error("public key must be a compressed secp256k1 key");
  const sig = String(signature ?? "").replace(/^0x/, "").toLowerCase();
  if (!/^[0-9a-f]{130}$/.test(sig)) throw new Error("signature must be 65 bytes of hex (r, s, recovery id)");
  return {
    role,
    alg: ALG,
    public_key: ccc.hexFrom(Buffer.from(pub, "hex")),
    lock_args: blake160(ccc.hexFrom(Buffer.from(pub, "hex"))),
    digest,
    value: `0x${sig}`,
    signed_at: signedAt ?? new Date().toISOString(),
  };
}

export function verifySignature(ratification) {
  const reasons = [];
  if (!ratification || typeof ratification !== "object") return { ok: false, reasons: ["missing ratification"] };
  if (ratification.alg !== ALG) reasons.push(`unsupported signature algorithm: ${ratification.alg ?? "(none)"}`);
  const raw = Buffer.from(String(ratification.value ?? "").replace(/^0x/, ""), "hex");
  if (raw.length !== 65) reasons.push(`signature must be 65 bytes, got ${raw.length}`);
  if (ratification.public_key && blake160(ratification.public_key) !== ratification.lock_args) {
    reasons.push("lock args do not match the public key");
  }
  if (reasons.length) return { ok: false, reasons };
  try {
    const recovered = secp256k1.recoverPublicKey(
      Buffer.concat([raw.subarray(64), raw.subarray(0, 64)]),
      digestBytes(ratification.digest),
      { prehash: false, format: "recovered" },
    );
    if (ccc.hexFrom(recovered) !== ratification.public_key) reasons.push("signature does not recover to the stated key");
  } catch (error) {
    reasons.push(`signature could not be recovered: ${String(error.message).slice(0, 120)}`);
  }
  return { ok: reasons.length === 0, reasons };
}

/**
 * Both parties must sign the same digest, and that digest must be the digest of
 * the sheet in hand. `expected` lets a caller pin the lock args it expects.
 */
export function verifyRatification(terms, ratifications, expected = {}) {
  const reasons = [];
  const digest = sheetDigest(terms);
  const sheetCheck = validateTerms(terms);
  if (!sheetCheck.ok) reasons.push(...sheetCheck.errors.map((e) => `${e.code}: ${e.message}`));

  const list = Array.isArray(ratifications) ? ratifications : [];
  const byRole = new Map();
  for (const ratification of list) {
    const check = verifySignature(ratification);
    if (!check.ok) {
      reasons.push(...check.reasons.map((r) => `${ratification?.role ?? "unknown"}: ${r}`));
      continue;
    }
    if (ratification.digest !== digest) {
      reasons.push(`${ratification.role} signed a different sheet digest`);
      continue;
    }
    if (byRole.has(ratification.role)) reasons.push(`${ratification.role} signed more than once`);
    byRole.set(ratification.role, ratification);
  }

  for (const role of RATIFIER_ROLES) {
    if (!byRole.has(role)) reasons.push(`the ${role} has not ratified this sheet`);
    else if (expected[role] && byRole.get(role).lock_args !== expected[role]) {
      reasons.push(`the ${role} signature is not from the expected key`);
    }
  }
  const roles = [...byRole.values()];
  if (roles.length === 2 && roles[0].lock_args === roles[1].lock_args) {
    reasons.push("the same key signed as both parties");
  }

  return { ok: reasons.length === 0, reasons, digest, ratified_by: roles.map((r) => r.role) };
}

/** Canonical bytes of the ratification block, so the receipt can hash it. */
export function ratificationBytes(ratifications) {
  const sorted = [...(ratifications ?? [])].sort((a, b) => String(a.role).localeCompare(String(b.role)));
  return Buffer.from(canonicalize(sorted), "utf8");
}

/** Convenience for the CLI and the demo: sign as both demo parties. */
export function ratifyBoth(terms) {
  const digest = sheetDigest(terms);
  return RATIFIER_ROLES.map((role) => signSheet(digest, loadOrCreateKey(role), role));
}

export { keyDir };
