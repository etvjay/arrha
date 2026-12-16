# Inference VM — API reference (design target)

TypeScript surfaces the package must expose. Signatures are the contract for the build; names may
change only before 0.1.0 ships.

```ts
type Hex = `0x${string}`;
type Currency = "Fibb" | "Fibt" | "Fibd";
```

## 1. Capsule types

```ts
export interface CapsuleSource {
  /** Raw bytes that were read. Their blake2b256 becomes the header source hash. */
  bytes: Uint8Array;
  /** Optional provenance hint stored in the JSON body only. */
  url?: string;
  /** ISO timestamp of retrieval, body only. */
  fetchedAt?: string;
}

export interface CapsuleAnswer {
  /** Raw answer bytes. Their blake2b256 becomes the header output hash. */
  bytes: Uint8Array;
  /** Where the full answer lives, body only. */
  uri?: string;
  /** Structured summary a consumer can render, body only. */
  summary: unknown;
}

export interface BuildCapsuleInput {
  request: { prompt: string | Uint8Array };
  source: CapsuleSource;
  answer: CapsuleAnswer;
  model: { id: string; revision: string };
  provider: { pubkey: Hex; lockArgs: Hex };
  payment: { paymentHash: Hex; amountShannons: bigint | string };
  anchor: { blockNumber: bigint; blockHash: Hex };
  attestation?: { type: "provider-signature"; quoteHash?: null };
}

export interface CapsuleBody {
  schema: "inference-capsule/0";
  created_at: string;
  provider: { pubkey: Hex; lock_args: Hex };
  model: { id: string; revision: string };
  request: { prompt_hash: Hex };
  sources: { url?: string; content_hash: Hex; fetched_at?: string }[];
  anchor: { network: string; block_number: number; block_hash: Hex };
  output: { hash: Hex; uri?: string; summary: unknown };
  payment: { rail: "fiber"; payment_hash: Hex; amount_shannons: string };
  attestation: { type: "provider-signature"; quote_hash: null };
}

export interface SignedCapsule extends CapsuleBody {
  signature: {
    alg: "secp256k1-blake2b256-v2";
    public_key: Hex;
    digest: Hex;
    value: Hex; // 65 bytes, r || s || recid
  };
}
```

## 2. Encode / decode

```ts
export interface FrameHeader {
  version: 2;
  bodyLength: number;
  paymentHash: Hex;
  sourceHash: Hex;
  outputHash: Hex;
  anchorBlock: bigint;
  body: string;          // canonical JSON
  signature: Uint8Array; // 65 bytes
}

/** Canonical JSON with recursively sorted keys and no whitespace. */
export function canonicalize(value: unknown): string;

export function blake2b256(data: Uint8Array | Hex | string): Hex;
export function blake160(hex: Hex): Hex;

/** header || body || signature */
export function encodeFrame(capsule: SignedCapsule): Uint8Array;
export function decodeFrame(frame: Uint8Array): FrameHeader;

/** The digest the provider signs: blake2b256(header || body). */
export function frameDigest(capsule: SignedCapsule): Hex;
```

## 3. Provider surface

```ts
export function buildCapsule(input: BuildCapsuleInput): CapsuleBody;
export function signCapsule(body: CapsuleBody, privateKey: Hex): SignedCapsule;

export interface AnchorOptions {
  client: import("@ckb-ccc/core").Client;
  signer: import("@ckb-ccc/core").Signer;
  typeScript: import("@ckb-ccc/core").ScriptLike; // { codeHash, hashType, args }
  codeDep: import("@ckb-ccc/core").CellDepLike;
  fee?: bigint;       // default 200_000 shannons
  funding?: import("@ckb-ccc/core").Cell[]; // override cell selection
}

export interface AnchorResult {
  txHash: Hex;
  outpoint: string;   // "0x<tx>:<index>"
  capacity: bigint;
}

export function anchorCapsule(
  frame: Uint8Array,
  options: AnchorOptions,
): Promise<AnchorResult>;
```

`anchorCapsule` must select funding cells that are plain (no type script) and smaller than a
configured ceiling, never the code cell, and must refuse a frame larger than the chosen cell's
capacity minus overhead.

## 4. Fiber surface

```ts
export interface FiberEndpoint { endpoint: string; timeout?: number }

export interface HoldInvoice {
  invoiceAddress: string;
  paymentHash: Hex;
  /** Keep off the wire until settlement. */
  preimage: Hex;
}

export function openHoldInvoice(
  fiber: FiberEndpoint,
  params: {
    amount: bigint | string;      // shannons
    currency: Currency;           // "Fibd" on devnet
    description?: string;
    expirySeconds?: number;       // default 900
  },
): Promise<HoldInvoice>;

export function payInvoice(
  fiber: FiberEndpoint,
  params: { invoiceAddress: string; maxFeeAmount?: bigint },
): Promise<{ paymentHash: Hex }>;

export type PaymentStatus = "Created" | "Inflight" | "Success" | "Failed";

export function waitForPayment(
  fiber: FiberEndpoint,
  params: { paymentHash: Hex; want: PaymentStatus[]; timeoutMs?: number },
): Promise<{ status: PaymentStatus }>;

export function invoiceStatus(
  fiber: FiberEndpoint,
  paymentHash: Hex,
): Promise<"Open" | "Cancelled" | "Expired" | "Received" | "Paid">;

export function settleInvoice(
  fiber: FiberEndpoint,
  params: { paymentHash: Hex; preimage: Hex },
): Promise<void>;
```

Implementation note: wrap `@ckb-ccc/fiber`'s `FiberSDK` (`newInvoice`, `getInvoice`,
`settleInvoice`, `sendPayment`, `getPayment`). `newInvoice` requires a preimage and defaults to
`hashAlgorithm: "ckb_hash"`, which is the same blake2b used on-chain. Do not re-implement the RPC.

## 5. Consumer surface

```ts
export interface VerifyExpectation {
  paymentHash?: Hex;
  sourceHash?: Hex;
  outputHash?: Hex;
  providerArgs?: Hex; // 20-byte lock args the capsule must satisfy
}

export interface VerifyResult {
  ok: boolean;
  reasons: string[];
  header: FrameHeader;
  capsule?: SignedCapsule; // when the body parses
  digest: Hex;
}

export function verifyFrame(
  frame: Uint8Array,
  expected?: VerifyExpectation,
): VerifyResult;

export interface FetchOptions {
  client: import("@ckb-ccc/core").Client;
  outpoint: string;
}

export function fetchFrame(options: FetchOptions): Promise<Uint8Array>;

export interface SettleOnVerifiedParams {
  fiber: FiberEndpoint;
  frame: Uint8Array;
  paymentHash: Hex;
  preimage: Hex;
  expected?: Omit<VerifyExpectation, "paymentHash">;
  /** Only for tests and dispute tooling. Default false. */
  settleAnyway?: boolean;
}

export interface Receipt {
  paymentHash: Hex;
  capsuleDigest: Hex;
  outputHash: Hex;
  sourceHash: Hex;
  anchorBlock: bigint;
  settled: true;
  txHash?: Hex;
}

export function settleOnVerified(
  params: SettleOnVerifiedParams,
): Promise<Receipt>;
```

`settleOnVerified` order of operations is fixed:

1. decode the frame and recompute the digest;
2. recover the signer and compare to `expected.providerArgs` when provided;
3. compare header `paymentHash` to the invoice hash (always), plus any other expectations;
4. only then settle;
5. return a receipt; on any failure throw `InferenceVmError` and do not touch the invoice.

## 6. Errors

```ts
export type InferenceVmErrorCode =
  | "FRAME_INVALID"
  | "BODY_INVALID"
  | "DIGEST_MISMATCH"
  | "SIGNATURE_INVALID"
  | "PROVIDER_MISMATCH"
  | "PAYMENT_HASH_MISMATCH"
  | "SOURCE_HASH_MISMATCH"
  | "OUTPUT_HASH_MISMATCH"
  | "PAYMENT_NOT_INFLIGHT"
  | "SETTLE_FAILED"
  | "INSUFFICIENT_CAPACITY"
  | "CELL_NOT_FOUND";

export class InferenceVmError extends Error {
  code: InferenceVmErrorCode;
  details?: Record<string, unknown>;
}
```

Script exit codes are documented separately (`1, 5-13`) because they surface from the node, not
from the library.

## 7. Minimal usage

Provider:

```js
import { buildCapsule, signCapsule, encodeFrame, anchorCapsule, openHoldInvoice } from "inference-vm";

const invoice = await openHoldInvoice(fiber, { amount: 500_000_000n, currency: "Fibd" });
const body = buildCapsule({ request, source, answer, model, provider, payment: { paymentHash: invoice.paymentHash, amountShannons: 500_000_000n }, anchor });
const capsule = signCapsule(body, providerKey);
const frame = encodeFrame(capsule);
const { outpoint } = await anchorCapsule(frame, { client, signer, typeScript, codeDep });
```

Consumer:

```js
import { fetchFrame, settleOnVerified } from "inference-vm";

const frame = await fetchFrame({ client, outpoint });
const receipt = await settleOnVerified({
  fiber,
  frame,
  paymentHash: invoice.paymentHash,
  preimage,
  expected: { providerArgs: providerLockArgs },
});
```
