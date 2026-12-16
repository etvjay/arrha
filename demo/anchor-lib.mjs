import fs from "node:fs";
import { ccc } from "@ckb-ccc/core";

const RPC_URL = process.env.CKB_RPC_URL ?? "http://127.0.0.1:8114";
const DEVNET_SECP = {
  txHash: "0xd4db254e9012470a7d7cb3035f164dc2c9968884005fe09a4072ce692c770818",
  index: 0,
};

export async function makeClient() {
  const base = new ccc.ClientPublicTestnet({ url: RPC_URL });
  const scripts = JSON.parse(JSON.stringify(base.scripts));
  scripts[ccc.KnownScript.Secp256k1Blake160].cellDeps[0].cellDep.outPoint = DEVNET_SECP;
  return new ccc.ClientPublicTestnet({ url: RPC_URL, scripts });
}

export async function anchorFile(path, { keyPath = new URL("./provider.key", import.meta.url), fee = 100_000n } = {}) {
  const client = await makeClient();
  const key = fs.readFileSync(keyPath, "utf8").trim();
  const signer = new ccc.SignerCkbPrivateKey(client, key);
  const address = await signer.getAddressObjSecp256k1();
  const lock = address.script;

  const cells = [];
  for await (const cell of client.findCells(
    { script: lock, scriptType: "lock", scriptSearchMode: "exact" },
    "asc",
    5,
  )) {
    cells.push(cell);
  }
  if (cells.length === 0) throw new Error(`no live cells for ${address}; run offckb deposit`);
  cells.sort((a, b) => (b.cellOutput.capacity > a.cellOutput.capacity ? 1 : -1));
  const cell = cells[0];

  const data = fs.readFileSync(path);
  const usableBytes = Number(cell.cellOutput.capacity / 100_000_000n);
  if (data.length + 100 > usableBytes) {
    throw new Error(`capsule ${data.length}B does not fit in a ${usableBytes}B cell; deposit more CKB`);
  }

  const tx = ccc.Transaction.from({
    inputs: [{ previousOutput: cell.outPoint }],
    outputs: [{ capacity: cell.cellOutput.capacity - fee, lock }],
    outputsData: [ccc.hexFrom(data)],
  });

  const signed = await signer.signTransaction(tx);
  const txHash = await client.sendTransaction(signed);
  await client.waitTransaction(txHash, 0, 60_000);

  const outpoint = { txHash, index: 0 };
  const live = await client.getCellLive(outpoint, true);
  return {
    txHash,
    outpoint: `${txHash}00000000`,
    address: address.toString(),
    dataHex: live.outputData,
    cell: live,
  };
}
