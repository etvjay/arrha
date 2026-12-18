// HTTP surface for the settlement compiler. Every route drives the same modules
// the CLI uses, stores sessions in the same directory, and reads back what it
// wrote, so a session started in the browser can be finished with
// `node cli/settlement.mjs show <id>` and verified with `verify-receipt`.
//
// Two things never leave this process: the supplier's hold preimage and the
// provider key. The buyer and supplier signing keys never enter it: the page
// generates them in the browser and posts signatures only.
import { compileTerms, compilerConfig, describeCompiler } from "./lib/compiler.mjs";
import { isoFromDays, validateTerms } from "./lib/terms.mjs";
import { RATIFIER_ROLES, ratificationFromSignature, verifyRatification, verifySignature } from "./lib/ratify.mjs";
import { anchorSheet, verifySheetRecord } from "./lib/sheet.mjs";
import { anchorCheck, anchorReviewNeeded, checkAgainstSheet, readInvoice, verifyCheckRecord } from "./lib/check.mjs";
import { collectRefund, formatCkb, fxRate, openRefundHold, openSupplierHold, payHold, settleHold, settlementGate } from "./lib/supplier.mjs";
import { buildReceipt, summariseReceipt, verifyReceipt } from "./lib/receipt.mjs";
import { anchorDispute, disputeLines, evaluateDispute, verifyDisputeRecord } from "./lib/dispute.mjs";
import { advanceLedger, ensureLedger } from "./lib/ledger-tx.mjs";
import { anchorHeadroom, dryRunFrame, fetchFrame, makeClient, providerAddress, tip } from "./lib/chain.mjs";
import { network } from "./lib/network.mjs";
import { health as fiberHealth } from "./lib/fiber.mjs";
import { loadSession, newId, saveSession } from "./lib/store.mjs";

const MAX_INVOICE = 20_000;

// The anchored check stores epoch days; the page shows dates.
function claimView(claim) {
  if (!claim) return null;
  const out = { ...claim };
  if (Number.isFinite(Number(claim.invoice_days))) out.invoice_date = isoFromDays(Number(claim.invoice_days));
  if (Number.isFinite(Number(claim.due_days))) out.due_date = isoFromDays(Number(claim.due_days));
  if (Number.isFinite(Number(claim.as_of_days))) out.as_of = isoFromDays(Number(claim.as_of_days));
  return out;
}

function view(session) {
  const ratifications = session.ratifications ?? [];
  const passed = [...(session.checks ?? [])].reverse().find((c) => c.status === "pass");
  return {
    id: session.id,
    created_at: session.createdAt,
    network: session.network ?? null,
    dispute: session.dispute ?? null,
    input: session.input ?? null,
    compiled: session.compiled
      ? {
        status: session.compiled.status,
        terms: session.compiled.terms,
        digest: session.compiled.digest,
        render: session.compiled.render,
        engine: session.compiled.engine,
        compiler: describeCompiler(session.compiled.engine),
      }
      : null,
    ratifications: ratifications.map((r) => ({
      role: r.role,
      public_key: r.public_key,
      lock_args: r.lock_args,
      signed_at: r.signed_at,
    })),
    ratification: verifyRatification(session.compiled?.terms, ratifications, {}),
    sheet: session.sheet
      ? {
        outpoint: session.sheet.outpoint,
        txHash: session.sheet.txHash,
        anchorBlock: session.sheet.anchorBlock,
        paymentRail: session.sheet.paymentRail,
        paymentHash: session.sheet.paymentHash,
        frameBytes: session.sheet.frameBytes ?? null,
        dryRun: session.sheet.dryRun ?? null,
      }
      : null,
    checks: (session.checks ?? []).map((c) => ({
      status: c.status,
      verdict: c.verdict ?? null,
      reasons: c.reasons ?? null,
      txHash: c.txHash ?? null,
      outpoint: c.outpoint ?? null,
      anchorBlock: c.anchorBlock ?? null,
      claim: claimView(c.claim),
      invoice: c.invoice ?? null,
      at: c.at ?? null,
    })),
    // The preimage is the money. It stays here until the gate releases it.
    payment: session.payment
      ? {
        paymentHash: session.payment.paymentHash,
        amountShannons: session.payment.amountShannons,
        amountCkb: formatCkb(session.payment.amountShannons),
        usd_cents: session.payment.usd_cents,
        fx: session.payment.fx,
        payee: session.payment.payee?.role ?? null,
        status: session.payment.status,
        openedAt: session.payment.openedAt,
        paidAt: session.payment.paidAt ?? null,
        expiresAt: session.payment.expiresAt ?? null,
      }
      : null,
    settlement: session.settlement ?? null,
    receipt: session.receipt ?? null,
    receipt_summary: session.receipt ? summariseReceipt(session.receipt) : null,
    stage: stageOf(session, passed),
  };
}

function stageOf(session, passed) {
  if (session.receipt) return "receipt";
  if (session.settlement?.ok) return "settled";
  if (passed) return "checked";
  if (session.sheet) return "anchored";
  if (session.payment) return "funded";
  if ((session.ratifications ?? []).length === 2) return "ratified";
  if (session.compiled) return "compiled";
  return "empty";
}

function fail(status, error, extra = {}) {
  const err = new Error(error);
  err.status = status;
  err.extra = extra;
  return err;
}

// A small brake for a public demo: the anchoring wallet and the Fiber channel are
// finite, and every compile costs model tokens. Keyed by the client address the
// tunnel reports, falling back to the socket.
const LIMITS = new Map();
const GLOBAL = { funds: [] };
const ANCHOR_FLOOR_SHANNONS = 4_000n * 100_000_000n; // one capsule of ~3.4 KB plus fee


function clientOf(req) {
  return String(req.headers["cf-connecting-ip"] ?? req.headers["x-forwarded-for"] ?? req.socket?.remoteAddress ?? "unknown").split(",")[0].trim();
}

function rateLimit(req, kind, max, windowMs) {
  const key = `${kind}:${clientOf(req)}`;
  const now = Date.now();
  const hits = (LIMITS.get(key) ?? []).filter((at) => now - at < windowMs);
  if (hits.length >= max) {
    const waitSeconds = Math.ceil((windowMs - (now - hits[0])) / 1000);
    throw fail(429, `the demo allows ${max} of these per ${Math.round(windowMs / 60000)} minutes; try again in ${waitSeconds}s`);
  }
  hits.push(now);
  LIMITS.set(key, hits);
}

function globalFundLimit() {
  const now = Date.now();
  GLOBAL.funds = GLOBAL.funds.filter((at) => now - at < 3_600_000);
  if (GLOBAL.funds.length >= 60) throw fail(429, `the ${network.label} channel has done enough settlements this hour; try later`);
  GLOBAL.funds.push(now);
}

export function createSettlementApi({ json, readBody }) {
  const guard = (session, condition, message) => {
    if (!condition) throw fail(409, message, { stage: session.stage ?? undefined });
  };

  return {
    async health(res) {
      let chain = null;
      try {
        const head = await tip();
        const provider = await providerAddress(head.client);
        chain = { reachable: true, tip: String(head.number), provider: provider.address };
      } catch (error) {
        chain = { reachable: false, detail: error.message };
      }
      const cfg = compilerConfig();
      const active = cfg.mode !== "stub" && Boolean(cfg.apiKey);
      json(res, 200, {
        network: network.name,
        chain,
        fiber: await fiberHealth(),
        compiler: {
          active: active ? "model" : "stub",
          model: active ? cfg.model : "deterministic-rules-v1",
          simulated: !active,
        },
        fx: fxRate(),
      });
    },

    async create(req, res) {
      rateLimit(req, "compile", 6, 10 * 60_000);
      const body = await readBody(req, 256 * 1024);
      const negotiation = String(body.negotiation ?? "").trim();
      if (negotiation.length < 20) throw fail(400, "paste at least a sentence of the negotiation");
      if (negotiation.length > 60_000) throw fail(400, "the negotiation text is too long");
      const result = await compileTerms(
        {
          negotiation,
          buyer: String(body.buyer ?? "").trim() || undefined,
          supplier: String(body.supplier ?? "").trim() || undefined,
          reference: String(body.reference ?? "").trim() || undefined,
          asOf: String(body.as_of ?? "").trim() || undefined,
        },
        { config: compilerConfig() },
      );
      if (result.status !== "compiled") {
        json(res, 200, { status: result.status, questions: result.questions ?? null, reasons: result.reasons ?? null, engine: result.engine, compiler: describeCompiler(result.engine) });
        return;
      }
      const session = {
        id: newId(),
        createdAt: new Date().toISOString(),
        // Recorded so a reader can tell which chain a run belongs to without
        // guessing from the outpoints.
        network: network.name,
        input: {
          negotiation,
          buyer: body.buyer ?? null,
          supplier: body.supplier ?? null,
          reference: body.reference ?? null,
        },
        compiled: { status: result.status, terms: result.terms, digest: result.digest, render: result.render, engine: result.engine },
        ratifications: [],
        sheet: null,
        checks: [],
        payment: null,
      };
      saveSession(session);
      json(res, 200, { status: "compiled", session: view(session), compiler: describeCompiler(result.engine) });
    },

    async get(res, id) {
      const session = loadSession(id);
      json(res, 200, view(session));
    },

    async sign(req, res, id) {
      const body = await readBody(req, 16 * 1024);
      const session = loadSession(id);
      if (!session.compiled?.terms) throw fail(409, "compile the sheet first");
      const role = String(body.role ?? "");
      if (!RATIFIER_ROLES.includes(role)) throw fail(400, `role must be one of ${RATIFIER_ROLES.join(", ")}`);
      const ratification = ratificationFromSignature({
        role,
        digest: session.compiled.digest,
        publicKey: body.public_key,
        signature: body.signature,
      });
      const check = verifySignature(ratification);
      if (!check.ok) throw fail(400, "that signature does not cover this sheet", { reasons: check.reasons });

      const others = (session.ratifications ?? []).filter((r) => r.role !== role);
      if (others.some((r) => r.lock_args === ratification.lock_args)) {
        throw fail(400, "the same key cannot sign as both parties", { reasons: ["one key, two roles"] });
      }
      session.ratifications = [...others, ratification].sort((a, b) => a.role.localeCompare(b.role));
      saveSession(session);
      json(res, 200, { ok: true, session: view(session) });
    },

    // Open the supplier's hold and pay into it. Two steps in one call because
    // the page shows one action ("commit the money"); the session records both.
    async fund(req, res, id) {
      rateLimit(req, "fund", 30, 60 * 60_000);
      globalFundLimit();
      const session = loadSession(id);
      guard(session, session.compiled?.terms, "compile the sheet first");
      guard(session, (session.ratifications ?? []).length === 2, "both parties must sign before money is committed");
      guard(session, !session.payment, "this session already has a hold");
      // Committing money we then cannot anchor would leave the payer's funds in
      // flight with no record of what they were for, so check first.
      const headroom = await anchorHeadroom();
      if (BigInt(headroom.largestShannons) < ANCHOR_FLOOR_SHANNONS) {
        throw fail(503, `the ${network.label} account this demo anchors with is short of capacity, so the record could not be anchored after the money was held. Nothing was committed; the operator tops the account up.`);
      }
      const terms = session.compiled.terms;
      const payment = await openSupplierHold({ terms, sessionId: session.id, expirySeconds: 1800 });
      session.payment = {
        ...payment,
        status: "open",
        usd_cents: terms.amount.cents,
        openedAt: new Date().toISOString(),
      };
      saveSession(session);
      const status = await payHold(session.payment);
      session.payment.status = status;
      session.payment.paidAt = new Date().toISOString();
      saveSession(session);
      json(res, 200, { ok: status === "Inflight" || status === "Success", status, session: view(session) });
    },

    async anchor(req, res, id) {
      const session = loadSession(id);
      guard(session, session.compiled?.terms, "compile the sheet first");
      guard(session, (session.ratifications ?? []).length === 2, "both parties must sign before anchoring");
      guard(session, session.payment, "commit the money before anchoring, so the sheet commits the payment hash");
      guard(session, !session.sheet, "the sheet is already anchored");
      const anchored = await anchorSheet({
        compiled: { status: "compiled", terms: session.compiled.terms, digest: session.compiled.digest },
        ratifications: session.ratifications,
        paymentHash: session.payment.paymentHash,
      });
      session.sheet = {
        outpoint: anchored.outpoint,
        txHash: anchored.txHash,
        paymentHash: anchored.paymentHash,
        paymentRail: anchored.paymentRail,
        anchorBlock: anchored.anchorBlock,
        frameBytes: anchored.frameBytes,
        verification: anchored.verification,
      };
      // Re-read the new record from the chain and run the deployed script over
      // it, so the page shows the script's verdict, not the writer's belief.
      const onChain = await fetchFrame(anchored.outpoint);
      const dryRun = await dryRunFrame(onChain.frame);
      session.sheet.dryRun = { accepted: dryRun.accepted, cycles: dryRun.cycles, frameBytes: onChain.frame.length };
      saveSession(session);
      json(res, 200, {
        ok: anchored.verification.ok && dryRun.accepted,
        reasons: anchored.verification.reasons,
        session: view(session),
      });
    },

    async check(req, res, id) {
      const body = await readBody(req, 64 * 1024);
      const session = loadSession(id);
      guard(session, session.sheet, "anchor the sheet before checking an invoice");
      const invoiceText = String(body.invoice ?? "").trim();
      if (invoiceText.length < 10) throw fail(400, "paste the invoice text");
      if (invoiceText.length > MAX_INVOICE) throw fail(400, "the invoice text is too long");
      const asOf = String(body.as_of ?? "").trim() || new Date().toISOString().slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(asOf)) throw fail(400, "as-of date must be YYYY-MM-DD");

      const invoice = await readInvoice(invoiceText, { config: compilerConfig() });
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
          session.checks.push({
            status: "review_needed",
            verdict: "review_needed",
            txHash: anchored.txHash,
            outpoint: anchored.outpoint,
            claim: anchored.claim,
            reasons: result.reasons,
            at: new Date().toISOString(),
          });
          saveSession(session);
          json(res, 200, { ok: false, verdict: "review_needed", reasons: result.reasons, anchored: { txHash: anchored.txHash }, session: view(session) });
          return;
        }
        session.checks.push({ status: "refused", reasons: result.reasons, at: new Date().toISOString() });
        saveSession(session);
        json(res, 200, { ok: false, verdict: null, reasons: result.reasons, due: result.due ?? null, invoice, session: view(session) });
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
      json(res, 200, {
        ok: true,
        verdict: result.verdict,
        due: result.due,
        checks: result.checks,
        claim: result.claim,
        anchored: { txHash: anchored.txHash, outpoint: anchored.outpoint, anchorBlock: anchored.anchorBlock },
        invoice,
        session: view(session),
      });
    },

    async settle(req, res, id) {
      const session = loadSession(id);
      guard(session, session.sheet, "anchor the sheet first");
      guard(session, session.payment, "commit the money first");
      const passed = [...(session.checks ?? [])].reverse().find((c) => c.status === "pass");
      guard(session, passed, "there is no passing check to settle against");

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
        json(res, 409, { ok: false, refused: true, reasons: gate.reasons, session: view(session) });
        return;
      }
      // Money does not move without the ledger moving with it: the retention
      // balance lives in a cell whose type script judges this draw. The dry run
      // happens before the hold is released, so a refusal costs nothing.
      const cents = Number(passed.claim?.amount_cents ?? 0);
      let ledgerState;
      try {
        ledgerState = await ensureLedger({ sheetDigest: session.compiled.digest, cap: BigInt(session.compiled.terms.amount.cents) });
        const planned = await advanceLedger({
          outPoint: ledgerState.outPoint,
          recordHex: ledgerState.recordHex,
          paymentHash: session.payment.paymentHash,
          cents,
          frameOutPoint: passed.outpoint,
          dryRun: true,
        });
        if (!planned.ok) {
          session.settlement = { at: new Date().toISOString(), ok: false, reasons: [{ code: "ledger_refused", detail: planned.message }] };
          saveSession(session);
          json(res, 409, { ok: false, refused: true, reasons: [{ code: "ledger_refused", detail: planned.message }], session: view(session) });
          return;
        }
      } catch (error) {
        const detail = String(error?.message ?? error).split("\n")[0].slice(0, 300);
        const reasons = error?.reasons ?? [{ code: "ledger_unavailable", detail }];
        session.settlement = { at: new Date().toISOString(), ok: false, reasons };
        saveSession(session);
        json(res, 409, { ok: false, refused: true, reasons, session: view(session) });
        return;
      }

      let settled;
      try {
        settled = await settleHold({ gate, payment: session.payment });
      } catch (error) {
        const message = String(error?.message ?? error);
        // The invoice can already be paid by an earlier attempt whose response
        // was lost, or whose ledger step failed after the money moved. That is a
        // settlement, not a failure: finish the ledger and record it.
        if (!/already paid|already settled/i.test(message)) throw error;
        settled = { settled: true, invoice: "Paid", payer: "Success", recovered: true };
      }
      let ledgerMove = null;
      try {
        ledgerMove = await advanceLedger({
          outPoint: ledgerState.outPoint,
          recordHex: ledgerState.recordHex,
          paymentHash: session.payment.paymentHash,
          cents,
          frameOutPoint: passed.outpoint,
        });
      } catch (error) {
        const message = String(error?.message ?? error).split("\n")[0];
        // An identical draw already in the pool is the draw, not a failure.
        ledgerMove = /DuplicatedTransaction|already exists/.test(message)
          ? { ok: true, pending: true, message: message.slice(0, 200) }
          : { ok: false, message: message.slice(0, 300) };
      }
      session.payment.status = settled.settled ? "Success" : settled.invoice;
      session.settlement = {
        at: new Date().toISOString(),
        ok: settled.settled,
        invoice: settled.invoice,
        payment: settled.payer,
        paymentHash: session.payment.paymentHash,
        ledger: ledgerMove,
      };
      saveSession(session);
      json(res, 200, { ok: settled.settled, settled: settled.settled, invoice: settled.invoice, payment: settled.payer, session: view(session) });
    },

    // A payer that withholds part of a settled check. The money has already
    // arrived, so the withheld part comes back as its own payment; the notice
    // anchors the arithmetic and binds both parties to the ten-day window.
    async dispute(req, res, id) {
      const session = loadSession(id);
      guard(session, session.settlement?.ok, "settle the check before disputing it");
      guard(session, !session.dispute, "this session already has a dispute");
      const passed = [...(session.checks ?? [])].reverse().find((c) => c.status === "pass");
      guard(session, passed, "there is no passing check to dispute");
      const body = await readBody(req, 16 * 1024);
      const noticeDate = String(body.notice_date ?? "").trim() || new Date().toISOString().slice(0, 10);
      const checkCents = Number(passed.claim?.amount_cents ?? 0);
      const evaluation = evaluateDispute({
        checkCents,
        disputedCents: body.disputed_cents,
        withheldCents: body.withheld_cents ?? body.disputed_cents,
        noticeDate,
        asOfDate: noticeDate,
      });
      if (!evaluation.ok) {
        throw fail(400, "that withholding is not lawful under the statute", { reasons: evaluation.reasons, lines: evaluation.reasons.map((r) => r.detail) });
      }
      const refund = await openRefundHold({ cents: evaluation.withheldCents, sessionId: session.id });
      const collected = await collectRefund(refund);
      const anchored = await anchorDispute({
        sheet: { digest: session.compiled.digest, outpoint: session.sheet?.outpoint ?? null },
        check: {
          outpoint: passed.outpoint ?? null,
          frame_hash: passed.outpoint ? null : null,
          verdict: passed.verdict ?? null,
        },
        notice: {
          notice_date: noticeDate,
          as_of_date: noticeDate,
          reason: String(body.reason ?? "").slice(0, 500) || "withholding under dispute",
          statutory_basis: String(body.statutory_basis ?? "").slice(0, 120) || undefined,
        },
        evaluation,
        refund: { payment_hash: refund.paymentHash, amount_shannons: refund.amountShannons },
        ratifications: session.ratifications ?? [],
      });
      const onChain = await fetchFrame(anchored.outpoint);
      const client = await makeClient();
      const { lock } = await providerAddress(client);
      const verification = verifyDisputeRecord(onChain.frame, {
        sheetDigest: session.compiled.digest,
        paymentHash: refund.paymentHash,
        providerArgs: lock.args,
      });
      const dryRun = await dryRunFrame(onChain.frame);
      session.dispute = {
        at: new Date().toISOString(),
        notice: {
          notice_date: noticeDate,
          disputed_cents: evaluation.disputedCents,
          withheld_cents: evaluation.withheldCents,
          cap_cents: evaluation.capCents,
          release_by: evaluation.releaseBy,
          reason: String(body.reason ?? "").slice(0, 500) || null,
          statutory_basis: String(body.statutory_basis ?? "").slice(0, 120) || evaluation.statute.cap.code,
        },
        lines: disputeLines(evaluation),
        refund: { paymentHash: refund.paymentHash, amountShannons: refund.amountShannons, paid: collected.paid, invoice: collected.invoice },
        anchor: { txHash: anchored.txHash, outpoint: anchored.outpoint, anchorBlock: anchored.anchorBlock, frameBytes: anchored.frameBytes },
        verification: { ok: verification.ok, reasons: verification.reasons },
        dryRun: { accepted: dryRun.accepted, cycles: dryRun.cycles, frameBytes: onChain.frame.length },
      };
      saveSession(session);
      json(res, 200, {
        ok: verification.ok && dryRun.accepted,
        reasons: verification.reasons,
        lines: session.dispute.lines,
        session: view(session),
      });
    },

    async receipt(req, res, id) {
      const session = loadSession(id);
      guard(session, session.sheet, "anchor the sheet first");
      const passed = [...(session.checks ?? [])].reverse().find((c) => c.status === "pass");
      guard(session, passed, "there is no passing check to receipt");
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
      json(res, 200, {
        ok: verified.ok,
        reasons: verified.reasons,
        summary: summariseReceipt(receipt),
        verdict: verified.verdict,
        due_date: verified.due_date,
        payment_hash: verified.payment_hash,
        settled: receipt.settlement.settled,
        receipt,
        session: view(session),
      });
    },
  };
}

export { validateTerms };
