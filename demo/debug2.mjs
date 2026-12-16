import fs from "node:fs";
import { ccc } from "@ckb-ccc/core";
import { secp256k1 } from "@noble/curves/secp256k1.js";

const client = new ccc.ClientPublicTestnet({ url: "http://127.0.0.1:8114" });
const key = fs.readFileSync(new URL("./provider.key", import.meta.url), "utf8").trim();
const signer = new ccc.SignerCkbPrivateKey(client, key);
const address = await signer.getAddressObjSecp256k1();
const lock = address.script;
const cells = [];
for await (const c of client.findCells({ script: lock, scriptType: "lock", scriptSearchMode: "exact" }, "asc", 5)) cells.push(c);
const cell = cells[0];

const tx = ccc.Transaction.from({
  inputs: [{ previousOutput: cell.outPoint }],
  outputs: [{ capacity: cell.cellOutput.capacity - 100000n, lock }],
  outputsData: ["0x1234"],
});

const prepared = await signer.prepareTransaction(tx);
console.log("prepared deps:", prepared.cellDeps.map(d => `${d.outPoint.txHash}:${d.outPoint.index}:${d.depType}`).join(" | "));
console.log("prepared witness0:", typeof prepared.witnesses[0] === "string" ? prepared.witnesses[0] : "object");
prepared.cellDeps = [{ outPoint: { txHash: "0xd4db254e9012470a7d7cb3035f164dc2c9968884005fe09a4072ce692c770818", index: 0 }, depType: "depGroup" }];
const info = await prepared.getSignHashInfo(lock, client);
console.log("message:", info.message);
const signed = await signer.signOnlyTransaction(prepared);
const w = signed.witnesses[0];
const whex = typeof w === "string" ? w : w.toBytes ? ccc.hexFrom(w.toBytes()) : String(w);
console.log("signed witness:", whex);
const sig = whex.slice(whex.length - 130);
console.log("sig:", sig);
const sigBytes = Buffer.from(sig, "hex");
const rs = Buffer.concat([sigBytes.subarray(1), sigBytes.subarray(0, 1)]);
const rec = secp256k1.recoverPublicKey(rs, Buffer.from(info.message.slice(2), "hex"), { prehash: false, format: "recovered" });
console.log("recovered:", Buffer.from(rec).toString("hex"));
console.log("pubkey:  ", (await signer.getPublicKey()).slice(2));
