// Send testnet CKB from the deployer key to Fiber node wallets. The nodes need
// capacity in their default funding lock before they can open a channel, and the
// deployer key is the only funded key we hold.
//   node scripts/testnet-fund.mjs 0x<blake160>=5000 0x<blake160>=5000
import fs from "node:fs";
import { createRequire } from "node:module";

// The SDK lives in app/node_modules; this script runs from the repo root.
const { ccc } = createRequire(new URL("../app/package.json", import.meta.url))("@ckb-ccc/core");

const RPC = process.env.CKB_RPC_URL ?? "https://testnet.ckb.dev/rpc";
const KEY = process.env.DEPLOYER_KEY ?? new URL("../run/testnet-deploy.key", import.meta.url);
const SHANNON = 100_000_000n;
const FEE = 200_000n;

const targets = process.argv.slice(2).map((pair) => {
  const [args, ckb] = pair.split("=");
  return { args, capacity: BigInt(Math.round(Number(ckb))) * SHANNON };
});
if (!targets.length) {
  console.error("usage: node scripts/testnet-fund.mjs <args>=<ckb> ...");
  process.exit(2);
}

const client = new ccc.ClientPublicTestnet({ url: RPC });
const signer = new ccc.SignerCkbPrivateKey(client, fs.readFileSync(KEY, "utf8").trim());
const me = await signer.getAddressObjSecp256k1();
const lock = me.script;

const cells = [];
for await (const cell of client.findCells({ script: lock, scriptType: "lock", scriptSearchMode: "exact" }, "asc", 200)) {
  const live = await client.getCellLive(cell.outPoint, true);
  if (!live || live.cellOutput.type || live.outputData !== "0x") continue;
  cells.push(live);
}
cells.sort((a, b) => (a.cellOutput.capacity < b.cellOutput.capacity ? -1 : 1));

const need = targets.reduce((sum, t) => sum + t.capacity, FEE);
const inputs = [];
let total = 0n;
for (const cell of cells) {
  if (total >= need) break;
  inputs.push(cell);
  total += cell.cellOutput.capacity;
}
if (total < need) {
  console.error(`only ${total / SHANNON} CKB available in ${cells.length} cells, need ${need / SHANNON}`);
  process.exit(1);
}

const outputs = targets.map((t) => ({
  capacity: t.capacity,
  lock: ccc.Script.from({
    codeHash: "0x9bd7e06f3ecf4be0f2fcd2188b23f1b9fcc88e5d4b65a8637b17723bbda3cce8",
    hashType: "type",
    args: t.args,
  }),
}));
const change = total - need;
const outputsData = targets.map(() => "0x");
if (change >= 1n * SHANNON) {
  outputs.push({ capacity: change, lock });
  outputsData.push("0x");
}

const tx = ccc.Transaction.from({
  inputs: inputs.map((c) => ({ previousOutput: c.outPoint })),
  outputs,
  outputsData,
});
const signed = await signer.signTransaction(tx);
const txHash = await client.sendTransaction(signed);
console.log(`sent ${txHash}`);
for (const t of targets) console.log(`  ${t.args} <- ${t.capacity / SHANNON} CKB`);
await client.waitTransaction(txHash, 0, 180_000);
console.log("committed");
