// Chain access: the deployed capsule-verify type script, typed anchoring,
// read-back, and a dry run that proves a tampered receipt is rejected.
// The network (devnet or public testnet) comes from lib/network.mjs.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { ccc } from "@ckb-ccc/core";
import { network } from "./network.mjs";

const RPC_URL = network.rpcUrl;

export const CODE_HASH = network.codeHash;
export const CODE_OUTPOINT = { txHash: network.codeTx, index: 0 };
export const NETWORK = network.name;
const HASH_TYPE = network.hashType;

const FEE = 200_000n;
const SHANNON = 100_000_000n;
const CAPSULE_OVERHEAD_BYTES = 400n;
const MIN_CHANGE = 100n * SHANNON;
const FUNDING_CEILING = 500_000n * SHANNON;
const PROVIDER_KEY_PATH = process.env.PROVIDER_KEY_PATH
  ?? new URL(network.providerKeyPath, import.meta.url);
const PROVIDER_KEY_FILE =
  typeof PROVIDER_KEY_PATH === "string" ? PROVIDER_KEY_PATH : fileURLToPath(PROVIDER_KEY_PATH);

export async function makeClient() {
  const base = new ccc.ClientPublicTestnet({ url: RPC_URL });
  if (!network.secpCellDep) return base;
  const scripts = JSON.parse(JSON.stringify(base.scripts));
  scripts[ccc.KnownScript.Secp256k1Blake160].cellDeps[0].cellDep.outPoint = network.secpCellDep;
  return new ccc.ClientPublicTestnet({ url: RPC_URL, scripts });
}

// The devnet provider key is a demo key, so a fresh clone mints one on first use, which
// is the same rule the buyer and supplier keys follow. A testnet key signs records that
// cost real capacity from a funded account, so a missing one is an error to read rather
// than a key to invent.
export function providerKey() {
  try {
    return fs.readFileSync(PROVIDER_KEY_FILE, "utf8").trim();
  } catch (error) {
    if (network.name !== "ckb-devnet") throw error;
    const created = crypto.randomBytes(32).toString("hex");
    fs.mkdirSync(path.dirname(PROVIDER_KEY_FILE), { recursive: true, mode: 0o700 });
    fs.writeFileSync(PROVIDER_KEY_FILE, `${created}\n`, { mode: 0o600 });
    return created;
  }
}

export async function providerSigner(client) {
  return new ccc.SignerCkbPrivateKey(client, providerKey());
}

export async function tip() {
  const client = await makeClient();
  const header = await client.getTipHeader();
  return { client, number: header.number, hash: header.hash };
}

async function fundingCells(client, lock) {
  const cells = [];
  for await (const cell of client.findCells(
    { script: lock, scriptType: "lock", scriptSearchMode: "exact" },
    "asc",
    100,
  )) {
    if (cell.cellOutput.type) continue; // never spend a typed cell
    if (cell.outPoint.txHash === CODE_OUTPOINT.txHash) continue; // never spend the verifier
    if (cell.cellOutput.capacity > FUNDING_CEILING) continue;
    // A plain cell with data is not change: it may be a recorded demo capsule.
    const live = await client.getCellLive(cell.outPoint, true);
    if (!live || live.outputData !== "0x") continue;
    cells.push(live);
  }
  return cells.sort((a, b) => (a.cellOutput.capacity < b.cellOutput.capacity ? -1 : 1));
}

function buildAnchorTx({ cell, frame, lock, type }) {
  const dataHex = ccc.hexFrom(frame);
  const capsuleCapacity = BigInt(frame.length) * SHANNON + CAPSULE_OVERHEAD_BYTES * SHANNON;
  const remaining = cell.cellOutput.capacity - capsuleCapacity - FEE;
  const outputs = [];
  const outputsData = [];

  if (remaining >= MIN_CHANGE) {
    outputs.push({ capacity: capsuleCapacity, lock, type });
    outputsData.push(dataHex);
    outputs.push({ capacity: remaining, lock });
    outputsData.push("0x");
  } else if (remaining >= 0n) {
    outputs.push({ capacity: capsuleCapacity + remaining, lock, type });
    outputsData.push(dataHex);
  } else {
    return undefined;
  }

  const tx = ccc.Transaction.from({
    inputs: [{ previousOutput: cell.outPoint }],
    cellDeps: [ccc.CellDep.from({ outPoint: ccc.OutPoint.from(CODE_OUTPOINT), depType: "code" })],
    outputs,
    outputsData,
  });
  return tx;
}

// Anchoring spends real cells; serialize so two requests cannot pick the same
// funding cell when the provider is serving more than one visitor.
let anchorQueue = Promise.resolve();
function serialized(task) {
  const next = anchorQueue.then(task, task);
  anchorQueue = next.catch(() => {});
  return next;
}

// A hold is committed money; an anchor is the record that makes it checkable. If
// the provider has no single cell big enough for a capsule, the anchor would fail
// after the money was already in flight, so callers check this first.
export async function anchorHeadroom() {
  const client = await makeClient();
  const signer = await providerSigner(client);
  const address = await signer.getAddressObjSecp256k1();
  const cells = await fundingCells(client, address.script);
  const largest = cells.reduce((max, cell) => (cell.cellOutput.capacity > max ? cell.cellOutput.capacity : max), 0n);
  return { largestShannons: largest.toString(), fundingCells: cells.length };
}

export function anchorFrame(frame) {
  return serialized(async () => {
    const client = await makeClient();
    const signer = await providerSigner(client);
    const address = await signer.getAddressObjSecp256k1();
    const lock = address.script;
    const type = ccc.Script.from({ codeHash: CODE_HASH, hashType: HASH_TYPE, args: lock.args });
    const capsuleCapacity = BigInt(frame.length) * SHANNON + CAPSULE_OVERHEAD_BYTES * SHANNON;

    const attempt = async () => {
      const cells = await fundingCells(client, lock);
      const pick = cells.find((c) => c.cellOutput.capacity >= capsuleCapacity + FEE + MIN_CHANGE)
        ?? cells.slice().reverse().find((c) => c.cellOutput.capacity >= capsuleCapacity + FEE);
      if (!pick) {
        throw Object.assign(new Error("not enough capacity to anchor this receipt"), {
          code: "INSUFFICIENT_CAPACITY",
          detail: {
            frameBytes: frame.length,
            neededShannons: (capsuleCapacity + FEE).toString(),
            availableShannons: cells.reduce((sum, c) => sum + c.cellOutput.capacity, 0n).toString(),
          },
        });
      }

      const tx = buildAnchorTx({ cell: pick, frame, lock, type });
      if (!tx) throw Object.assign(new Error("funding cell is too small"), { code: "INSUFFICIENT_CAPACITY" });

      const signed = await signer.signTransaction(tx);
      let txHash;
      try {
        txHash = await client.sendTransaction(signed);
      } catch (error) {
        // A rejected anchor is the one failure worth a second look: the same
        // transaction as a dry run tells us whether the script refused the frame
        // (a rule) or the VM could not run it (a deployment problem).
        let dry;
        try {
          dry = { accepted: true, cycles: String(await client.sendTransactionDry(signed)) };
        } catch (dryError) {
          dry = { accepted: false, message: String(dryError?.message ?? dryError).split("\n")[0] };
        }
        console.error(`anchor rejected: ${String(error.message).split("\n")[0]} | dry run: ${JSON.stringify(dry)} | frame bytes: ${frame.length}`);
        throw error;
      }
      await client.waitTransaction(txHash, 0, 60_000);
      const outpoint = { txHash, index: 0 };
      const live = await client.getCellLive(outpoint, true);
      if (!live) throw Object.assign(new Error("anchored record is not live"), { code: "CELL_NOT_FOUND" });

      return {
        txHash,
        outpoint,
        capacity: live.cellOutput.capacity,
        frameBytes: frame.length,
        typeArgs: lock.args,
      };
    };

    // A funding cell that was just spent and the change it produced are not
    // visible at the same instant: for a moment the account looks like it only
    // holds small cells. Another anchor in that window would fail, so re-read
    // the cells instead of reporting a capacity problem that is about to clear.
    let lastError;
    for (let attemptNumber = 0; attemptNumber < 3; attemptNumber += 1) {
      try {
        return await attempt();
      } catch (error) {
        lastError = error;
        const transient = error.code === "INSUFFICIENT_CAPACITY"
          || /already spent|TransactionFailed|conflict|Dead\(/i.test(String(error.message));
        if (!transient || attemptNumber === 2) throw error;
        await new Promise((resolve) => setTimeout(resolve, 1500 * (attemptNumber + 1)));
      }
    }
    throw lastError;
  });
}

export async function fetchFrame(outpoint) {
  const client = await makeClient();
  const cell = await client.getCellLive(ccc.OutPoint.from(outpoint), true);
  if (!cell) throw Object.assign(new Error("receipt record not found on the network"), { code: "CELL_NOT_FOUND" });
  return {
    frame: Buffer.from(ccc.bytesFrom(cell.outputData)),
    type: cell.cellOutput.type ? ccc.Script.from(cell.cellOutput.type) : null,
    capacity: cell.cellOutput.capacity,
  };
}

function scriptCodeFromError(error) {
  if (typeof error?.errorCode === "number") return error.errorCode;
  const match = String(error?.message ?? "").match(/error code (-?\d+)/);
  return match ? Number(match[1]) : null;
}

/** Validate a frame against the deployed script without broadcasting it. */
export async function dryRunFrame(frame) {
  const client = await makeClient();
  const signer = await providerSigner(client);
  const address = await signer.getAddressObjSecp256k1();
  const lock = address.script;
  const type = ccc.Script.from({ codeHash: CODE_HASH, hashType: HASH_TYPE, args: lock.args });
  const cells = await fundingCells(client, lock);
  const capsuleCapacity = BigInt(frame.length) * SHANNON + CAPSULE_OVERHEAD_BYTES * SHANNON;
  const pick = cells.find((c) => c.cellOutput.capacity >= capsuleCapacity + FEE + MIN_CHANGE)
    ?? cells.slice().reverse().find((c) => c.cellOutput.capacity >= capsuleCapacity + FEE);
  if (!pick) throw Object.assign(new Error("not enough capacity for a dry run"), { code: "INSUFFICIENT_CAPACITY" });

  const tx = buildAnchorTx({ cell: pick, frame, lock, type });
  const signed = await signer.signTransaction(tx);
  try {
    const cycles = await client.sendTransactionDry(signed);
    return { accepted: true, cycles: cycles?.toString?.() ?? String(cycles) };
  } catch (error) {
    return {
      accepted: false,
      scriptCode: scriptCodeFromError(error),
      message: String(error?.message ?? error).split("\n")[0],
      source: error?.source,
    };
  }
}

export async function providerAddress(client) {
  client ??= await makeClient();
  const signer = await providerSigner(client);
  const address = await signer.getAddressObjSecp256k1();
  return { address: address.toString(), lock: address.script };
}
