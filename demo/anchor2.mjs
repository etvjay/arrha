import fs from "node:fs";
import { ccc } from "@ckb-ccc/core";

const RPC_URL = process.env.CKB_RPC_URL ?? "http://127.0.0.1:8114";
const DEVNET_SECP = {
  txHash: "0xd4db254e9012470a7d7cb3035f164dc2c9968884005fe09a4072ce692c770818",
  index: 0,
};

const base = new ccc.ClientPublicTestnet({ url: RPC_URL });
const scripts = JSON.parse(JSON.stringify(base.scripts));
scripts[ccc.KnownScript.Secp256k1Blake160].cellDeps[0].cellDep.outPoint = DEVNET_SECP;

const client = new ccc.ClientPublicTestnet({ url: RPC_URL, scripts });
const key = fs.readFileSync(new URL("./provider.key", import.meta.url), "utf8").trim();
const signer = new ccc.SignerCkbPrivateKey(client, key);
const address = await signer.getAddressObjSecp256k1();
const lock = address.script;
console.log("address:", address.toString());

const cells = [];
for await (const cell of client.findCells({ script: lock, scriptType: "lock", scriptSearchMode: "exact" }, "asc", 5)) {
  cells.push(cell);
}
if (cells.length === 0) throw new Error("no live cells");
const cell = cells[0];
console.log("input:", cell.outPoint.txHash, cell.outPoint.index, "capacity", cell.cellOutput.capacity.toString());

const data = fs.readFileSync(process.argv[2] ?? new URL("./payload.json", import.meta.url));
const tx = ccc.Transaction.from({
  inputs: [{ previousOutput: cell.outPoint }],
  outputs: [{ capacity: cell.cellOutput.capacity - 100_000n, lock }],
  outputsData: [ccc.hexFrom(data)],
});

const signed = await signer.signTransaction(tx);
console.log("deps:", signed.cellDeps.map((d) => `${d.outPoint.txHash}:${d.outPoint.index}:${d.depType}`).join(" | "));
console.log("witness bytes:", (signed.witnesses[0].length - 2) / 2);

const hash = await client.sendTransaction(signed);
console.log("tx:", hash);
console.log("outpoint:", `${hash}00000000`);
