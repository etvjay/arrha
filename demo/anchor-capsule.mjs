import fs from "node:fs";
import { ccc } from "@ckb-ccc/core";
import { makeClient } from "./anchor-lib.mjs";
import { capsuleDigest, capsuleFrame, capsuleHash, parseCapsuleFrame } from "./capsule-lib.mjs";

const CODE_HASH = "0x92afd00dca722c7bd572eb3674da6a32bdf9a68c8bbafd4388df44f228293ee5";
const CODE_OUTPOINT = {
  txHash: "0x87a068e41e8e3ed9fadfbd30f626cad9bc47beef6559996754c4b66800c3f614",
  index: 0,
};
const FEE = 200_000n;

function tamper(buf) {
  const out = Buffer.from(buf);
  const marker = out.indexOf(Buffer.from('"summary"', "utf8"));
  if (marker < 0) throw new Error("no summary field to tamper with");
  const digit = out.indexOf(0x31, marker); // first '1' after the marker
  if (digit < 0) throw new Error("no digit to tamper with");
  out[digit] = 0x39; // 1 -> 9
  return out;
}

async function buildTx(client, signer, lock, data, type, cells) {
  const cell = cells.find(
    (c) => Number(c.cellOutput.capacity / 100_000_000n) >= data.length + 200,
  );
  if (!cell) throw new Error(`no funding cell fits ${data.length} bytes; deposit more CKB`);

  const tx = ccc.Transaction.from({
    inputs: [{ previousOutput: cell.outPoint }],
    cellDeps: [
      ccc.CellDep.from({
        outPoint: ccc.OutPoint.from(CODE_OUTPOINT),
        depType: "code",
      }),
    ],
    outputs: [
      {
        capacity: cell.cellOutput.capacity - FEE,
        lock,
        type,
      },
    ],
    outputsData: [ccc.hexFrom(data)],
  });
  return { tx, cell };
}

async function liveCells(client, lock) {
  const cells = [];
  for await (const cell of client.findCells(
    { script: lock, scriptType: "lock", scriptSearchMode: "exact" },
    "asc",
    10,
  )) {
    // Never use a cell that carries a type script or looks like a code cell:
    // the deployed verifier lives at a 126k CKB outpoint under a different lock
    // here, but a funding cell must stay plain so anchoring cannot burn code.
    if (cell.cellOutput.type) continue;
    if (Number(cell.cellOutput.capacity / 100_000_000n) > 10_000) continue;
    if (cell.outPoint.txHash === CODE_OUTPOINT.txHash) continue;
    cells.push(cell);
  }
  cells.sort((a, b) => (b.cellOutput.capacity > a.cellOutput.capacity ? 1 : -1));
  return cells;
}

const client = await makeClient();
const key = fs.readFileSync(new URL("./provider.key", import.meta.url), "utf8").trim();
const signer = new ccc.SignerCkbPrivateKey(client, key);
const address = await signer.getAddressObjSecp256k1();
const lock = address.script;

const capsule = JSON.parse(fs.readFileSync(new URL("./capsule.json", import.meta.url), "utf8"));
const localDigest = capsuleDigest(capsule);
if (localDigest !== capsule.signature.digest) {
  throw new Error(`capsule digest mismatch: ${localDigest} vs ${capsule.signature.digest}`);
}

const type = ccc.Script.from({
  codeHash: CODE_HASH,
  hashType: "data2",
  args: lock.args,
});

const valid = capsuleFrame(capsule);
console.log("frame bytes:", valid.length, "type args:", lock.args);

let cells = await liveCells(client, lock);
const { tx } = await buildTx(client, signer, lock, valid, type, cells);
const signed = await signer.signTransaction(tx);
const txHash = await client.sendTransaction(signed);
await client.waitTransaction(txHash, 0, 60_000);
const outpoint = ccc.OutPoint.from({ txHash, index: 0 });
const live = await client.getCellLive(outpoint, true);
const chainData = Buffer.from(live.outputData.slice(2), "hex");
console.log("anchored tx:", txHash);
const chainType = live.cellOutput.type ? ccc.Script.from(live.cellOutput.type) : null;
console.log("cell type:", chainType?.codeHash, chainType?.hashType, chainType?.args);
console.log("provider matches type args:", chainType?.args === lock.args);
console.log("chain data matches frame:", chainData.equals(valid));

const parsed = parseCapsuleFrame(chainData);
const back = { body_len: parsed.body.length, total: chainData.length };
console.log("frame on chain:", back);
console.log(
  "body hash matches capsule:",
  capsuleHash(JSON.parse(parsed.body)) === capsuleHash(capsule),
);

// A tampered frame must be rejected by the type script at mempool time.
cells = await liveCells(client, lock);
const bad = tamper(valid);
const built = await buildTx(client, signer, lock, bad, type, cells);
const badSigned = await signer.signTransaction(built.tx);
let rejected = false;
let reason = "";
try {
  const badTxHash = await client.sendTransaction(badSigned);
  await client.waitTransaction(badTxHash, 0, 60_000);
  reason = `accepted as ${badTxHash} (unexpected)`;
} catch (err) {
  rejected = true;
  reason = (err?.message ?? String(err)).split("\n")[0];
}
console.log("tampered frame rejected:", rejected);
console.log("rejection:", reason);

fs.writeFileSync(
  new URL("./anchor-result.json", import.meta.url),
  JSON.stringify(
    {
      tx_hash: txHash,
      outpoint: outpoint.toString(),
      frame_bytes: valid.length,
      body_len: back.bodyLen,
      type_code_hash: CODE_HASH,
      type_hash_type: "data2",
      provider_lock_args: lock.args,
      tampered_rejected: rejected,
      tampered_reason: reason,
    },
    null,
    2,
  ),
);
