import { ccc } from "@ckb-ccc/core";
import { secp256k1 } from "@noble/curves/secp256k1.js";

export function bytes(hex) {
  return Buffer.from(hex.replace(/^0x/, ""), "hex");
}

export function canonicalize(value) {
  if (Array.isArray(value)) return `[${value.map(canonicalize).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonicalize(value[k])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
}

export function blake2b256(data) {
  const input =
    typeof data !== "string"
      ? data
      : data.startsWith("0x")
        ? bytes(data)
        : Buffer.from(data, "utf8");
  return new ccc.HasherCkb().update(input).digest();
}

export function blake160(pubkeyHex) {
  return blake2b256(pubkeyHex).slice(0, 42);
}

export function publicKeyFromPrivate(privateKeyHex) {
  return ccc.hexFrom(secp256k1.getPublicKey(bytes(privateKeyHex), true));
}

export function capsuleBody(capsule) {
  const { signature, ...body } = capsule;
  return body;
}

// On-chain framing read by contracts/capsule-verify (version 2). The header
// carries the commitments a consuming contract needs at fixed offsets, and the
// provider signature covers header + body:
//
//   0   magic "ICAP"          4
//   4   version (2)           1
//   5   body_len (u32 le)     4
//   9   payment_hash         32
//   41  source_hash          32
//   73  output_hash          32
//   105 anchor_block (u64 le) 8
//   113 body                  body_len
//       signature 65 (r||s||recid)
export const CAPSULE_MAGIC = "ICAP";
export const CAPSULE_VERSION = 2;
export const CAPSULE_HEADER_LEN = 113;
export const CAPSULE_OFFSETS = {
  paymentHash: [9, 41],
  sourceHash: [41, 73],
  outputHash: [73, 105],
  anchorBlock: [105, 113],
};

function fixedHash(value, field) {
  const buf = bytes(value ?? "");
  if (buf.length !== 32) throw new Error(`${field} must be 32 bytes, got ${buf.length}`);
  return buf;
}

export function capsuleHeader(capsule) {
  const body = Buffer.from(canonicalize(capsuleBody(capsule)), "utf8");
  const header = Buffer.alloc(CAPSULE_HEADER_LEN);
  header.write(CAPSULE_MAGIC, 0, "utf8");
  header[4] = CAPSULE_VERSION;
  header.writeUInt32LE(body.length, 5);
  fixedHash(capsule.payment?.payment_hash, "payment_hash").copy(header, 9);
  fixedHash(capsule.sources?.[0]?.content_hash, "source_hash").copy(header, 41);
  fixedHash(capsule.output?.hash, "output_hash").copy(header, 73);
  header.writeBigUInt64LE(BigInt(capsule.anchor?.block_number ?? 0), 105);
  return { header, body };
}

/** What the provider signs: blake2b256(header || body). */
export function capsuleDigest(capsule) {
  const { header, body } = capsuleHeader(capsule);
  return blake2b256(Buffer.concat([header, body]));
}

export function capsuleFrame(capsule) {
  const { header, body } = capsuleHeader(capsule);
  const sig = bytes(capsule.signature.value);
  if (sig.length !== 65) throw new Error(`signature must be 65 bytes, got ${sig.length}`);
  return Buffer.concat([header, body, sig]);
}

export function parseCapsuleFrame(buf) {
  if (buf.length < CAPSULE_HEADER_LEN + 65) throw new Error("frame too short");
  if (buf.subarray(0, 4).toString("utf8") !== CAPSULE_MAGIC) throw new Error("bad magic");
  if (buf[4] !== CAPSULE_VERSION) throw new Error("bad version");
  const bodyLen = buf.readUInt32LE(5);
  if (buf.length !== CAPSULE_HEADER_LEN + bodyLen + 65) throw new Error("bad frame length");
  return {
    header: buf.subarray(0, CAPSULE_HEADER_LEN),
    body: buf.subarray(CAPSULE_HEADER_LEN, CAPSULE_HEADER_LEN + bodyLen).toString("utf8"),
    signature: buf.subarray(CAPSULE_HEADER_LEN + bodyLen),
    payment_hash: ccc.hexFrom(buf.subarray(9, 41)),
    source_hash: ccc.hexFrom(buf.subarray(41, 73)),
    output_hash: ccc.hexFrom(buf.subarray(73, 105)),
    anchor_block_number: buf.readBigUInt64LE(105),
  };
}

export function capsuleHash(capsule) {
  return blake2b256(canonicalize(capsuleBody(capsule)));
}

export function signCapsule(capsule, privateKeyHex) {
  const body = capsuleBody(capsule);
  const digest = capsuleDigest(body);
  const sig = secp256k1.sign(bytes(digest), bytes(privateKeyHex), {
    format: "recovered",
    prehash: false,
  });
  const signature = ccc.hexFrom(
    Buffer.concat([sig.subarray(1), sig.subarray(0, 1)]),
  );
  const publicKey = ccc.hexFrom(
    secp256k1.getPublicKey(bytes(privateKeyHex), true),
  );
  return {
    ...body,
    signature: {
      alg: "secp256k1-blake2b256-v2",
      public_key: publicKey,
      digest,
      value: signature,
    },
  };
}

export function verifyCapsule(capsule, expected = {}) {
  const reasons = [];
  const sig = capsule.signature;
  if (!sig) return { ok: false, reasons: ["missing signature"] };

  const digest = capsuleDigest(capsule);
  if (digest !== sig.digest) reasons.push("digest mismatch");
  if (blake160(sig.public_key) !== capsule.provider?.lock_args) {
    reasons.push("provider lock args mismatch");
  }

  const raw = bytes(sig.value);
  const recovered = secp256k1.recoverPublicKey(
    Buffer.concat([raw.subarray(64), raw.subarray(0, 64)]),
    bytes(digest),
    { prehash: false, format: "recovered" },
  );
  const recoveredHex = ccc.hexFrom(recovered);
  if (recoveredHex !== sig.public_key) reasons.push("signature does not recover to provider key");
  if (expected.payment_hash && capsule.payment?.payment_hash !== expected.payment_hash) {
    reasons.push("payment hash mismatch");
  }
  if (expected.output_hash && capsule.output?.hash !== expected.output_hash) {
    reasons.push("output hash mismatch");
  }
  if (expected.source_hash && capsule.sources?.[0]?.content_hash !== expected.source_hash) {
    reasons.push("source hash mismatch");
  }
  return { ok: reasons.length === 0, reasons, digest };
}
