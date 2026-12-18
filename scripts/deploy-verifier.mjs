// A deploy runs on the key that pays for it. The default is the deploy key; the
// provider key can pay instead when the deploy key is short (DEPLOY_KEY=<path>).
const keyFromEnv = () => new URL(process.env.DEPLOY_KEY ?? new URL("../run/testnet-deploy.key", import.meta.url).pathname, "file://");

// Deploy the verifier as a plain data cell: no type script, immutable, referenced
// with hash_type "data". offckb's own deployer double-counts earlier deployments
// on this key, so this builds the transaction directly.
//   node scripts/deploy-verifier.mjs <network> <path-to-binary>
import fs from "node:fs";
import { createRequire } from "node:module";

const { ccc } = createRequire(new URL("../app/package.json", import.meta.url))("@ckb-ccc/core");

const NETWORKS = {
  devnet: {
    rpc: process.env.CKB_RPC_URL ?? "http://127.0.0.1:8114",
    key: keyFromEnv(),
    secpCellDep: {
      txHash: "0xd4db254e9012470a7d7cb3035f164dc2c9968884005fe09a4072ce692c770818",
      index: 0,
    },
  },
  testnet: {
    rpc: process.env.CKB_RPC_URL ?? "https://testnet.ckb.dev/rpc",
    key: keyFromEnv(),
    secpCellDep: null,
  },
};

const networkName = process.argv[2] ?? "testnet";
const binaryPath = process.argv[3];
if (!binaryPath) {
  console.error("usage: node scripts/deploy-verifier.mjs <devnet|testnet> <binary>");
  process.exit(2);
}
const net = NETWORKS[networkName];
if (!net) throw new Error(`unknown network ${networkName}`);

const code = fs.readFileSync(binaryPath);
const SHANNON = 100_000_000n;
// A data cell must cover its own bytes plus the occupied size of the cell output
// (capacity field, lock script, data length). Asking the SDK keeps this exact
// instead of hard-coding an overhead that moves when the lock changes.
const codeLock = (await new ccc.SignerCkbPrivateKey(
  new ccc.ClientPublicTestnet({ url: net.rpc }),
  fs.readFileSync(net.key, "utf8").trim(),
).getAddressObjSecp256k1()).script;
const codeCapacity = (BigInt(ccc.CellOutput.from({ capacity: 0n, lock: codeLock }).occupiedSize) + BigInt(code.length)) * SHANNON;
const FEE = 1_000_000n;

const base = new ccc.ClientPublicTestnet({ url: net.rpc });
let client = base;
if (net.secpCellDep) {
  const scripts = JSON.parse(JSON.stringify(base.scripts));
  scripts[ccc.KnownScript.Secp256k1Blake160].cellDeps[0].cellDep.outPoint = net.secpCellDep;
  client = new ccc.ClientPublicTestnet({ url: net.rpc, scripts });
}

const signer = new ccc.SignerCkbPrivateKey(client, fs.readFileSync(net.key, "utf8").trim());
const lock = (await signer.getAddressObjSecp256k1()).script;

const cells = [];
for await (const cell of client.findCells({ script: lock, scriptType: "lock", scriptSearchMode: "exact" }, "asc", 200)) {
  const live = await client.getCellLive(cell.outPoint, true);
  if (!live || live.cellOutput.type || live.outputData !== "0x") continue;
  cells.push(live);
}
cells.sort((a, b) => (a.cellOutput.capacity > b.cellOutput.capacity ? -1 : 1));

const inputs = [];
let total = 0n;
for (const cell of cells) {
  if (total >= codeCapacity + FEE + 100n * SHANNON) break;
  inputs.push(cell);
  total += cell.cellOutput.capacity;
}
if (total < codeCapacity + FEE) {
  console.error(`need ${(codeCapacity + FEE) / SHANNON} CKB, have ${total / SHANNON} CKB in ${cells.length} spendable cells`);
  process.exit(1);
}

const outputs = [{ capacity: codeCapacity, lock }];
const outputsData = [ccc.hexFrom(code)];
const change = total - codeCapacity - FEE;
if (change >= 100n * SHANNON) {
  outputs.push({ capacity: change, lock });
  outputsData.push("0x");
}

const tx = ccc.Transaction.from({
  inputs: inputs.map((c) => ({ previousOutput: c.outPoint })),
  outputs,
  outputsData,
});
console.error(JSON.stringify({
  inputs: inputs.map((c) => ({ cap: String(c.cellOutput.capacity), data: c.outputData.slice(0, 6) })),
  total: String(total),
  outputs: outputs.map((o) => String(o.capacity)),
  codeCapacity: String(codeCapacity),
}));
const signed = await signer.signTransaction(tx);
console.error(JSON.stringify({
  signedInputs: signed.inputs.length,
  signedOutputs: signed.outputs.map((o) => String(o.capacity)),
  dataLens: signed.outputsData.map((d) => d.length),
  txBytes: ccc.hexFrom(ccc.Transaction.from(signed).toBytes?.() ?? "0x").length / 2,
}));
const txHash = await client.sendTransaction(signed);
console.log(JSON.stringify({
  network: networkName,
  txHash,
  outpoint: { txHash, index: 0 },
  bytes: code.length,
  capacityCkb: Number(codeCapacity / SHANNON),
  codeHash: ccc.hashCkb(code),
}, null, 2));
await client.waitTransaction(txHash, 0, 240_000);
console.log("committed");
