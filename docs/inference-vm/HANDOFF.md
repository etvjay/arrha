# Handoff — build the Inference VM toolkit and the product on top

For the next agent picking this up. Everything below was verified in this session on 2026-12-16
unless marked otherwise. Read `DESIGN.md`, `API.md`, `ECONOMICS.md`, `SUBMISSION.md` first.

## 1. Mission

Two deliverables, in this order of importance:

1. **A hosted product page** where a user pays per verified answer. This is mandatory for the
   hackathon and does not exist yet.
2. **The `inference-vm` toolkit** described in `API.md`: provider surface, consumer surface,
   verify surface, Fiber gate. Designed, not built.

Product-first framing is a hard rule: the product is the submission, the toolkit is the layer
underneath. See `SUBMISSION.md` section 7 for what not to say.

## 2. What already works (do not rebuild)

| Component | Location | Evidence |
|---|---|---|
| Capsule format v2 + signing/verification | `demo/capsule-lib.mjs` | sign/verify, frame round-trip, tamper detection |
| Devnet anchoring through the type script | `demo/anchor-capsule.mjs`, `demo/anchor-lib.mjs` | tx `0x8daf82f6…5d7bdbd`, 1321-byte cell, data hash `0xf5ce…ab32` |
| Fiber hold invoice → pay → verify → settle | `demo/demo.mjs` | payment `0x8c01…e345`, payer `Success`, invoice `Paid` |
| Type script | `script-starter/contracts/capsule-verify` | deployed, 7 tests, 6,901,498 cycles, 128 KB |
| On-chain rejections | `demo/anchor-capsule.mjs`, `demo/header-tamper.mjs`, `demo/rewrite-test.mjs` | body tamper → 10, header swap → 10, provider-signed rewrite → 11 |
| Environment | see section 3 | devnet + two Fiber nodes live |

Deployed verifier (devnet):

- code hash `0x92afd00dca722c7bd572eb3674da6a32bdf9a68c8bbafd4388df44f228293ee5`
- hash type `data2`, code cell `0x87a068e41e8e3ed9fadfbd30f626cad9bc47beef6559996754c4b66800c3f614:0`
- records in `script-starter/deployment/scripts.json`

Frame v2 layout, header offsets and error codes are in `DESIGN.md` section 4 and in
`script-starter/contracts/capsule-verify/README.md`. Treat them as frozen for 0.1.0.

## 3. Environment

| Thing | Value |
|---|---|
| Node / npm | v24.19.0 / 11.16.0 |
| Rust | 1.100.1 with `riscv64imac-unknown-none-elf` |
| offckb | 0.5.1 |
| CKB node | 0.208.0, devnet RPC `http://127.0.0.1:8114`, failed-tx proxy `:28114` |
| Fiber | fnn 0.10.1 in `/root/.fiber`; node1 RPC `:21714` (payer), node2 RPC `:21715` (payee) |
| Provider key | `/root/nervos/demo/provider.key` (devnet only), lock args `0xdfa85b0130547baae20e4ea3cda2e11967da6b7f` |
| Demo deps | `/root/nervos/demo/node_modules` symlinked to `../sandbox/node_modules` |
| CCC / Fiber SDK | `@ckb-ccc/core@1.25.0`, `@ckb-ccc/fiber@0.0.0-canary-20260505020844` |

Startup: `offckb node` for the chain, `offckb fiber start --nodes 2 --binary-path /root/.fiber/fnn`
for the nodes (they may already be running). If Fiber is down, restart before the payment demo.

## 4. Build order and acceptance criteria

### 4.1 Package skeleton

Create `packages/inference-vm/` exactly as laid out in `DESIGN.md` section 5. Lift logic from
`demo/capsule-lib.mjs` and `demo/anchor-lib.mjs` rather than rewriting it; they are proven.

Acceptance:

- `npm pack` produces a tarball; installing it in a clean temp dir and running
  `node -e "import('inference-vm').then(m=>console.log(Object.keys(m)))"` works.
- `index.d.ts` type-checks against the sample in `API.md` section 7 with `tsc --noEmit`.
- `node --test` passes, including: canonicalization stability, digest vector from
  `demo/capsule.json`, frame round-trip, header tamper, body tamper, wrong provider, truncated
  frame, expected-hash mismatches.

### 4.2 Fiber module

Wrap `@ckb-ccc/fiber`'s `FiberSDK`. Do not shell out to `fnn-cli` in the package.

Acceptance:

- `openHoldInvoice` returns an invoice whose `paymentHash` equals `blake2b256(preimage)` and whose
  address can be paid by node1.
- `settleOnVerified` settles only after a passing verification; with a fake Fiber client it must
  make zero settle calls on failure (unit test).
- `waitForPayment` resolves `Inflight` and `Success` and rejects on timeout with a typed error.

### 4.3 Chain module

`anchorCapsule` and `fetchFrame` with the devnet options as first-class configuration.

Acceptance:

- Anchors a v2 frame on devnet, reads it back, and `verifyFrame` passes.
- Refuses to use typed cells, the code cell, or a cell too small; error `INSUFFICIENT_CAPACITY`.
- Tampered frame sent to devnet is rejected with script code 10 (manual check is fine).

### 4.4 Docs

`README.md` (what it is, install, 5-line quickstart), `docs/provider.md`, `docs/consumer.md`,
`docs/contract.md` (code hash, header offsets, error codes), `CHANGELOG.md`.

Acceptance: a person who has not seen this repo can follow the quickstart on devnet without
asking a question. Test it by running the README commands verbatim from a clean shell.

### 4.5 Reference app (the mandatory deliverable)

One page: upload/paste clause + invoice, ask a question, show price, pay, show answer, show
capsule hash + CKB tx + header fields, and a verify panel where a tampered capsule is refused.
Backend bridges to the devnet RPC and the two Fiber nodes. Railway is connected in this
environment if hosting is needed.

Acceptance: happy path and refusal path both run in a browser; the refusal path shows the script
error code; nothing in the user path says "wallet" or "cell".

### 4.6 Real model call

Replace the stub behind the same interface. Use the AI allowance. Keep the stub as a fallback so
the demo survives a network failure. Record which model and revision in the capsule.

## 5. Pitfalls that already cost time

1. **Fiber payment hash is CKB blake2b, not sha256.** A sha256 hash makes `settle_invoice` fail
   with `Hash mismatch`. `@ckb-ccc/fiber` defaults to `ckb_hash`; keep it.
2. **Settling requires an `Inflight` payment.** Settling an open invoice returns
   `Invoice is still open`.
3. **`getInvoice` status lives at the top level** of the result, not inside `invoice`.
4. **A CKB cell stores ~1 byte per CKB.** A 1.3 KB frame needs > 1.4 KB capacity. Fund cells with
   margin and check before sending.
5. **Devnet needs the secp cell dep override** or lock validation fails with `-31`
   (`ERROR_PUBKEY_BLAKE160_HASH`). `demo/anchor-lib.mjs` shows the override.
6. **Hash before you hash.** Passing canonical JSON as a hex string silently hashes empty input.
   That bug made every capsule "verify" once. Only `0x…` strings are hex; everything else is UTF-8.
7. **Never spend the code cell.** Funding selection by capacity alone once spent the 128 KB code
   cell, bricking that deployment and making typed cells unspendable. Filter to plain cells under
   a capacity ceiling (`demo/anchor-capsule.mjs` does this).
8. **Deploy with an account separate from the anchoring key.** `offckb deploy` needs ~128k CKB
   free; the default devnet account works. The old code cell `0x9697…` and a 126k CKB typed cell
   from that mistake are dead weight on devnet; ignore them.
9. **`fnn-cli` amounts are decimal shannons**; hex is rejected. In the SDK, bigints are serialized
   correctly, so prefer the SDK.
10. **`@ckb-ccc/fiber` must be the canary tag.** The `latest` canary has a broken ESM `./utils`
    import. Pin exactly the version in section 3.
11. **`data2` code hashes are computed by the node from the deployed cell.** Read
    `deployment/scripts.json` after every deploy; do not assume the old hash carries over.

## 6. Commands

```bash
# contract
cd /root/nervos/script-starter && make build && make test
cd /root/nervos/script-starter && offckb deploy --network devnet \
  --target build/release/capsule-verify -y

# demo (needs devnet + fiber nodes)
cd /root/nervos/demo && node demo.mjs
cd /root/nervos/demo && node anchor-capsule.mjs
cd /root/nervos/demo && node header-tamper.mjs
cd /root/nervos/demo && node rewrite-test.mjs

# funding (devnet)
offckb deposit <address> 6000
```

## 7. Verification checklist before claiming done

- [ ] `make build && make test` in `script-starter`: 7 tests pass.
- [ ] `npm pack` install in a clean directory, quickstart runs verbatim.
- [ ] Devnet anchor + read-back + verify passes; tampered frame rejected with code 10.
- [ ] `settleOnVerified` makes no settle call on failure (unit test), and settles a real devnet
      hold invoice on success.
- [ ] Hosted page: happy path and refusal path, both observed in a browser.
- [ ] Mock disclosure table in the submission matches reality.
- [ ] No secrets in the repo: `provider.key` is devnet-only and must not be published.

## 8. Open decisions for the human

1. Publish to npm, or ship a tarball and a private repo link for judges? (Publishing needs their
   account; do not do it unasked.)
2. Devnet or testnet for the demo? Testnet is stronger but costs hours; if devnet, say so on the
   first slide.
3. Which model provider for the real call, and what does the AI allowance cover?
4. Hosting target and domain for the product page.
5. Team name and the vertical wording ("invoice and clause check" vs a narrower niche).

## 9. Guardrails

- Do not modify `demo/*.json` evidence files or `capsule-v1.json.bak`; they are the recorded proof.
- Do not change header offsets, digest composition or script error codes without a major version
  bump and a redeploy; contracts hardcode them.
- Do not deploy to mainnet.
- Do not claim TEE attestation or trustless inference anywhere.
- Keep the user-facing copy free of cell/capsule jargon; the receipt is the product.
