import fs from "node:fs";
import { ccc } from "@ckb-ccc/core";
import { makeClient } from "./anchor-lib.mjs";
import { capsuleFrame } from "./capsule-lib.mjs";

const CODE_HASH = "0x92afd00dca722c7bd572eb3674da6a32bdf9a68c8bbafd4388df44f228293ee5";
const CODE_DEP = {
  outPoint: {
    txHash: "0x87a068e41e8e3ed9fadfbd30f626cad9bc47beef6559996754c4b66800c3f614",
    index: 0,
  },
  depType: "code",
};
const FEE = 200_000n;

const client = await makeClient();
const key = fs.readFileSync(new URL("./provider.key", import.meta.url), "utf8").trim();
const signer = new ccc.SignerCkbPrivateKey(client, key);
const address = await signer.getAddressObjSecp256k1();
const lock = address.script;

const capsule = JSON.parse(fs.readFileSync(new URL("./capsule.json", import.meta.url), "utf8"));
const frame = capsuleFrame(capsule);

// Swap the committed payment hash in the header; the body and signature stay.
const headerSwapped = Buffer.from(frame);
headerSwapped[9] ^= 0xff;
console.log(
  "payment hash in header:",
  ccc.hexFrom(frame.subarray(9, 41)).slice(0, 12),
  "->",
  ccc.hexFrom(headerSwapped.subarray(9, 41)).slice(0, 12),
);

const cells = [];
for await (const cell of client.findCells(
  { script: lock, scriptType: "lock", scriptSearchMode: "exact" },
  "asc",
  10,
)) {
  if (cell.cellOutput.type) continue;
  if (Number(cell.cellOutput.capacity / 100_000_000n) > 10_000) continue;
  cells.push(cell);
}
cells.sort((a, b) => (b.cellOutput.capacity > a.cellOutput.capacity ? 1 : -1));
const funding = cells.find(
  (c) => Number(c.cellOutput.capacity / 100_000_000n) >= frame.length + 200,
);
if (!funding) throw new Error(`no funding cell fits ${frame.length} bytes`);

const type = ccc.Script.from({
  codeHash: CODE_HASH,
  hashType: "data2",
  args: lock.args,
});

const tx = ccc.Transaction.from({
  inputs: [{ previousOutput: funding.outPoint }],
  cellDeps: [ccc.CellDep.from(CODE_DEP)],
  outputs: [
    {
      capacity: funding.cellOutput.capacity - FEE,
      lock,
      type,
    },
  ],
  outputsData: [ccc.hexFrom(headerSwapped)],
});
const signed = await signer.signTransaction(tx);

let rejected = false;
let reason = "";
try {
  const txHash = await client.sendTransaction(signed);
  await client.waitTransaction(txHash, 0, 60_000);
  reason = `accepted as ${txHash} (unexpected)`;
} catch (err) {
  rejected = true;
  reason = (err?.message ?? String(err)).split("\n")[0];
}
console.log("header swap rejected:", rejected);
console.log("rejection:", reason);

fs.writeFileSync(
  new URL("./header-tamper-result.json", import.meta.url),
  JSON.stringify({ rejected, reason }, null, 2),
);
