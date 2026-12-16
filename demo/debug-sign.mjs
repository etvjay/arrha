import fs from "node:fs";
import { ccc } from "@ckb-ccc/core";

const client = new ccc.ClientPublicTestnet({ url: "http://127.0.0.1:8114" });
const key = fs.readFileSync(new URL("./provider.key", import.meta.url), "utf8").trim();
const signer = new ccc.SignerCkbPrivateKey(client, key);
const address = await signer.getAddressObjSecp256k1();
const lock = address.script;

const cells = [];
for await (const c of client.findCells({ script: lock, scriptType: "lock", scriptSearchMode: "exact" }, "asc", 5)) cells.push(c);
const cell = cells[0];

const tx = ccc.Transaction.from({
  cellDeps: [
    {
      outPoint: { txHash: "0xd4db254e9012470a7d7cb3035f164dc2c9968884005fe09a4072ce692c770818", index: 0 },
      depType: "depGroup",
    },
  ],
  inputs: [{ previousOutput: cell.outPoint }],
  outputs: [{ capacity: cell.cellOutput.capacity - 100000n, lock }],
  outputsData: ["0x1234"],
  witnesses: [ccc.WitnessArgs.from({ lock: ccc.hexFrom(new Uint8Array(65)) })],
});

const info = await tx.getSignHashInfo(lock, client);
console.log("message:", info.message);
console.log("position:", info.position);
console.log("tx hash:", tx.hash());
console.log("signer address args:", address.script.args);
console.log("input lock args:", cell.cellOutput.lock.args);
console.log("lock eq:", lock.eq(cell.cellOutput.lock));
const related = await signer.getRelatedScripts(tx);
console.log("related scripts:", related.map((r) => r.script.args));

const signed = await signer.signOnlyTransaction(tx);
console.log("witness json:", JSON.stringify(signed.witnesses[0]));
const w = signed.witnesses[0];
const sig = w.lock;
console.log("signature:", sig);
console.log("sig bytes:", (sig.length - 2) / 2);

// Verify locally: recover pubkey from the signature over the same message
const { secp256k1 } = await import("@noble/curves/secp256k1.js");
const sigBytes = Buffer.from(sig.slice(2), "hex");
const sigRS = Buffer.concat([sigBytes.subarray(1), sigBytes.subarray(0, 1)]);
const recovered = secp256k1.recoverPublicKey(sigRS, Buffer.from(info.message.slice(2), "hex"), { prehash: false, format: "recovered" });
console.log("recovered:", Buffer.from(recovered).toString("hex"));
console.log("signer pubkey:", (await signer.getPublicKey()).slice(2));
console.log("lock args:", lock.args);
