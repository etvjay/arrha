#!/usr/bin/env node
// One command per step of the settlement flow, so the whole thing can be driven
// and inspected without a page. Every command prints JSON unless --pretty is
// given, and every command that touches the chain reads back what it wrote.
//
//   node cli/settlement.mjs compile --negotiation-file t.txt --buyer A --supplier B --reference PO-1
//   node cli/settlement.mjs ratify <id>
//   node cli/settlement.mjs anchor <id> [--payment-hash 0x..]
//   node cli/settlement.mjs check <id> --invoice-file invoice.txt [--as-of 2027-01-20]
//   node cli/settlement.mjs verify <id>
//   node cli/settlement.mjs show <id>
import fs from "node:fs";
import path from "node:path";
import { compileTerms, compilerConfig, describeCompiler } from "../lib/compiler.mjs";
import { validateTerms } from "../lib/terms.mjs";
import { verifyRatification, ratifyBoth } from "../lib/ratify.mjs";
import { anchorSheet, verifySheetRecord } from "../lib/sheet.mjs";
import {
  anchorCheck,
  anchorReviewNeeded,
  checkAgainstSheet,
  readInvoice,
  verifyCheckRecord,
} from "../lib/check.mjs";
import {
  formatCkb,
  fxRate,
  holdStatus,
  openSupplierHold,
  payHold,
  settlementGate,
  settleHold,
} from "../lib/supplier.mjs";
import { buildReceipt, summariseReceipt, verifyReceipt } from "../lib/receipt.mjs";
import { fetchFrame, providerAddress, makeClient, dryRunFrame } from "../lib/chain.mjs";

const STORE_DIR = process.env.SETTLEMENT_DIR ?? new URL("../data/settlement/", import.meta.url).pathname;

function usage(code = 2) {
  process.stdout.write(`settlement <command> [options]\n\ncommands: compile, ratify, anchor, dryrun, check, verify, show, list\n`);
  process.exit(code);
}

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token.startsWith("--")) {
      const key = token.slice(2);
      const next = argv[i + 1];
      if (next === undefined || next.startsWith("--")) args[key] = true;
      else {
        args[key] = next;
        i += 1;
      }
    } else args._.push(token);
  }
  return args;
}

function sessionPath(id) {
  // Ids are generated locally, but they are also typed on the command line, so
  // reject anything that could leave the store directory.
  if (!/^[a-z0-9-]{6,64}$/i.test(String(id ?? ""))) throw new Error(`bad session id: ${id}`);
  return path.join(STORE_DIR, `${id}.json`);
}

function loadSession(id) {
  const file = sessionPath(id);
  if (!fs.existsSync(file)) throw new Error(`no settlement session ${id}`);
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function saveSession(session) {
  fs.mkdirSync(STORE_DIR, { recursive: true });
  fs.writeFileSync(sessionPath(session.id), `${JSON.stringify(session, null, 2)}\n`);
  return session;
}

function newId() {
  return `st${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

function readText(args, flag) {
  if (args[flag]) {
    if (args[flag] === true) throw new Error(`${flag} needs a value`);
    return fs.readFileSync(args[flag], "utf8");
  }
  return null;
}

function out(value, args) {
  process.stdout.write(args.pretty ? `${JSON.stringify(value, null, 2)}\n` : `${JSON.stringify(value)}\n`);
}

function fail(message, detail) {
  process.stdout.write(`${JSON.stringify({ ok: false, error: message, detail })}\n`);
  process.exit(1);
}

const commands = {
  async compile(args) {
    const negotiation = readText(args, "negotiation-file") ?? args.negotiation ?? null;
    if (!negotiation) fail("give --negotiation-file or --negotiation");
    const result = await compileTerms(
      {
        negotiation,
        buyer: args.buyer,
        supplier: args.supplier,
        reference: args.reference,
        delivery: args.delivery,
        asOf: args["as-of"],
      },
      { config: compilerConfig() },
    );
    out({ ...result, compiler: describeCompiler(result.engine) }, args);

    if (result.status !== "compiled") return;
    const session = {
      id: newId(),
      createdAt: new Date().toISOString(),
      input: { negotiation, buyer: args.buyer ?? null, supplier: args.supplier ?? null, reference: args.reference ?? null },
      compiled: { status: result.status, terms: result.terms, digest: result.digest, render: result.render, engine: result.engine },
      ratifications: [],
      sheet: null,
      checks: [],
      payment: null,
    };
    saveSession(session);
    process.stderr.write(`\nsession ${session.id}\n\n${result.render}\n`);
  },

  async ratify(args) {
    const session = loadSession(args._[0]);
    if (!session.compiled?.terms) fail("this session has no compiled sheet");
    const ratifications = ratifyBoth(session.compiled.terms);
    const check = verifyRatification(session.compiled.terms, ratifications);
    session.ratifications = ratifications;
    saveSession(session);
    out({
      ok: check.ok,
      reasons: check.reasons,
      digest: check.digest,
      ratified_by: ratifications.map((r) => ({ role: r.role, lock_args: r.lock_args, public_key: r.public_key })),
    }, args);
  },

  async anchor(args) {
    const session = loadSession(args._[0]);
    if (!session.compiled?.terms) fail("this session has no compiled sheet");
    if (!session.ratifications?.length) fail("ratify the sheet before anchoring it");
    const paymentHash = typeof args["payment-hash"] === "string" ? args["payment-hash"] : null;
    const anchored = await anchorSheet({
      compiled: { status: "compiled", terms: session.compiled.terms, digest: session.compiled.digest },
      ratifications: session.ratifications,
      paymentHash,
    });
    session.sheet = {
      outpoint: anchored.outpoint,
      txHash: anchored.txHash,
      frameHex: anchored.frameHex,
      paymentHash: anchored.paymentHash,
      paymentRail: anchored.paymentRail,
      anchorBlock: anchored.anchorBlock,
      verification: anchored.verification,
    };
    saveSession(session);
    out({
      ok: anchored.verification.ok,
      reasons: anchored.verification.reasons,
      txHash: anchored.txHash,
      outpoint: anchored.outpoint,
      anchorBlock: anchored.anchorBlock,
      paymentRail: anchored.paymentRail,
      paymentHash: anchored.paymentHash,
      frameBytes: anchored.frameBytes,
      header: anchored.verification.header,
    }, args);
  },

  // The same deployed script the page uses, run against the anchored sheet from
  // a fresh dry run. Accepted means the script agrees the sheet is well formed.
  async dryrun(args) {
    const session = loadSession(args._[0]);
    if (!session.sheet) fail("anchor the sheet first");
    const onChain = await fetchFrame(session.sheet.outpoint);
    const result = await dryRunFrame(onChain.frame);
    out({ outpoint: session.sheet.outpoint, frameBytes: onChain.frame.length, ...result }, args);
  },

  async check(args) {
    const session = loadSession(args._[0]);
    const invoiceText = readText(args, "invoice-file") ?? args.invoice ?? null;
    if (!invoiceText) fail("give --invoice-file or --invoice");
    if (!session.sheet) fail("anchor the sheet before checking an invoice");

    const invoice = await readInvoice(invoiceText, { config: compilerConfig() });
    const asOf = args["as-of"] ?? new Date().toISOString().slice(0, 10);
    const result = checkAgainstSheet(session.compiled.terms, invoice, { asOf });
    const paymentHash = session.payment?.paymentHash ?? session.sheet.paymentHash ?? null;
    const bound = session.sheet.paymentRail === "fiber" ? paymentHash : null;

    if (!result.ok) {
      if (result.verdict === "review_needed") {
        const anchored = await anchorReviewNeeded({
          terms: session.compiled.terms,
          ratifications: session.ratifications,
          sheetOutpoint: session.sheet.outpoint,
          invoiceText,
          reason: result.reasons.map((r) => r.detail ?? r.message).join("; ").slice(0, 300),
          paymentHash: bound,
        });
        session.checks.push({ invoiceHash: null, status: "review_needed", txHash: anchored.txHash, outpoint: anchored.outpoint, claim: anchored.claim });
        saveSession(session);
        out({ ok: false, verdict: "review_needed", reasons: result.reasons, anchored: { txHash: anchored.txHash, outpoint: anchored.outpoint } }, args);
        return;
      }
      session.checks.push({ status: "refused", reasons: result.reasons, at: new Date().toISOString() });
      saveSession(session);
      out({ ok: false, verdict: null, reasons: result.reasons, due: result.due ?? null }, args);
      return;
    }

    const anchored = await anchorCheck({
      terms: session.compiled.terms,
      ratifications: session.ratifications,
      sheetOutpoint: session.sheet.outpoint,
      invoiceText,
      invoice,
      result,
      paymentHash: bound,
    });
    session.checks.push({
      status: "pass",
      at: new Date().toISOString(),
      verdict: result.verdict,
      txHash: anchored.txHash,
      outpoint: anchored.outpoint,
      claim: anchored.claim,
      anchorBlock: anchored.anchorBlock,
      invoice: { date: invoice.invoice_date, amount_cents: invoice.amount_cents, stated_terms_days: invoice.stated_terms_days ?? null },
    });
    saveSession(session);
    out({
      ok: true,
      verdict: result.verdict,
      due: result.due,
      checks: result.checks,
      claim: result.claim,
      anchored: { txHash: anchored.txHash, outpoint: anchored.outpoint, anchorBlock: anchored.anchorBlock },
      invoice,
    }, args);
  },

  // Open the supplier's hold before anchoring, so the sheet and the check both
  // commit the payment hash of the money that is actually being held.
  async hold(args) {
    const session = loadSession(args._[0]);
    if (!session.compiled?.terms) fail("this session has no compiled sheet");
    if (session.payment) fail("this session already has a hold");
    const payment = await openSupplierHold({
      terms: session.compiled.terms,
      sessionId: session.id,
      expirySeconds: Number(args.expiry ?? 900),
    });
    session.payment = {
      ...payment,
      preimage: payment.preimage,
      status: "open",
      usd_cents: session.compiled.terms.amount.cents,
      openedAt: new Date().toISOString(),
    };
    saveSession(session);
    out({
      ok: true,
      paymentHash: payment.paymentHash,
      amountShannons: payment.amountShannons,
      amountCkb: formatCkb(payment.amountShannons),
      usd: session.compiled.terms.amount.cents,
      fx: payment.fx,
      invoiceAddress: payment.invoiceAddress,
      payee: payment.payee,
      expiresAt: payment.expiresAt,
    }, args);
  },

  async pay(args) {
    const session = loadSession(args._[0]);
    if (!session.payment) fail("open the hold first");
    if (session.payment.status === "Inflight") {
      out({ ok: true, already: true, status: session.payment.status, paymentHash: session.payment.paymentHash }, args);
      return;
    }
    const status = await payHold(session.payment);
    session.payment.status = status;
    session.payment.paidAt = new Date().toISOString();
    saveSession(session);
    out({ ok: status === "Inflight", status, paymentHash: session.payment.paymentHash, amount: session.payment.amountShannons }, args);
  },

  async status(args) {
    const session = loadSession(args._[0]);
    if (!session.payment) fail("this session has no hold");
    out(await holdStatus(session.payment), args);
  },

  // The one command that moves money. It re-reads the sheet and the check from
  // the chain, applies the gate, and only then releases the preimage.
  async settle(args) {
    const session = loadSession(args._[0]);
    if (!session.sheet) fail("anchor the sheet first");
    if (!session.payment) fail("open and pay the hold first");
    const passed = [...session.checks].reverse().find((c) => c.status === "pass");
    if (!passed) fail("no passing check to settle against");

    const client = await makeClient();
    const { lock } = await providerAddress(client);
    const sheetFrame = await fetchFrame(session.sheet.outpoint);
    const sheet = verifySheetRecord(sheetFrame.frame, {
      providerArgs: lock.args,
      paymentHash: session.payment.paymentHash,
    });
    const checkFrame = await fetchFrame(passed.outpoint);
    const check = verifyCheckRecord(checkFrame.frame, {
      providerArgs: lock.args,
      sheetDigest: sheet.digest,
      paymentHash: session.payment.paymentHash,
    });

    const gate = settlementGate({
      sheet: { verification: sheet, ratified_by: sheet.ratifications.map((r) => r.role), digest: sheet.digest },
      check,
      payment: { paymentHash: session.payment.paymentHash, status: session.payment.status, payee: session.payment.payee },
      supplier: { rpc: session.payment.payee.rpc },
    });

    if (!gate.ok) {
      session.settlement = { at: new Date().toISOString(), ok: false, reasons: gate.reasons };
      saveSession(session);
      out({ ok: false, refused: true, reasons: gate.reasons, sheet: { ok: sheet.ok, reasons: sheet.reasons }, check: { ok: check.ok, reasons: check.reasons } }, args);
      process.exit(1);
    }

    const settled = await settleHold({ gate, payment: session.payment });
    session.payment.status = settled.settled ? "Success" : settled.invoice;
    session.settlement = {
      at: new Date().toISOString(),
      ok: settled.settled,
      invoice: settled.invoice,
      payment: settled.payer,
      paymentHash: session.payment.paymentHash,
    };
    saveSession(session);
    out({
      ok: settled.settled,
      settled: settled.settled,
      invoice: settled.invoice,
      payment: settled.payer,
      paymentHash: session.payment.paymentHash,
      amountShannons: session.payment.amountShannons,
      amountCkb: formatCkb(session.payment.amountShannons),
      fx: fxRate(),
    }, args);
  },

  async verify(args) {
    const session = loadSession(args._[0]);
    if (!session.sheet) fail("this session has no anchored sheet");
    const client = await makeClient();
    const { lock } = await providerAddress(client);
    const onChain = await fetchFrame(session.sheet.outpoint);
    const sheet = verifySheetRecord(onChain.frame, {
      providerArgs: lock.args,
      paymentHash: session.sheet.paymentRail === "fiber" ? session.sheet.paymentHash : undefined,
    });
    out({
      ok: sheet.ok,
      reasons: sheet.reasons,
      digest: sheet.digest,
      outpoint: session.sheet.outpoint,
      paymentRail: sheet.paymentRail,
      paymentHash: sheet.paymentHash,
      anchorBlock: sheet.anchorBlock,
      ratified_by: sheet.ratifications.map((r) => r.role),
      header: sheet.header,
      terms_valid: validateTerms(sheet.terms).ok,
    }, args);
  },

  // Assemble the receipt from what the chain holds, then verify it the same way
  // a stranger would, before it is written anywhere.
  async receipt(args) {
    const session = loadSession(args._[0]);
    if (!session.sheet) fail("anchor the sheet first");
    const passed = [...session.checks].reverse().find((c) => c.status === "pass");
    if (!passed) fail("no passing check to receipt");

    const client = await makeClient();
    const { lock } = await providerAddress(client);
    const sheetFrame = await fetchFrame(session.sheet.outpoint);
    const sheetRecord = verifySheetRecord(sheetFrame.frame, {
      providerArgs: lock.args,
      paymentHash: session.payment?.paymentHash,
    });
    const checkFrame = await fetchFrame(passed.outpoint);
    const checkRecord = verifyCheckRecord(checkFrame.frame, {
      providerArgs: lock.args,
      sheetDigest: sheetRecord.digest,
      paymentHash: session.payment?.paymentHash,
    });

    const receipt = buildReceipt({
      session: session.id,
      sheetRecord,
      checkRecord,
      payment: session.payment ?? { paymentHash: session.sheet.paymentHash },
      settlement: {
        settled: Boolean(session.settlement?.ok),
        invoice: session.settlement?.invoice ?? null,
        payment: session.settlement?.payment ?? null,
        at: session.settlement?.at ?? null,
      },
      sheetOutpoint: session.sheet.outpoint,
      checkOutpoint: passed.outpoint,
    });

    const verified = await verifyReceipt(receipt, {
      fetchFrame,
      providerArgs: lock.args,
      expectedPaymentHash: session.payment?.paymentHash,
    });

    session.receipt = receipt;
    saveSession(session);
    const file = path.join(STORE_DIR, `${session.id}.receipt.json`);
    fs.writeFileSync(file, `${JSON.stringify(receipt, null, 2)}\n`);
    out({
      ok: verified.ok,
      reasons: verified.reasons,
      summary: summariseReceipt(receipt),
      file,
      sheet_digest: verified.sheet_digest,
      verdict: verified.verdict,
      due_date: verified.due_date,
      payment_hash: verified.payment_hash,
      settled: receipt.settlement.settled,
    }, args);
  },

  async "verify-receipt"(args) {
    const file = typeof args.file === "string" ? args.file : path.join(STORE_DIR, `${loadSession(args._[0]).id}.receipt.json`);
    const receipt = JSON.parse(fs.readFileSync(file, "utf8"));
    const client = await makeClient();
    const { lock } = await providerAddress(client);
    const result = await verifyReceipt(receipt, { fetchFrame, providerArgs: lock.args });
    out({ ...result, file, summary: summariseReceipt(receipt) }, args);
  },

  async show(args) {
    const session = loadSession(args._[0]);
    out({
      id: session.id,
      createdAt: session.createdAt,
      compiled: session.compiled && {
        digest: session.compiled.digest,
        render: session.compiled.render,
        engine: session.compiled.engine,
      },
      ratified: session.ratifications.map((r) => r.role),
      sheet: session.sheet && {
        outpoint: session.sheet.outpoint,
        paymentRail: session.sheet.paymentRail,
        paymentHash: session.sheet.paymentHash,
        anchorBlock: session.sheet.anchorBlock,
      },
      checks: session.checks,
      payment: session.payment,
      receipt: session.receipt ?? null,
    }, args);
  },

  async list() {
    if (!fs.existsSync(STORE_DIR)) return out({ sessions: [] }, {});
    const files = fs.readdirSync(STORE_DIR).filter((f) => f.endsWith(".json"));
    out({
      sessions: files.map((f) => {
        const s = JSON.parse(fs.readFileSync(path.join(STORE_DIR, f), "utf8"));
        return { id: s.id, reference: s.compiled?.terms?.reference ?? null, sheet: s.sheet?.outpoint?.txHash ?? null };
      }),
    }, {});
  },
};

const argv = process.argv.slice(2);
const command = argv[0];
if (!command || command === "-h" || command === "--help") usage(command ? 0 : 2);
if (!commands[command]) fail(`unknown command: ${command}`);
const args = parseArgs(argv.slice(1));
try {
  await commands[command](args);
} catch (error) {
  fail(String(error.message), error.reasons ?? error.detail ?? null);
}
