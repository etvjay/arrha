// Provider pipeline: read the documents, build and sign a v3 capsule with the
// claim the answer makes, anchor it, then read it back from the chain and check
// the bytes and the claim that landed.
import { blake160, blake2b256, canonicalize, publicKeyFromPrivate } from "./lib/capsule.mjs";
import {
  capsule3Frame,
  capsule3Header,
  checkClaim,
  claimFromAnswer,
  parseCapsule3Frame,
  signCapsule3,
} from "./lib/capsule3.mjs";
import { secp256k1 } from "@noble/curves/secp256k1.js";
import { answerBytes, readDocuments } from "./lib/model.mjs";
import { anchorFrame, fetchFrame, makeClient, NETWORK, providerAddress, providerKey, tip } from "./lib/chain.mjs";

export function documentBundle({ clause, invoice }) {
  return Buffer.from(`CLAUSE\n---\n${clause.trim()}\n\nINVOICE\n---\n${invoice.trim()}\n`, "utf8");
}

export function buildCapsule({ clause, invoice, question, answer, paymentHash, amountShannons, blockNumber, blockHash, lockArgs, pubkey }) {
  const sourceBytes = documentBundle({ clause, invoice });
  const sourceHash = blake2b256(sourceBytes);
  const promptHash = blake2b256(Buffer.from(question, "utf8"));
  const outBytes = answerBytes(answer);
  const outputHash = blake2b256(outBytes);
  const claim = claimFromAnswer(answer, answer.generated_at);

  const unsigned = {
    schema: "inference-capsule/0",
    created_at: new Date().toISOString(),
    provider: { pubkey, lock_args: lockArgs },
    model: { id: answer.engine.id, revision: answer.engine.revision },
    request: { prompt_hash: promptHash },
    sources: [{
      url: "pasted:clause+invoice",
      content_hash: sourceHash,
      fetched_at: new Date().toISOString(),
    }],
    anchor: { network: NETWORK, block_number: Number(blockNumber), block_hash: blockHash },
    claim,
    output: { hash: outputHash, summary: answer },
    payment: { rail: "fiber", payment_hash: paymentHash, amount_shannons: String(amountShannons) },
    attestation: { type: "provider-signature", quote_hash: null },
  };

  const capsule = signCapsule3(unsigned, providerKey());
  const frame = Buffer.from(capsule3Frame(capsule));
  return { capsule, frame, answer, sourceHash, outputHash, promptHash, sourceBytes, claim };
}

export function verifyAnchoredFrame(frame, expected) {
  const reasons = [];
  let parsed;
  try {
    parsed = parseCapsule3Frame(frame);
  } catch (error) {
    return { ok: false, reasons: [`frame invalid: ${error.message}`], header: null, capsule: null, digest: null, claim: null };
  }

  let capsule;
  try {
    capsule = JSON.parse(parsed.body);
  } catch {
    reasons.push("body is not valid JSON");
  }
  if (!capsule) {
    return { ok: false, reasons, header: null, capsule: null, digest: null, claim: null };
  }

  // The signature lives after the body in the frame, not inside the JSON.
  // Recompute the canonical header from the body's own commitments, so the
  // claim the chain checked is the claim the reader sees.
  const { header, body } = capsule3Header(capsule);
  const digest = blake2b256(Buffer.concat([header, body]));
  if (!header.equals(parsed.header)) reasons.push("header is not the canonical commitment for this body");
  if (!body.equals(Buffer.from(parsed.body, "utf8"))) reasons.push("body is not canonical JSON");

  const committed = capsule.claim ?? {};
  const headerClaim = parsed.claim;
  const claimAgrees = Number(committed.invoice_days ?? 0) === headerClaim.invoice_days
    && Number(committed.terms_days ?? 0) === headerClaim.terms_days
    && Number(committed.due_days ?? 0) === headerClaim.due_days
    && Number(committed.as_of_days ?? 0) === headerClaim.as_of_days
    && String(committed.amount_cents ?? 0) === String(headerClaim.amount_cents)
    && Number(committed.verdict_code ?? 4) === headerClaim.verdict_code;
  if (!claimAgrees) reasons.push("the claim in the body differs from the claim in the header");

  const claimChecks = checkClaim(committed);
  reasons.push(...claimChecks.reasons);

  let recoveredHex = null;
  try {
    const raw = parsed.signature;
    const recovered = secp256k1.recoverPublicKey(
      Buffer.concat([raw.subarray(64), raw.subarray(0, 64)]),
      Buffer.from(digest.replace(/^0x/, ""), "hex"),
      { prehash: false, format: "recovered" },
    );
    recoveredHex = "0x" + Buffer.from(recovered).toString("hex");
  } catch {
    reasons.push("signature failed to recover");
  }

  if (recoveredHex) {
    if (capsule.provider?.pubkey?.toLowerCase() !== recoveredHex.toLowerCase()) {
      reasons.push("declared provider key is not the signer");
    }
    if (blake160(recoveredHex) !== capsule.provider?.lock_args) {
      reasons.push("signature does not recover to the provider identity");
    }
    if (expected.providerArgs && blake160(recoveredHex) !== expected.providerArgs) {
      reasons.push("provider identity does not match the deployed receipt script");
    }
  }

  if (parsed.payment_hash !== capsule.payment?.payment_hash) reasons.push("header payment hash differs from the body");
  if (parsed.source_hash !== capsule.sources?.[0]?.content_hash) reasons.push("header source hash differs from the body");
  if (parsed.output_hash !== capsule.output?.hash) reasons.push("header answer hash differs from the body");
  if (parsed.anchor_block_number !== BigInt(capsule.anchor?.block_number ?? 0)) {
    reasons.push("header block differs from the body");
  }
  if (expected.paymentHash && parsed.payment_hash !== expected.paymentHash) {
    reasons.push("payment hash mismatch");
  }
  if (expected.sourceHash && parsed.source_hash !== expected.sourceHash) reasons.push("source hash mismatch");
  if (expected.outputHash && parsed.output_hash !== expected.outputHash) reasons.push("answer hash mismatch");

  return {
    ok: reasons.length === 0,
    reasons,
    digest,
    claim: { ...headerClaim, ...claimChecks },
    header: {
      version: parsed.header[4],
      paymentHash: parsed.payment_hash,
      sourceHash: parsed.source_hash,
      outputHash: parsed.output_hash,
      anchorBlock: parsed.anchor_block_number.toString(),
      frameBytes: frame.length,
      bodyBytes: parsed.body.length,
    },
    capsule,
  };
}

export function receiptFrom({ capsule, frame, txHash, outpoint, verification }) {
  const { signature, ...body } = capsule;
  return {
    capsuleHash: blake2b256(canonicalize(body)),
    txHash,
    outpoint: { txHash: outpoint.txHash, index: outpoint.index },
    frameBytes: frame.length,
    bodyBytes: verification.header.bodyBytes,
    header: verification.header,
    digest: verification.digest,
    providerArgs: capsule.provider.lock_args,
    model: capsule.model,
    createdAt: capsule.created_at,
  };
}

export async function deliver(session) {
  const client = await makeClient();
  const { lock } = await providerAddress(client);
  const providerPubkey = publicKeyFromPrivate(providerKey());
  const head = await tip();
  const answer = await readDocuments({
    clause: session.input.clause,
    invoice: session.input.invoice,
    question: session.input.question,
  });

  const built = buildCapsule({
    clause: session.input.clause,
    invoice: session.input.invoice,
    question: session.input.question,
    answer,
    paymentHash: session.payment.paymentHash,
    amountShannons: session.payment.amountShannons,
    blockNumber: head.number,
    blockHash: head.hash,
    lockArgs: lock.args,
    pubkey: providerPubkey,
  });

  session.status = "working";
  session.answer = built.answer;
  session.frameHex = built.frame.toString("hex").replace(/^/, "0x");

  const anchored = await anchorFrame(built.frame);
  const onChain = await fetchFrame(anchored.outpoint);
  const verification = verifyAnchoredFrame(onChain.frame, {
    paymentHash: session.payment.paymentHash,
    sourceHash: built.sourceHash,
    outputHash: built.outputHash,
    providerArgs: lock.args,
  });

  session.anchor = anchored;
  session.verification = verification;
  session.receipt = receiptFrom({
    capsule: built.capsule,
    frame: onChain.frame,
    txHash: anchored.txHash,
    outpoint: anchored.outpoint,
    verification,
  });
  session.chainFrameMatchesLocal = onChain.frame.equals(built.frame);

  if (!verification.ok || !session.chainFrameMatchesLocal) {
    session.status = "failed";
    session.error = verification.ok
      ? "the record read back from the chain does not match the signed receipt"
      : `read-back verification failed: ${verification.reasons.join("; ")}`;
    return session;
  }

  session.status = "delivered";
  session.deliveredAt = new Date().toISOString();
  return session;
}
