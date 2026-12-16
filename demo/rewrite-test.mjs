import fs from "node:fs";
import { ccc } from "@ckb-ccc/core";
import { makeClient } from "./anchor-lib.mjs";
import { capsuleDigest, capsuleFrame, capsuleHash, parseCapsuleFrame, signCapsule } from "./capsule-lib.mjs";

const CODE_HASH = "0x92afd00dca722c7bd572eb3674da6a32bdf9a68c8bbafd4388df44f228293ee5";
const CODE_DEP = {
  outPoint: {
    txHash: "0x87a068e41e8e3ed9fadfbd30f626cad9bc47beef6559996754c4b66800c3f614",
    index: 0,
  },
  depType: "code",
};
const CAPSULE_OUTPOINT = {
  txHash: "0x8daf82f60ed310032a3ed5127030e9340c753f5817bafb2e4059149bec057dbd",
  index: 0,
};
const FEE = 200_000n;

const client = await makeClient();
const key = fs.readFileSync(new URL("./provider.key", import.meta.url), "utf8").trim();
const signer = new ccc.SignerCkbPrivateKey(client, key);
const address = await signer.getAddressObjSecp256k1();
const lock = address.script;

const capsule = JSON.parse(fs.readFileSync(new URL("./capsule.json", import.meta.url), "utf8"));
const outpoint = ccc.OutPoint.from(CAPSULE_OUTPOINT);
const live = await client.getCellLive(outpoint, true);
const onChain = Buffer.from(live.outputData.slice(2), "hex");
const onChainBody = JSON.parse(parseCapsuleFrame(onChain).body);

const rewritten = structuredClone(onChainBody);
rewritten.output.summary.amount_due = 999999;
rewritten.output.summary.verdict = "payment_due_never";
const resign = signCapsule(rewritten, key);
console.log("rewrite signed:", capsuleHash(resign) !== capsuleHash(capsule), "digest ok:", resign.signature.digest === capsuleDigest(resign));

const type = ccc.Script.from({
  codeHash: CODE_HASH,
  hashType: "data2",
  args: lock.args,
});

const tx = ccc.Transaction.from({
  inputs: [{ previousOutput: outpoint }],
  cellDeps: [ccc.CellDep.from(CODE_DEP)],
  outputs: [
    {
      capacity: live.cellOutput.capacity - FEE,
      lock,
      type,
    },
  ],
  outputsData: [ccc.hexFrom(capsuleFrame(resign))],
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
console.log("rewrite rejected:", rejected);
console.log("rejection:", reason);

fs.writeFileSync(
  new URL("./rewrite-result.json", import.meta.url),
  JSON.stringify(
    {
      capsule_outpoint: `${CAPSULE_OUTPOINT.txHash}00000000`,
      rewrite_capsule_hash: capsuleHash(resign),
      rejected,
      reason,
    },
    null,
    2,
  ),
);
