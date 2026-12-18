#!/usr/bin/env node
// Re-read every claim the README makes, from the chain, with no keys and
// nothing to trust but the RPC. Each row is one check; a single failure exits
// non-zero. `--all` reads every recorded settlement, not just the recent ones.
//
//   CKB_NETWORK=testnet node app/cli/verify-evidence.mjs
//   CKB_NETWORK=testnet node app/cli/verify-evidence.mjs --all --host https://…
import fs from "node:fs";
import { ccc } from "@ckb-ccc/core";
import { network } from "../lib/network.mjs";
import { blake2b256 } from "../lib/capsule.mjs";
import { CODE_HASH, CODE_OUTPOINT, fetchFrame, makeClient, tip } from "../lib/chain.mjs";
import { LEDGER_CODE_HASH, LEDGER_OUTPOINT, decodeLedger } from "../lib/ledger.mjs";
import { findLedger, ledgerIdFor } from "../lib/ledger-tx.mjs";
import { verifySheetRecord } from "../lib/sheet.mjs";
import { verifyCheckRecord } from "../lib/check.mjs";
import { verifyDisputeRecord } from "../lib/dispute.mjs";

const args = process.argv.slice(2);
const ALL = args.includes("--all");
const host = args[args.indexOf("--host") + 1] && args.includes("--host") ? args[args.indexOf("--host") + 1] : null;
const LIMIT = ALL ? Infinity : 8;

const rows = [];
const add = (what, ok, detail = "") => {
  rows.push({ what, ok, detail, kind: "check" });
  if (!ok) process.exitCode = 1;
};
// A note is something the chain shows that no recorded session claims. It is
// printed, never counted, and never passes or fails on its own.
const note = (what, detail = "") => rows.push({ what, ok: true, detail, kind: "note" });
const ckb = (shannons) => (Number(shannons) / 1e8).toLocaleString("en-US", { maximumFractionDigits: 2 });
const short = (hash) => `${String(hash).slice(0, 10)}…${String(hash).slice(-6)}`;

async function readCell(client, outpoint) {
  const cell = await client.getCellLive(ccc.OutPoint.from(outpoint), true);
  if (!cell) return { live: false };
  return {
    live: true,
    capacity: cell.cellOutput.capacity,
    bytes: (cell.outputData.length - 2) / 2,
    hash: blake2b256(cell.outputData),
  };
}

const DIRS = [new URL("../data/settlement/", import.meta.url), new URL("../../docs/evidence/testnet/", import.meta.url)];

function loadSessions() {
  const byId = new Map();
  for (const dir of DIRS) {
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir).filter((n) => n.endsWith(".json"))) {
      try {
        const s = JSON.parse(fs.readFileSync(new URL(f, dir), "utf8"));
        // A local run and its committed copy are the same record; keep one.
        if (s?.sheet?.outpoint && s.sheet.paymentHash && s.checks?.length) byId.set(s.id ?? f, s);
      } catch {
        // a half-written session is not evidence of anything
      }
    }
  }
  return [...byId.values()].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

async function checkSession(client, session) {
  const id = session.id;
  const digest = session.compiled?.digest;

  // 1. The sheet the parties signed, re-read and re-verified.
  let sheet = null;
  try {
    const frame = await fetchFrame(session.sheet.outpoint);
    sheet = verifySheetRecord(frame.frame, { paymentHash: session.sheet.paymentHash });
  } catch (error) {
    add(`${id}: sheet re-read`, false, String(error.message).slice(0, 120));
    return;
  }
  const roles = (sheet.ratifications ?? []).map((r) => String(r.role).toLowerCase()).sort().join("+");
  add(`${id}: sheet ${short(session.sheet.outpoint.txHash)} re-verifies`, sheet.ok, sheet.ok ? `block ${sheet.anchorBlock}, ${sheet.header.frameBytes} B` : sheet.reasons.join("; "));
  add(`${id}: both parties signed that sheet`, roles === "buyer+supplier", `ratifiers ${roles || "none"}`);
  add(`${id}: anchored digest matches the compiled sheet`, sheet.digest === digest, `${short(sheet.digest)}`);
  add(`${id}: anchored payment hash is the held one`, sheet.paymentHash === session.sheet.paymentHash, `${short(sheet.paymentHash)}`);

  // 2. The check, which must name that sheet and that payment.
  const checkPoint = session.checks[session.checks.length - 1];
  let check = null;
  try {
    const frame = await fetchFrame(checkPoint.outpoint ?? { txHash: checkPoint.txHash, index: 0 });
    check = verifyCheckRecord(frame.frame, { sheetDigest: sheet.digest, paymentHash: session.sheet.paymentHash });
  } catch (error) {
    add(`${id}: check re-read`, false, String(error.message).slice(0, 120));
    return;
  }
  add(`${id}: check ${short(checkPoint.txHash)} re-verifies`, check.ok, check.ok ? `verdict ${check.claim?.verdict}` : check.reasons.join("; "));
  add(`${id}: the check was made against this sheet`, check.sheet_digest === sheet.digest, short(check.sheet_digest ?? ""));
  add(`${id}: the check commits the held payment`, check.payment_hash === session.sheet.paymentHash, short(check.payment_hash ?? ""));
  add(
    `${id}: the verdict is the one recorded`,
    (check.claim?.verdict ?? null) === (checkPoint.verdict ?? null) && String(check.claim?.amount_cents ?? "") === String(checkPoint.claim?.amount_cents ?? ""),
    `${check.claim?.verdict} · ${check.claim?.amount_cents} cents`,
  );

  // 3. The dispute notice, when there is one.
  if (session.dispute?.anchor?.outpoint) {
    try {
      const frame = await fetchFrame(session.dispute.anchor.outpoint);
      const notice = verifyDisputeRecord(frame.frame, { sheetDigest: sheet.digest, paymentHash: session.dispute.refund?.paymentHash });
      add(`${id}: dispute notice re-verifies`, notice.ok, notice.ok ? `${notice.frameBytes} B, due ${notice.claim?.due_date}` : notice.reasons.join("; "));
      add(`${id}: the notice withholds inside its own cap`, Number(notice.notice?.withheld_cents) <= Number(notice.notice?.cap_cents), `${notice.notice?.withheld_cents} of ${notice.notice?.cap_cents} cap`);
    } catch (error) {
      add(`${id}: dispute notice re-read`, false, String(error.message).slice(0, 120));
    }
  }

  // 4. The retention ledger. When the session recorded the draw, read that
  // transaction: its successor cell is the chain's own statement of the balance.
  const claimed = session.settlement?.ledger?.next ?? null;
  const drawTx = session.settlement?.ledger?.txHash ?? null;
  const ledgerId = ledgerIdFor(digest);

  if (claimed && drawTx) {
    const res = await client.getTransaction(drawTx).catch(() => undefined);
    if (!res) {
      add(`${id}: the recorded ledger draw ${short(drawTx)}`, false, "the transaction is not on this chain");
    } else if (res.status !== "committed") {
      note(`${id}: the ledger draw ${short(drawTx)} is ${res.status}, not committed`, "run this again once it confirms");
    } else {
      const successor = decodeLedger(ccc.bytesFrom(res.transaction.outputsData[0]));
      const type = res.transaction.outputs[0].type;
      add(`${id}: the ledger draw is committed`, true, `block ${res.blockNumber}, ${res.cycles} cycles`);
      add(`${id}: the successor released what the receipt says`, String(successor.released) === String(claimed.released), `${successor.released} of ${successor.cap} cents`);
      add(`${id}: the successor's balance matches`, String(successor.balance) === String(claimed.balance), `${successor.balance} cents left`);
      add(`${id}: this invoice is in the successor's drawn list`, successor.drawn.some((h) => h.toLowerCase() === String(session.sheet.paymentHash).toLowerCase()), `${successor.drawn.length} drawn`);
      add(
        `${id}: the successor is governed by the ledger script`,
        type?.codeHash === LEDGER_CODE_HASH && type?.args === ledgerId,
        type ? `${short(type.codeHash)} args ${short(type.args)}` : "no type script",
      );
    }
  } else if (claimed) {
    const live = await findLedger({ sheetDigest: digest }).catch(() => undefined);
    add(`${id}: the ledger cell is live`, Boolean(live), live ? short(live.outPoint.txHash) : "no live cell for this digest");
    if (live) {
      add(`${id}: the ledger holds this sheet`, live.record.sheetDigest === digest, short(live.record.sheetDigest));
      add(`${id}: the ledger released what the receipt says`, String(live.record.released) === String(claimed.released), `${live.record.released} of ${live.record.cap} cents`);
      add(`${id}: the ledger's balance matches`, String(live.record.balance) === String(claimed.balance), `${live.record.balance} cents left`);
      add(`${id}: this invoice is in the drawn list`, live.record.drawn.some((h) => h.toLowerCase() === String(session.sheet.paymentHash).toLowerCase()), `${live.record.drawn.length} drawn`);
    }
  } else {
    const live = await findLedger({ sheetDigest: digest }).catch(() => undefined);
    if (live?.record?.released > 0n) {
      // The chain shows a draw this session never recorded. Named, not hidden:
      // the README's limits say which one and who made it.
      note(
        `${id}: a draw of ${live.record.released} cents is on the ledger with no session recording it`,
        `cell ${short(live.outPoint.txHash)}, ${live.record.drawn.length} drawn`,
      );
    } else if (live) {
      add(`${id}: no draw recorded, and the cell has released nothing`, true, `open at ${live.record.cap} cents`);
    }
  }

  // 5. Settlement, stated the way the chain can support it.
  if (session.settlement?.ok) {
    const paid = session.payment?.status === "Success" && session.settlement?.invoice === "Paid";
    add(`${id}: the hold was settled, not merely checked`, paid, `${session.settlement?.invoice}/${session.payment?.status}`);
  }
}

async function checkHost(url) {
  try {
    const res = await fetch(new URL("/api/health", url), { signal: AbortSignal.timeout(20_000) });
    const body = await res.json();
    add(`${url}: answers /api/health`, res.ok, `HTTP ${res.status}`);
    add(`${url}: serving ${network.name}`, body.chain?.network === network.name, String(body.chain?.network));
    add(`${url}: chain reachable from the host`, body.chain?.reachable === true, `tip ${body.chain?.tip}`);
    add(`${url}: the model is live, not simulated`, body.reader?.simulated === false, String(body.reader?.id ?? body.reader?.model));
    const nodes = Object.entries(body.fiber ?? {});
    add(`${url}: all ${nodes.length} Fiber nodes answer`, nodes.length >= 3 && nodes.every(([, v]) => v.reachable), nodes.map(([k, v]) => `${k}:${v.reachable ? "up" : "down"}`).join(" "));
  } catch (error) {
    add(`${url}: answers /api/health`, false, String(error.message).slice(0, 120));
  }
}

const client = await makeClient();
console.log(`verifying ${network.name} through ${network.rpcUrl}\n`);

try {
  const head = await tip();
  add(`the node answers`, true, `tip ${head.number}`);
} catch (error) {
  add(`the node answers`, false, String(error.message).slice(0, 120));
}

const verifier = await readCell(client, CODE_OUTPOINT).catch((e) => ({ live: false, error: e.message }));
add(
  `the verifier code cell is live at ${short(CODE_OUTPOINT.txHash)}`,
  Boolean(verifier.live) && verifier.hash === CODE_HASH,
  verifier.live ? `${verifier.bytes} B, ${ckb(verifier.capacity)} CKB, ${short(verifier.hash)}` : String(verifier.error ?? "not found"),
);

const ledgerCode = await readCell(client, LEDGER_OUTPOINT).catch((e) => ({ live: false, error: e.message }));
add(
  `the ledger code cell is live at ${short(LEDGER_OUTPOINT.txHash)}`,
  Boolean(ledgerCode.live) && ledgerCode.hash === LEDGER_CODE_HASH,
  ledgerCode.live ? `${ledgerCode.bytes} B, ${ckb(ledgerCode.capacity)} CKB, ${short(ledgerCode.hash)}` : String(ledgerCode.error ?? "not found"),
);

// Can a reader rebuild the deployed script from this checkout? The verifier
// reproduces byte for byte; the ledger does not, and the limits say so.
for (const [name, codeHash] of [["capsule-verify", CODE_HASH], ["retention-ledger", LEDGER_CODE_HASH]]) {
  const file = new URL(`../../script-starter/build/release/${name}`, import.meta.url);
  if (!fs.existsSync(file)) continue;
  const built = fs.readFileSync(file);
  const hash = blake2b256(built);
  if (hash === codeHash) add(`this checkout builds the deployed ${name}`, true, `${built.length} B, ${short(hash)}`);
  else note(`this checkout builds a different ${name}`, `${built.length} B, ${short(hash)} against the deployed ${short(codeHash)}`);
}

const sessions = [];
let elsewhere = 0;
for (const session of loadSessions()) {
  if (sessions.length >= LIMIT) break;
  // Older records predate the network field, so fall back to whether the chain
  // has ever seen their first transaction.
  const here = session.network
    ? session.network === network.name
    : Boolean(await client.getTransaction(session.sheet.outpoint.txHash).catch(() => undefined));
  if (here) sessions.push(session);
  else elsewhere += 1;
}

for (const session of sessions) await checkSession(client, session);

if (host) await checkHost(host.endsWith("/") ? host : `${host}/`);

const width = Math.min(64, Math.max(...rows.map((r) => r.what.length)));
for (const row of rows) {
  const mark = row.kind === "note" ? "note" : row.ok ? "ok  " : "FAIL";
  console.log(`${mark} ${row.what.padEnd(width)}  ${row.detail}`);
}
const checks = rows.filter((r) => r.kind === "check");
const notes = rows.filter((r) => r.kind === "note");
const passed = checks.filter((r) => r.ok).length;
const chainNote = elsewhere ? ` (${elsewhere} more recorded on another chain and not read here)` : "";
console.log(`\n${passed} of ${checks.length} checks passed across ${sessions.length} recorded settlement${sessions.length === 1 ? "" : "s"} on ${network.name}${chainNote}.`);
if (notes.length) console.log(`${notes.length} note${notes.length === 1 ? "" : "s"}: the chain shows something no session claims, listed above and in the limits.`);
if (process.exitCode) console.log("Something the README claims is not on the chain. Do not submit until it is.");
