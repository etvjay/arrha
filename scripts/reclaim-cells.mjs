// Reclaim capacity from verifier cells we deployed and no longer use. A plain
// data cell has no type script, so its owner can spend it back; the two earlier
// testnet deployments (one built without the required target features, one that
// still faulted on a real frame) are dead weight otherwise.
//   node scripts/reclaim-cells.mjs <devnet|testnet> [min-ckb]
import fs from "node:fs";
import { createRequire } from "node:module";

const { ccc } = createRequire(new URL("../app/package.json", import.meta.url))("@ckb-ccc/core");

const NETWORKS = {
  devnet: {
    rpc: process.env.CKB_RPC_URL ?? "http://127.0.0.1:8114",
    secpCellDep: {
      txHash: "0xd4db254e9012470a7d7cb3035f164dc2c9968884005fe09a4072ce692c770818",
      index: 0,
    },
  },
  testnet: { rpc: process.env.CKB_RPC_URL ?? "https://testnet.ckb.dev/rpc", secpCellDep: null },
};

const networkName = process.argv[2] ?? "testnet";
const minCkb = BigInt(process.argv[3] ?? "50000");
const net = NETWORKS[networkName];
if (!net) throw new Error(`unknown network ${networkName}`);

const SHANNON = 100_000_000n;
const FEE = 1_000_000n;

const base = new ccc.ClientPublicTestnet({ url: net.rpc });
let client = base;
if (net.secpCellDep) {
  const scripts = JSON.parse(JSON.stringify(base.scripts));
  scripts[ccc.KnownScript.Secp256k1Blake160].cellDeps[0].cellDep.outPoint = net.secpCellDep;
  client = new ccc.ClientPublicTestnet({ url: net.rpc, scripts });
}

const signer = new ccc.SignerCkbPrivateKey(
  client,
  fs.readFileSync(new URL("../run/testnet-deploy.key", import.meta.url), "utf8").trim(),
);
const lock = (await signer.getAddressObjSecp256k1()).script;

const targets = [];
for await (const cell of client.findCells({ script: lock, scriptType: "lock", scriptSearchMode: "exact" }, "asc", 200)) {
  if (cell.cellOutput.capacity < minCkb * SHANNON) continue;
  if (cell.cellOutput.type) continue;
  targets.push(cell);
}
if (!targets.length) {
  console.log("nothing to reclaim");
  process.exit(0);
}

const total = targets.reduce((sum, c) => sum + c.cellOutput.capacity, 0n);
const tx = ccc.Transaction.from({
  inputs: targets.map((c) => ({ previousOutput: c.outPoint })),
  outputs: [{ capacity: total - FEE, lock }],
  outputsData: ["0x"],
});
const signed = await signer.signTransaction(tx);
const txHash = await client.sendTransaction(signed);
console.log(`reclaimed ${targets.length} cells (${total / SHANNON} CKB) in ${txHash}`);
await client.waitTransaction(txHash, 0, 240_000);
console.log("committed");
