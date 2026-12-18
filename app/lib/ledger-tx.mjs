// Moving the ledger cell. The script at LEDGER_CODE_HASH decides whether a draw
// is legal; this module only builds the transaction that offers it, and reads the
// successor back so a caller can see what the chain actually holds.
import { ccc } from "@ckb-ccc/core";
import { blake2b256 } from "./capsule.mjs";
import { LEDGER_CODE_HASH, LEDGER_OUTPOINT, applyDraw, decodeLedger, encodeLedger, openLedger } from "./ledger.mjs";
import { makeClient, providerKey } from "./chain.mjs";

const FEE = 200_000n;
const LEDGER_CAPACITY = 200n * 100_000_000n;
const CODE_DEP = () => ccc.CellDep.from({ outPoint: ccc.OutPoint.from(LEDGER_OUTPOINT), depType: "code" });

export const ledgerIdFor = (sheetDigest) => blake2b256(Buffer.from(String(sheetDigest).replace(/^0x/, ""), "hex"));

const plainRecord = (record) => ({ ...record, cap: String(record.cap), balance: String(record.balance), released: String(record.released) });

const ledgerType = (ledgerId) => ccc.Script.from({ codeHash: LEDGER_CODE_HASH, hashType: "data2", args: ledgerId });

async function signerFor(client) {
  return new ccc.SignerCkbPrivateKey(client, providerKey().trim());
}

/** Create the one live ledger cell for a sheet. Idempotent by ledger id. */
export async function openLedgerCell({ sheetDigest, cap, ledgerId }) {
  const client = await makeClient();
  const signer = await signerFor(client);
  const lock = (await signer.getAddressObjSecp256k1()).script;
  const type = ledgerType(ledgerId ?? ledgerIdFor(sheetDigest));
  const data = openLedger({ sheetDigest, cap });

  // One ledger per id: if a cell already carries this type, that is the ledger.
  const existing = await client.findSingletonCellByType(type, true);
  if (existing) {
    return { txHash: existing.outPoint.txHash, ledgerId: ledgerId ?? ledgerIdFor(sheetDigest), outPoint: { txHash: existing.outPoint.txHash, index: existing.outPoint.index }, existing: true, capacity: existing.cellOutput.capacity };
  }

  const tx = ccc.Transaction.from({
    cellDeps: [CODE_DEP()],
    outputs: [{ capacity: LEDGER_CAPACITY, lock, type }],
    outputsData: ["0x" + data.toString("hex")],
  });
  await tx.completeInputsByCapacity(signer);
  await tx.completeFeeBy(signer);
  const cycles = await client.sendTransactionDry(await signer.signTransaction(tx));
  const signed = await signer.signTransaction(tx);
  const txHash = await client.sendTransaction(signed);
  return { txHash, ledgerId: ledgerId ?? ledgerIdFor(sheetDigest), outPoint: { txHash, index: 0 }, cycles: String(cycles) };
}

/**
 * Draw `cents` against the live cell: consume it, write its successor. The fee
 * comes out of the cell's own capacity, so no extra funding input is needed and
 * the transition cannot quietly change the lock that controls it.
 */
export async function advanceLedger({ outPoint, recordHex, paymentHash, cents, frameOutPoint, dryRun = false, inputCapacity }) {
  const client = await makeClient();
  const signer = await signerFor(client);
  const lock = (await signer.getAddressObjSecp256k1()).script;
  const record = decodeLedger(Buffer.from(String(recordHex).replace(/^0x/, ""), "hex"));
  // A retried settlement must not rebuild a transaction the node already holds:
  // if the record already carries this invoice, the draw is done.
  if (record.drawn.some((h) => h.toLowerCase() === String(paymentHash).toLowerCase())) {
    return { ok: true, alreadyDrawn: true, next: plainRecord(record), record: encodeLedger(record) };
  }
  const plan = applyDraw(record, { paymentHash, cents });
  if (!plan.ok) throw Object.assign(new Error(`the ledger refuses this draw: ${plan.reasons.join("; ")}`), { code: "LEDGER_REFUSED", reasons: plan.reasons });

  const cell = dryRun && inputCapacity ? { cellOutput: { capacity: inputCapacity, type: null } } : await client.getCellLive(ccc.OutPoint.from(outPoint), true);
  if (!cell) throw new Error("the ledger cell is not live");
  const type = cell.cellOutput.type ?? ledgerType(ledgerIdFor(record.sheetDigest));

  // Build the successor at its occupied size and let CCC pay the fee and return
  // the change, the way every other transaction here does. Hand-subtracting the
  // fee from the cell is what the pool rejected as an overflow.
  const shape = ccc.CellOutput.from({ capacity: 0n, lock, type });
  const capacity = BigInt(shape.occupiedSize + 8) + BigInt(plan.record.length);
  const tx = ccc.Transaction.from({
    inputs: [{ previousOutput: ccc.OutPoint.from(outPoint) }],
    cellDeps: [CODE_DEP(), ...(frameOutPoint ? [ccc.CellDep.from({ outPoint: ccc.OutPoint.from(frameOutPoint), depType: "code" })] : [])],
    outputs: [{ capacity, lock, type }],
    outputsData: ["0x" + plan.record.toString("hex")],
  });
  await tx.completeInputsByCapacity(signer);
  await tx.completeFeeBy(signer);
  const signed = await signer.signTransaction(tx);
  if (dryRun) {
    try {
      return { ok: true, dryRun: true, cycles: String(await client.sendTransactionDry(signed)), next: plainRecord(plan.next) };
    } catch (error) {
      return { ok: false, dryRun: true, message: String(error?.message ?? error).split("\n")[0], next: plainRecord(plan.next) };
    }
  }
  const txHash = await client.sendTransaction(signed);
  const successor = await client.getCellLive({ txHash, index: 0 }, true);
  return {
    ok: true,
    txHash,
    outPoint: { txHash, index: 0 },
    next: plainRecord(plan.next),
    onChain: successor ? plainRecord(decodeLedger(successor.outputData)) : null,
  };
}

/** The live ledger for a sheet, or undefined when none has been opened. */
export async function findLedger({ sheetDigest, ledgerId }) {
  const client = await makeClient();
  const type = ledgerType(ledgerId ?? ledgerIdFor(sheetDigest));
  const cell = await client.findSingletonCellByType(type, true);
  if (!cell) return undefined;
  const record = decodeLedger(Buffer.from(cell.outputData.replace(/^0x/, ""), "hex"));
  return {
    outPoint: { txHash: cell.outPoint.txHash, index: cell.outPoint.index },
    record,
    recordHex: "0x" + cell.outputData.replace(/^0x/, ""),
    ledgerId: type.args,
  };
}

/**
 * Make sure a ledger exists for this sheet. A settlement cannot draw on a
 * balance nobody opened, so the first one opens it at the full cap.
 */
export async function ensureLedger({ sheetDigest, cap }) {
  const poll = async (tries) => {
    for (let attempt = 0; attempt < tries; attempt += 1) {
      const found = await findLedger({ sheetDigest });
      if (found) return found;
      await new Promise((resolve) => setTimeout(resolve, 3000));
    }
    return undefined;
  };

  // A cell that was just opened sits in the pool before the indexer sees it, and
  // a dry run needs a live input, so wait rather than opening a second one.
  const existing = await poll(4);
  if (existing) return existing;

  try {
    await openLedgerCell({ sheetDigest, cap });
  } catch (error) {
    // The same sheet produces the same opening transaction; a duplicate means it
    // is already on its way, not that opening failed.
    if (!/DuplicatedTransaction|already exists/.test(String(error?.message))) throw error;
  }
  const opened = await poll(20);
  if (!opened) throw new Error("the ledger cell was opened but never became live");
  return opened;
}

export { encodeLedger };
