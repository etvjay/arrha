import fs from "node:fs";
import { ccc } from "@ckb-ccc/core";

const RPC_URL = process.env.CKB_RPC_URL ?? "http://127.0.0.1:8114";
// Devnet secp256k1_blake160_sighash_all dep group from `offckb system-scripts`
const SECP_DEP = {
  outPoint: {
    txHash: "0xd4db254e9012470a7d7cb3035f164dc2c9968884005fe09a4072ce692c770818",
    index: 0,
  },
  depType: "depGroup",
};

const key = fs.readFileSync(new URL("./provider.key", import.meta.url), "utf8").trim();
const client = new ccc.ClientPublicTestnet({ url: RPC_URL });
const signer = new ccc.SignerCkbPrivateKey(client, key);

const address = await signer.getAddressObjSecp256k1();
const lock = address.script;
console.log("provider address:", address.toString());

const cells = [];
for await (const cell of client.findCells(
  { script: lock, scriptType: "lock", scriptSearchMode: "exact" },
  "asc",
  5,
)) {
  cells.push(cell);
}
if (cells.length === 0) throw new Error("no live cells for provider address");
const cell = cells[0];
console.log("funding cell:", cell.outPoint.txHash, cell.outPoint.index, "capacity", cell.cellOutput.capacity.toString());

const data = fs.readFileSync(process.argv[2] ?? new URL("./payload.json", import.meta.url));
const capacity = cell.cellOutput.capacity;
const fee = 100_000n; // 0.001 CKB, well above devnet minimum and below the max fee rate

const tx = ccc.Transaction.from({
  cellDeps: [SECP_DEP],
  inputs: [{ previousOutput: cell.outPoint }],
  outputs: [
    {
      capacity: capacity - fee,
      lock,
    },
  ],
  outputsData: [ccc.hexFrom(data)],
  witnesses: [ccc.WitnessArgs.from({ lock: ccc.hexFrom(new Uint8Array(65)) })],
});

const signed = await signer.signOnlyTransaction(tx);
const hash = await client.sendTransaction(signed);

console.log("deployed tx:", hash);
console.log("cell outpoint:", `${hash}00000000`);
console.log("data bytes:", data.length, "fee shannons:", fee.toString());
