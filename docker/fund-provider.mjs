// Fund the provider address from a devnet genesis account.
// `offckb deposit` spends the miner account, whose only coins are cellbase
// rewards; on a devnet that is seconds old they are not mature, so the
// transfer fails with "Insufficient CKB". The genesis allocation accounts in
// offckb's account/keys file are spendable from block 0.
import fs from "node:fs";
import { ccc } from "@ckb-ccc/core";
import { makeClient } from "../lib/chain.mjs";

const [toAddress, amountCkb, keysFile] = process.argv.slice(2);
if (!toAddress || !amountCkb) {
  console.error("usage: fund-provider.mjs <address> <amountInCKB> [keysFile]");
  process.exit(2);
}

const DEVNET_KEYS = keysFile ?? "/usr/local/lib/node_modules/@offckb/cli/account/keys";
const FEE_RATE = 1000;
const client = await makeClient();
const to = await ccc.Address.fromString(toAddress, client);
const amount = ccc.fixedPointFrom(amountCkb);

const keys = fs.readFileSync(DEVNET_KEYS, "utf8")
  .split(/\s+/)
  .map((line) => line.trim())
  .filter((line) => /^(0x)?[0-9a-fA-F]{64}$/.test(line));

async function balanceOf(lock) {
  let total = 0n;
  for await (const cell of client.findCells(
    { script: lock, scriptType: "lock", scriptSearchMode: "exact" }, "asc", 5,
  )) {
    total += cell.cellOutput.capacity;
  }
  return total;
}

for (const raw of keys) {
  const signer = new ccc.SignerCkbPrivateKey(client, raw.startsWith("0x") ? raw : `0x${raw}`);
  const address = await signer.getAddressObjSecp256k1();
  if (await balanceOf(address.script) < amount + ccc.fixedPointFrom(1)) continue;

  const tx = ccc.Transaction.from({
    outputs: [{ capacity: amount, lock: to.script }],
  });
  try {
    await tx.completeInputsByCapacity(signer);
    await tx.completeFeeBy(signer, FEE_RATE);
  } catch (error) {
    console.error(`funding from ${address.toString().slice(0, 20)}... failed: ${error.message}`);
    continue;
  }
  const txHash = await signer.sendTransaction(tx);
  await client.waitTransaction(txHash, 0, 120_000);
  console.log(txHash);
  process.exit(0);
}

console.error(`no devnet account in ${DEVNET_KEYS} can fund ${amountCkb} CKB`);
process.exit(1);
