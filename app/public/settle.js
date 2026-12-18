// The page is a thin client over /api/settle. Everything it displays comes back
// from the server after the server has read it from the chain; nothing here
// decides a verdict. The one thing this file does for itself is hold the two
// signing keys, which never leave the browser.
import { secp256k1 } from "@noble/curves/secp256k1.js";

const $ = (selector) => document.querySelector(selector);
const el = (tag, attrs = {}, ...children) => {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (key === "class") node.className = value;
    else if (key === "html") node.innerHTML = value;
    else if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
    else if (value !== null && value !== undefined) node.setAttribute(key, value);
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined) continue;
    node.appendChild(typeof child === "string" ? document.createTextNode(child) : child);
  }
  return node;
};

const short = (value, head = 10, tail = 6) => {
  const text = String(value ?? "");
  if (text.length <= head + tail + 3) return text;
  return `${text.slice(0, head)}…${text.slice(-tail)}`;
};

const bytes = (hex) => Uint8Array.from(String(hex).replace(/^0x/, "").match(/.{2}/g) ?? [], (b) => Number.parseInt(b, 16));
const toHex = (arr) => [...arr].map((b) => b.toString(16).padStart(2, "0")).join("");

const state = { session: null, health: null, busy: false, running: false };

/* ------------------------------------------------------------------ example */

const EXAMPLE = {
  negotiation: `From: Priya Raman, Calder Ridge Construction
To: Luis Vasquez, Vasquez Electric Inc.
Subject: CR-1187 retention release - Kestrel Point phase 2

Luis - the owner released retention on Kestrel Point phase 2 on 4 December. Your
subcontract CR-1187 carries a 5% retention on a subcontract price of USD 296,000,
so the retention balance being released to you is USD 14,800.00. There is no good
faith dispute open against any part of that balance and no backcharges are
outstanding.
We will pay the full retention balance net 10 from the invoice date, which is the
ten days the subcontract gives us after receiving the owner's retention payment.
Release is conditional on the retention balance stated in the subcontract ledger
and on no good faith dispute being open against it. Nothing else is withheld.
Invoice the retention balance net 10.`,
  buyer: "Calder Ridge Construction",
  supplier: "Vasquez Electric Inc.",
  reference: "CR-1187-RET",
  as_of: "2026-12-22",
};

const INVOICES = {
  pass: `INVOICE RE-4402
Vasquez Electric Inc.
Dated 2026-12-05
Client: Calder Ridge Construction
Project: Kestrel Point phase 2 - subcontract CR-1187
Retention release, 5% of a USD 296,000.00 subcontract price
Total due USD 14,800.00
Payment net 10`,
  terms: `INVOICE RE-4402
Vasquez Electric Inc.
Dated 2026-12-05
Client: Calder Ridge Construction
Project: Kestrel Point phase 2 - subcontract CR-1187
Retention release, 5% of a USD 296,000.00 subcontract price
Total due USD 14,800.00
Payment net 30`,
  amount: `INVOICE RE-4403
Vasquez Electric Inc.
Dated 2026-12-05
Client: Calder Ridge Construction
Project: Kestrel Point phase 2 - subcontract CR-1187
Retention release, 5% of a USD 296,000.00 subcontract price
Additional conduit reroute, field order 12: USD 2,400.00
Total due USD 17,200.00
Payment net 10`,
};

const SCENARIOS = {
  pass: ["Matching invoice", "Verify a $14,800 Net 10 invoice against the signed rule, then release the Fiber hold if the check passes."],
  terms: ["Changed payment term", "Show why Net 30 is refused, then check the corrected Net 10 invoice and release only after it passes."],
  amount: ["Extra charge", "Show why the $17,200 invoice is refused, then check the corrected $14,800 invoice and release only after it passes."],
};
const selectedScenario = () => $('input[name="scenario"]:checked').value;
const hasUnreleasedHold = () => Boolean(state.session?.payment && !state.session?.settlement?.ok);

/* --------------------------------------------------------------------- http */

async function api(path, { method = "GET", body } = {}) {
  const response = await fetch(path, {
    method,
    headers: body ? { "content-type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = { error: `the server returned ${response.status}` };
  }
  if (!response.ok) {
    const error = new Error(payload.error ?? `request failed (${response.status})`);
    error.payload = payload;
    throw error;
  }
  return payload;
}

/* --------------------------------------------------------------------- keys */

function keyFor(role) {
  const name = `settle.key.${role}`;
  let hex = localStorage.getItem(name);
  if (!hex) {
    hex = toHex(secp256k1.utils.randomSecretKey());
    localStorage.setItem(name, hex);
  }
  return hex;
}

function publicKeyFor(role) {
  return toHex(secp256k1.getPublicKey(bytes(keyFor(role)), true));
}

/** Sign the 32 bytes of the sheet digest. Layout on the wire: r || s || recovery. */
function signDigest(role, digestHex) {
  const signature = secp256k1.sign(bytes(digestHex), bytes(keyFor(role)), { format: "recovered", prehash: false });
  return toHex(signature.slice(1)) + toHex(signature.slice(0, 1));
}

/* ------------------------------------------------------------------- render */

function setBusy(button, busy, label) {
  state.busy = busy;
  if (button) {
    if (busy) {
      button.dataset.label ??= button.textContent;
      button.disabled = true;
      button.replaceChildren(el("span", { class: "spin" }), document.createTextNode(` ${label ?? "working"}`));
    } else {
      if (button.dataset.label) button.textContent = button.dataset.label;
    }
  }
  syncControls();
}

function syncControls() {
  const session = state.session;
  const busy = state.busy || state.running;
  const signed = new Set((session?.ratifications ?? []).map(r => r.role));
  const passed = session?.checks?.some(c => c.status === "pass");
  const enabled = {
    "#load-example": true,
    "#run-all": !hasUnreleasedHold(),
    "#compile": !hasUnreleasedHold(),
    '[data-sign="buyer"]': session?.compiled && !signed.has("buyer"),
    '[data-sign="supplier"]': session?.compiled && !signed.has("supplier"),
    "#reset-keys": signed.size === 0,
    "#fund": signed.size === 2 && !session.payment,
    "#anchor": session?.payment && !session.sheet,
    "#check": session?.sheet && !session.settlement?.ok,
    "#settle": passed && !session.settlement,
    "#receipt": passed,
    "#download-receipt": session?.receipt,
  };
  for (const [selector, allowed] of Object.entries(enabled)) $(selector).disabled = busy || !allowed;
  for (const button of document.querySelectorAll("[data-invoice]")) {
    button.disabled = busy || !session?.sheet || Boolean(session.settlement?.ok);
  }
  for (const choice of document.querySelectorAll('[name="scenario"]')) choice.disabled = busy;
}

function showError(error) {
  const extra = error?.payload?.reasons;
  $("#error-line").textContent = extra?.length ? `${error.message} — ${extra.join("; ")}` : error.message;
}

function clearError() {
  $("#error-line").textContent = "";
}

function kv(entries) {
  const dl = el("dl", { class: "kv" });
  for (const [key, value] of entries) {
    if (value === null || value === undefined || value === "") continue;
    dl.append(el("dt", {}, key), el("dd", {}, value));
  }
  return dl;
}

// The engine's reason codes carry the numbers that decided them; print those in
// the buyer's terms instead of dumping the detail object.
function reasonText(reason) {
  if (typeof reason === "string") return reason;
  const detail = reason.detail ?? {};
  if (reason.code === "terms_conflict" && detail.invoice_terms_days !== undefined) {
    return `the sheet says net ${detail.ratified_terms_days}, the invoice says net ${detail.invoice_terms_days}`;
  }
  if (reason.code === "amount_mismatch" && detail.ratified) {
    return `the sheet says ${detail.ratified}, the invoice says ${detail.invoice}`;
  }
  if (reason.code === "amount_exceeds_cap" && detail.cap) {
    return `signed cap: ${detail.cap}; invoice: ${detail.invoice}`;
  }
  if (reason.code === "due_date_mismatch" && detail.due_date) {
    return `the invoice implies ${detail.due_date}, the sheet implies ${detail.expected ?? "another date"}`;
  }
  return reason.message ?? String(reason);
}

function reasonsList(reasons) {
  if (!reasons?.length) return null;
  return el("ul", { class: "reasons" }, reasons.map((r) => el("li", {}, reasonText(r))));
}

function result(node, kind, ...children) {
  node.hidden = false;
  node.className = `result${kind ? ` ${kind}` : ""}`;
  node.replaceChildren(...children.flat().filter(Boolean));
}

/* ------------------------------------------------------------------ status */

async function loadHealth() {
  try {
    // The signer screen replaces the page body, so the chips are gone: skip both
    // before the request and after it, because the body changes while it is out.
    if (state.signerOnly || !$("#chip-chain")) return;
    const health = await api("/api/settle/health");
    if (state.signerOnly) return;
    state.health = health;
    const chain = $("#chip-chain");
    if (health.chain?.reachable) {
      const label = networkLabel(health.network ?? health.chain.network);
      chain.textContent = label ? `chain · ${label} tip ${Number(health.chain.tip).toLocaleString()}` : "chain · network unconfirmed";
      chain.className = label ? "chip ok" : "chip warn";
    } else {
      chain.textContent = "chain · unreachable";
      chain.className = "chip bad";
    }
    const fiber = $("#chip-fiber");
    const payer = health.fiber?.payer?.reachable;
    const supplier = health.fiber?.supplier?.reachable;
    fiber.textContent = payer && supplier ? "fiber · payer and supplier nodes answering" : `fiber · ${supplier ? "payer" : "supplier"} node not answering`;
    fiber.className = payer && supplier ? "chip ok" : "chip bad";
    const engine = $("#chip-engine");
    engine.textContent = health.compiler?.simulated ? "compiler · deterministic" : `compiler · ${health.compiler?.model ?? "model"}`;
    engine.className = health.compiler?.simulated ? "chip warn" : "chip ok";
    const available = liveNetwork(health);
    $("#run-mode").textContent = available ? `CKB ${available} · Fiber · No USD moves` : "Live run unavailable · Network not confirmed";
    $("#fund-hint").textContent = health.fx
      ? `${health.fx.ckb_per_usd} CKB per USD, fixed for this demo (not a market rate).`
      : "";
  } catch (error) {
    if (state.signerOnly) return;
    state.health = null;
    $("#chip-chain").textContent = "chain · unknown";
    $("#chip-chain").className = "chip bad";
    $("#run-mode").textContent = "Live run unavailable · Network not confirmed";
    showError(error);
  }
}

/* ------------------------------------------------------------------ render */

const STEPS = ["negotiation", "sheet", "sign", "fund", "anchor", "check", "settle", "receipt"];

function networkLabel(name) {
  return { "ckb-testnet": "testnet", "ckb-devnet": "devnet" }[name] ?? null;
}

function ledgerStatus(ledger) {
  if (ledger?.ok === false) return { label: "Write failed", note: "Fiber was released. Do not send another payment to fix the ledger." };
  if (ledger?.onChain && ledger.ok) return { label: "Confirmed on CKB", confirmed: true };
  if (ledger?.alreadyDrawn && ledger.ok) return { label: "Draw already recorded", confirmed: true };
  if (ledger?.ok && (ledger.pending || ledger.txHash)) return { label: "Submitted; confirmation not observed" };
  return { label: "Not verified in this run" };
}

function stageIndex(stage) {
  if (!stage || stage === "empty") return 0;
  if (stage === "compiled") return 1;
  if (stage === "ratified") return 3;
  if (stage === "funded") return 4;
  if (stage === "anchored") return 5;
  if (stage === "checked") return 6;
  if (stage === "settled") return 7;
  if (stage === "receipt") return 8;
  return 0;
}

function render(session) {
  if (state.session?.id !== session.id) {
    for (const id of ["compile", "sheet", "sign", "fund", "anchor", "check", "settle", "receipt", "gate"]) {
      const output = $(`#${id}-out`);
      output.hidden = true;
      output.replaceChildren();
    }
    $("#download-receipt").hidden = true;
    $("#fund").textContent = "Open the hold and pay into it";
    $("#anchor").textContent = "Anchor the sheet";
    $("#settle").textContent = "Release the money";
  }
  state.session = session;
  const stage = session.stage;
  const index = stageIndex(stage);

  for (const [position, step] of STEPS.entries()) {
    const card = $(`#step-${step}`);
    const done = position < index;
    card.classList.toggle("locked", !done && position !== index);
  }
  const activeStage = index < 5 ? 0 : index === 5 ? 1 : 2;
  for (const link of document.querySelectorAll(".rail a")) {
    if (Number(link.dataset.stage) === activeStage) link.setAttribute("aria-current", "step");
    else link.removeAttribute("aria-current");
  }

  $("#session-line").textContent = `session ${session.id} · ${stage}${session.compiled?.terms?.reference ? ` · ${session.compiled.terms.reference}` : ""}`;

  // 2 · sheet
  if (session.compiled) {
    const terms = session.compiled.terms;
    const engine = session.compiled.engine ?? {};
    result(
      $("#sheet-out"),
      engine.simulated ? "warn" : "ok",
      el("pre", { class: "sheet" }, session.compiled.render),
      kv([
        ["digest", session.compiled.digest],
        ["reference", terms.reference],
        ["amount", `${terms.amount.rule === "up_to" ? "up to " : ""}$${(terms.amount.cents / 100).toFixed(2)} ${terms.currency}`],
        ["due", terms.due.rule === "net_days" ? `net ${terms.due.days} days from the invoice date` : terms.due.rule === "explicit_date" ? `on ${terms.due.date}` : terms.due.rule],
        ["late fee", terms.late_fee?.rule ?? "none"],
        ["delivery", terms.delivery?.condition ?? "not stated"],
        ["compiled by", `${engine.id ?? "unknown"}${engine.simulated ? " (deterministic fallback)" : ""}`],
        ["text hash", terms.source?.text_hash],
      ]),
      el("p", { class: "hint" }, "Signing the digest is signing these bytes. Change one character and the digest changes, so the old signature no longer covers the sheet."),
    );
    const engineChip = $("#chip-engine");
    if (engine.simulated && state.health?.compiler && !state.health.compiler.simulated) {
      engineChip.textContent = "compiler · deterministic fallback used";
      engineChip.className = "chip warn";
    }
  }

  // 3 · signatures
  const signed = new Set((session.ratifications ?? []).map((r) => r.role));
  for (const role of ["buyer", "supplier"]) {
    const card = $(`#signer-${role}`);
    card.classList.toggle("signed", signed.has(role));
    const button = card.querySelector("button");
    const keyCell = $(`#${role}-key`);
    const ratification = (session.ratifications ?? []).find((r) => r.role === role);
    if (ratification) {
      button.disabled = true;
      button.textContent = "signed";
      keyCell.textContent = `${short(ratification.public_key, 12, 8)} · lock args ${short(ratification.lock_args, 8, 6)}`;
    } else if (session.compiled) {
      button.disabled = false;
      button.textContent = `Sign the sheet as ${role}`;
      const stored = localStorage.getItem(`settle.key.${role}`);
      keyCell.textContent = stored ? `${short(publicKeyFor(role), 12, 8)} · in this browser, not yet used` : "not created yet";
    }
    // Two parties, two devices: any unsigned role can be signed elsewhere.
    card.querySelector(".handoff")?.remove();
    if (!ratification && session.compiled) {
      card.append(el("p", { class: "hint handoff" },
        "or open this on the other party's device: ",
        el("a", { href: handoffLink(role, session.id) }, `sign as ${role} there`)));
    }
  }
  if (signed.size === 2) {
    result(
      $("#sign-out"),
      "ok",
      el("h3", {}, "Both parties signed the same digest"),
      kv([
        ["digest", session.compiled.digest],
        ["buyer key", (session.ratifications ?? []).find((r) => r.role === "buyer")?.public_key],
        ["supplier key", (session.ratifications ?? []).find((r) => r.role === "supplier")?.public_key],
        ["checked", session.ratification?.ok ? "both signatures recover to their stated keys" : (session.ratification?.reasons ?? []).join("; ")],
      ]),
    );
  }

  // 4 · money
  if (session.payment) {
    result(
      $("#fund-out"),
      session.payment.status === "Success" ? "ok" : "warn",
      el("h3", {}, session.payment.status === "Success" ? "Released" : "Held in flight"),
      kv([
        ["amount", `${session.payment.amountCkb} for $${(session.payment.usd_cents / 100).toFixed(2)}`],
        ["payment hash", session.payment.paymentHash],
        ["payer status", session.payment.status],
        ["payee", "the supplier's own Fiber node"],
        ["fx", `${session.payment.fx?.ckb_per_usd} CKB per USD (${session.payment.fx?.source ?? "operator constant"})`],
        ["expires", session.payment.expiresAt],
      ]),
      el("p", { class: "hint" }, "The buyer's balance is already debited. Nothing can move this to the supplier until the preimage is released, and the preimage waits for a passing check."),
    );
    $("#fund").disabled = true;
    $("#fund").textContent = "money committed";
  }

  // 5 · anchor
  if (session.sheet) {
    const sheet = session.sheet;
    result(
      $("#anchor-out"),
      sheet.dryRun?.accepted ? "ok" : "bad",
      el("h3", {}, sheet.dryRun?.accepted ? "Anchored, and the deployed verifier accepts it" : "Anchored, but the verifier refused it"),
      kv([
        ["transaction", sheet.txHash],
        ["outpoint", `${sheet.outpoint?.txHash}:${sheet.outpoint?.index}`],
        ["block", sheet.anchorBlock],
        ["frame", `${sheet.frameBytes} bytes`],
        ["script verdict", sheet.dryRun ? `${sheet.dryRun.accepted ? "accepted" : "rejected"} · ${Number(sheet.dryRun.cycles).toLocaleString()} cycles` : "not run"],
        ["payment hash committed", sheet.paymentHash],
      ]),
    );
    $("#anchor").disabled = true;
    $("#anchor").textContent = "sheet anchored";
  }

  // 6 · checks
  const checks = session.checks ?? [];
  if (checks.length) {
    const nodes = checks.map((check) => {
      const kind = check.status === "pass" ? "ok" : check.status === "refused" ? "bad" : "warn";
      const title = check.status === "pass"
        ? `Matches signed terms · ${String(check.verdict ?? "").replaceAll("_", " ")}${check.claim?.due_date ? ` · due ${check.claim.due_date}` : ""}`
        : check.status === "refused"
          ? "Refused before anchoring"
          : "Unreadable · anchored as a review";
      return el(
        "div",
        { class: `result ${kind}` },
        el("h3", {}, title),
        reasonsList(check.reasons),
        kv([
          ["invoice", check.invoice ? `${check.invoice.date} · $${(check.invoice.amount_cents / 100).toFixed(2)} · net ${check.invoice.stated_terms_days ?? "?"}` : null],
          ["claim", check.claim ? `invoice ${check.claim.invoice_date} + ${check.claim.terms_days}d = ${check.claim.due_date} (as of ${check.claim.as_of})` : null],
          ["verdict code", check.claim ? String(check.claim.verdict_code) : null],
          ["anchored", check.txHash],
        ]),
      );
    });
    const out = $("#check-out");
    out.hidden = false;
    out.className = "result";
    out.replaceChildren(...nodes);
  }

  // 7 · settlement
  if (session.settlement) {
    const s = session.settlement;
    const ledger = ledgerStatus(s.ledger);
    result(
      $("#settle-out"),
      s.ok ? ledger.confirmed ? "ok" : "warn" : "bad",
      el("h3", {}, s.ok ? ledger.confirmed ? "Payment and ledger recorded" : "Payment released · ledger not confirmed" : "The gate refused to release"),
      s.ok
        ? kv([
          ["Fiber payment", s.invoice],
          ["CKB ledger", ledger.label],
          ["Ledger transaction", s.ledger?.txHash],
          ["payer", s.payment],
          ["payment hash", s.paymentHash],
          ["at", s.at],
        ])
        : reasonsList(s.reasons),
      s.ok && ledger.note ? el("p", { class: "hint" }, ledger.note) : null,
    );
    $("#settle").disabled = true;
    $("#settle").textContent = s.ok ? "released" : "refused";
  }

  // 8 · receipt
  if (session.receipt && session.receipt_summary) {
    const r = session.receipt;
    result(
      $("#receipt-out"),
      "ok",
      el("h3", {}, "Receipt: agreement and invoice records verified"),
      el("p", {}, session.receipt_summary),
      kv([
        ["session", r.session],
        ["sheet", `${r.sheet.outpoint.txHash}:${r.sheet.outpoint.index}`],
        ["check", `${r.check.outpoint.txHash}:${r.check.outpoint.index}`],
        ["sheet digest", r.sheet.digest],
        ["ratified by", (r.sheet.ratified_by ?? []).map((x) => x.role).join(" and ")],
        ["verdict", `${r.check.verdict} · due ${r.check.claim.due_date}`],
        ["amount", `$${(r.sheet.terms.amount.cents / 100).toFixed(2)} ${r.sheet.terms.currency}`],
        ["due rule", r.sheet.terms.due.rule === "net_days" ? `net ${r.sheet.terms.due.days}` : r.sheet.terms.due.rule],
        ["payment", `${r.payment.payment_hash} · ${r.payment.amount_shannons} shannons`],
        ["settled", r.settlement.settled ? `yes · ${r.settlement.invoice_status}/${r.settlement.payment_status}` : "no"],
        ["CKB ledger", ledgerStatus(session.settlement?.ledger).label],
      ]),
      el("p", { class: "hint" }, "Anyone holding this record can re-read both outpoints and check the same things; that is what verify-receipt does."),
      ...disputeNodes(session, checks),
    );
    $("#download-receipt").hidden = false;
  }

  renderProof(session);
  syncControls();
}

/* ---------------------------------------------------- what the run produced */

const usd = (cents) => `$${(Number(cents) / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const dueRule = (due) => due?.rule === "net_days" ? `Invoice date + ${due.days} days` : due?.rule === "explicit_date" ? `On ${due.date}` : String(due?.rule ?? "not stated");
const proofHeading = (id, number, label) => el("h3", { id }, el("span", { "aria-hidden": "true" }, number), ` ${label}`);

function explorerLink(session, hash, label) {
  if (!hash || (session.network ?? state.health?.network) !== "ckb-testnet") return null;
  return el("a", { href: `https://testnet.explorer.nervos.org/transaction/${hash}` }, `${label} `, el("span", { "aria-hidden": "true" }, "↗"));
}

function checkItem(check, terms) {
  const [label, kind] = check.status === "pass" ? ["Matches signed terms", "ok"]
    : check.status === "refused" ? ["Refused · nothing anchored", "bad"]
      : ["Unreadable · anchored as a review", "warn"];
  const item = el("div", { class: "check-item" }, el("span", { class: `proof-state ${kind}` }, label));
  if (check.invoice) {
    const cap = terms.amount.rule === "up_to";
    const signedTerm = terms.due.rule === "net_days" ? `Net ${terms.due.days}` : dueRule(terms.due);
    const invoiceTerm = check.invoice.stated_terms_days == null ? "Not stated" : `Net ${check.invoice.stated_terms_days}`;
    const rows = [
      ["Amount", `${cap ? "Up to " : ""}${usd(terms.amount.cents)}`, usd(check.invoice.amount_cents),
        cap ? Number(check.invoice.amount_cents) > Number(terms.amount.cents) : Number(check.invoice.amount_cents) !== Number(terms.amount.cents)],
      ["Term", signedTerm, invoiceTerm, terms.due.rule === "net_days" && check.invoice.stated_terms_days != null && Number(check.invoice.stated_terms_days) !== Number(terms.due.days)],
    ];
    item.append(el("table", { class: "proof-compare" },
      el("caption", { class: "sr-only" }, "Signed terms compared with the invoice reading"),
      el("thead", {}, el("tr", {}, ...["Field", "Signed", "Invoice"].map((name) => el("th", { scope: "col" }, name)))),
      el("tbody", {}, rows.map(([name, signed, invoice, differs]) =>
        el("tr", {}, el("th", { scope: "row" }, name), el("td", {}, signed), el("td", { class: differs ? "different" : null }, invoice))))));
  }
  const reasons = reasonsList(check.reasons);
  if (reasons) item.append(reasons);
  if (check.status === "pass") {
    item.append(el("p", { class: "verdict-line" }, `Verdict: ${String(check.verdict ?? "").replaceAll("_", " ")}${check.claim?.due_date ? ` · due ${check.claim.due_date}` : ""}`));
  }
  return item;
}

// Replaces the saved Dec 18 run with the session on screen. Every value is read
// from the session the server returned; nothing here decides a verdict.
function renderProof(session) {
  if (!session.compiled || !$("#proof-rule")) return;
  const { terms, engine = {}, digest } = session.compiled;
  const checks = session.checks ?? [];
  const passed = [...checks].reverse().find((check) => check.status === "pass");
  const signed = (session.ratifications ?? []).length;
  const payment = session.payment;
  const settlement = session.settlement;
  const ledger = ledgerStatus(settlement?.ledger);
  const onTestnet = (session.network ?? state.health?.network) === "ckb-testnet";

  $("#proof-origin").textContent = `Live run · ${short(session.id, 8, 4)} · ${terms.reference}${onTestnet ? " · CKB testnet" : ""}`;
  $("#proof-note").textContent = "This panel now shows your session as it progresses. Reload the page to see the saved run again.";

  $("#proof-rule").replaceChildren(
    proofHeading("proof-rule-title", "01", "The rule the AI drafted"),
    el("pre", { class: "sheet", tabindex: "0" }, session.compiled.render),
    kv([
      ["Amount rule", `${terms.amount.rule === "up_to" ? "Up to" : "Exactly"} ${usd(terms.amount.cents)}`],
      ["Due date rule", dueRule(terms.due)],
      ["Drafted by", engine.simulated ? "Deterministic fallback (no model)" : engine.id ?? "unknown"],
      ["Signed by", signed === 2 ? "Buyer and supplier" : `${signed} of 2 signatures`],
      ["Digest", short(digest, 10, 6)],
    ]),
    el("p", { class: "note" }, "Both parties sign this digest. The model never approves or pays."),
    explorerLink(session, session.sheet?.txHash, "Signed sheet on CKB"),
  );

  $("#proof-check").replaceChildren(
    proofHeading("proof-check-title", "02", "The invoice against the rule"),
    ...(checks.length
      ? checks.map((check) => checkItem(check, terms))
      : [el("p", { class: "note" }, "No invoice has been checked yet. The engine compares the invoice with the signed rule. The model cannot approve release.")]),
    explorerLink(session, passed?.txHash, "Invoice check on CKB"),
  );

  $("#proof-release").replaceChildren(
    proofHeading("proof-release-title", "03", "The payment and the record"),
    kv([
      ["Fiber hold", payment ? `${payment.amountCkb} ${settlement?.ok || payment.status === "Success" ? "released" : "held in flight"}` : "Not funded yet"],
      ["Release gate", settlement ? (settlement.ok ? "Passed" : "Refused") : "Waiting for a passing check"],
      ["CKB ledger", settlement?.ok ? ledger.label : "Not drawn yet"],
    ]),
    el("p", { class: "note" }, "The hold releases only after a verified passing check, at a fixed demo rate. No USD moves."),
    explorerLink(session, settlement?.ledger?.txHash, "Ledger draw on CKB"),
  );
}
// A settled check can still be partly withheld. The notice is its own anchored
// record: the arithmetic, the two signatures, and the ten days the statute
// gives before the money is late.
function disputeNodes(session, checks) {
  const passed = [...(checks ?? [])].reverse().find((c) => c.status === "pass");
  if (session.dispute) {
    const d = session.dispute;
    return [
      el("h3", {}, "A dispute, anchored"),
      el("p", {}, `${d.notice.reason ?? "withholding"} · ${d.notice.statutory_basis}`),
      kv([
        ["disputed", `$${(d.notice.disputed_cents / 100).toFixed(2)}`],
        ["withheld", `$${(d.notice.withheld_cents / 100).toFixed(2)} of a $${(d.notice.cap_cents / 100).toFixed(2)} cap`],
        ["due by", d.notice.release_by],
        ["notice", `${d.anchor.txHash}:${d.anchor.outpoint.index} · block ${d.anchor.anchorBlock}`],
        ["refund paid", `${d.refund.paid} · ${d.refund.paymentHash}`],
        ["the chain says", d.dryRun.accepted ? `accepted · ${d.dryRun.cycles} cycles` : "rejected"],
      ]),
      el("p", { class: "hint" }, d.lines.join(" ")),
    ];
  }
  const cents = Number(passed?.claim?.amount_cents ?? 0);
  if (!session.settlement?.settled || !cents) return [];
  const disputed = Math.round(cents * 0.162);
  const withheld = Math.floor(disputed * 1.5);
  return [
    el("h3", {}, "Withhold part of it"),
    el("p", {}, `A payer that disputes $${(disputed / 100).toFixed(2)} may withhold up to $${(withheld / 100).toFixed(2)}: 150% of the disputed amount, for ten days.`),
    el("button", { class: "ghost", onclick: "window.__disputeNotice()" }, "anchor the notice"),
  ];
}

async function disputeNotice() {
  clearError();
  const session = state.session;
  const passed = [...(session?.checks ?? [])].reverse().find((c) => c.status === "pass");
  const cents = Number(passed?.claim?.amount_cents ?? 0);
  const disputed = Math.round(cents * 0.162);
  try {
    const payload = await api(`/api/settle/sessions/${session.id}/dispute`, {
      method: "POST",
      body: {
        disputed_cents: disputed,
        withheld_cents: Math.floor(disputed * 1.5),
        reason: "backcharge for rework on the loading bay",
        notice_date: new Date().toISOString().slice(0, 10),
      },
    });
    render(payload.session);
  } catch (error) {
    showError(error);
    if (error.payload?.session) render(error.payload.session);
  }
}

window.__disputeNotice = disputeNotice;

function remember(id) {
  history.replaceState(null, "", `#s=${id}`);
}

async function refresh(id) {
  const session = await api(`/api/settle/sessions/${id}`);
  render(session);
  return session;
}

/* ------------------------------------------------------------------ actions */

async function compile() {
  clearError();
  const button = $("#compile");
  const negotiation = $("#negotiation").value.trim();
  if (negotiation.length < 20) {
    showError(new Error("paste the negotiation first"));
    return null;
  }
  setBusy(button, true, "reading the thread");
  try {
    const payload = await api("/api/settle/sessions", {
      method: "POST",
      body: {
        negotiation,
        buyer: $("#buyer").value.trim() || undefined,
        supplier: $("#supplier").value.trim() || undefined,
        reference: $("#reference").value.trim() || undefined,
        as_of: $("#as-of").value.trim() || undefined,
      },
    });
    if (payload.status !== "compiled") {
      const out = $("#compile-out");
      const questions = payload.questions ?? [];
      const refusals = payload.reasons ?? [];
      result(
        out,
        payload.status === "needs_clarification" ? "warn" : "bad",
        el("h3", {}, payload.status === "needs_clarification" ? "The compiler needs an answer before it will write a sheet" : "The compiler refused this text"),
        questions.length ? el("ul", { class: "reasons" }, questions.map((q) => el("li", {}, q.question ?? q.message ?? String(q)))) : null,
        reasonsList(refusals),
        el("p", { class: "hint" }, "No sheet, no signature, no money. An unstated term is never filled in with a default."),
      );
      return;
    }
    remember(payload.session.id);
    render(payload.session);
    if (!state.running) $("#step-sheet").scrollIntoView({ block: "start" });
    return payload.session;
  } catch (error) {
    showError(error);
  } finally {
    setBusy(button, false);
  }
}

async function sign(role) {
  clearError();
  const session = state.session;
  if (!session?.compiled) return;
  const button = document.querySelector(`[data-sign="${role}"]`);
  setBusy(button, true, "signing");
  try {
    const payload = await api(`/api/settle/sessions/${session.id}/sign`, {
      method: "POST",
      body: {
        role,
        public_key: publicKeyFor(role),
        signature: signDigest(role, session.compiled.digest),
      },
    });
    render(payload.session);
  } catch (error) {
    showError(error);
  } finally {
    setBusy(button, false);
    render(state.session);
  }
}

/* ------------------------------------------------------ signing on two devices */

// The one-click run signs both roles in this browser so a judge can watch it end
// to end. A real settlement has two parties, so the signer also opens as its own
// screen: /settle?sign=supplier#s=<session> can be handed to the other device,
// where it makes its own key, signs the same digest, and posts only that.
function handoffLink(role, sessionId) {
  return `${location.origin}/settle?sign=${role}#s=${sessionId}`;
}

function signMode(role, sessionId) {
  if (!["buyer", "supplier"].includes(role)) return false;
  document.title = `Sign as ${role} · Arrha`;
  state.signerOnly = true;
  const app = el("main", { class: "signer-screen" });
  document.body.replaceChildren(app);

  const show = (session) => {
    const terms = session?.compiled?.terms;
    if (!terms) {
      app.replaceChildren(
        el("h1", {}, "Nothing to sign yet"),
        el("p", {}, "The sheet has not been compiled for this session."),
        el("a", { class: "cta", href: "/settle" }, "open the working page"),
      );
      return;
    }
    const already = (session.ratifications ?? []).find((r) => r.role === role);
    const button = el("button", { class: "primary", type: "button" }, already ? "signed" : `Sign as ${role} in this browser`);
    button.disabled = Boolean(already);
    button.addEventListener("click", async () => {
      button.disabled = true;
      try {
        const payload = await api(`/api/settle/sessions/${session.id}/sign`, {
          method: "POST",
          body: { role, public_key: publicKeyFor(role), signature: signDigest(role, session.compiled.digest) },
        });
        show(payload.session);
      } catch (error) {
        button.disabled = false;
        app.append(el("p", { class: "error" }, error.message));
      }
    });

    app.replaceChildren(
      el("p", { class: "hint" }, "This device signs one role only"),
      el("h1", {}, `Sign this sheet as the ${role}`),
      el("p", {}, `${terms.reference} · ${terms.parties?.supplier?.name ?? "supplier"} → ${terms.parties?.buyer?.name ?? "buyer"} · $${(terms.amount.cents / 100).toFixed(2)} ${terms.currency}`),
      el("dl", { class: "kv" },
        el("div", {}, el("dt", {}, "digest"), el("dd", {}, session.compiled.digest)),
        el("div", {}, el("dt", {}, "key"), el("dd", { id: `${role}-key-signer` }, already ? short(already.public_key, 12, 8) : "a key will be made in this browser")),
      ),
      button,
      already ? el("p", { class: "hint" }, "Signed. Go back to the device that opened the run; it will pick this up on its next read of the session.") : null,
      el("p", { class: "hint" }, "This page holds no funds and can do nothing else with the session: it may only add this role's signature."),
      el("a", { class: "cta", href: `/settle#s=${session.id}` }, "back to the run"),
    );
  };

  (async () => {
    try {
      show(await api(`/api/settle/sessions/${sessionId}`));
    } catch (error) {
      app.replaceChildren(el("h1", {}, "That session could not be read"), el("p", { class: "error" }, error.message));
    }
  })();
  return true;
}

async function fund() {
  clearError();
  const button = $("#fund");
  setBusy(button, true, "committing the money");
  try {
    const payload = await api(`/api/settle/sessions/${state.session.id}/fund`, { method: "POST" });
    render(payload.session);
  } catch (error) {
    showError(error);
  } finally {
    setBusy(button, false);
    if (state.session) render(state.session);
  }
}

async function anchor() {
  clearError();
  const button = $("#anchor");
  setBusy(button, true, "anchoring");
  try {
    const payload = await api(`/api/settle/sessions/${state.session.id}/anchor`, { method: "POST" });
    render(payload.session);
  } catch (error) {
    showError(error);
  } finally {
    setBusy(button, false);
    if (state.session) render(state.session);
  }
}

async function check() {
  clearError();
  const invoice = $("#invoice").value.trim();
  if (invoice.length < 10) {
    showError(new Error("paste the invoice first"));
    return;
  }
  const button = $("#check");
  setBusy(button, true, "reading the invoice");
  try {
    const payload = await api(`/api/settle/sessions/${state.session.id}/check`, {
      method: "POST",
      body: { invoice, as_of: $("#as-of").value.trim() || undefined },
    });
    render(payload.session);
  } catch (error) {
    showError(error);
  } finally {
    setBusy(button, false);
    if (state.session) render(state.session);
  }
}

async function settle() {
  clearError();
  const button = $("#settle");
  setBusy(button, true, "re-reading the chain");
  try {
    const payload = await api(`/api/settle/sessions/${state.session.id}/settle`, { method: "POST" });
    render(payload.session);
  } catch (error) {
    showError(error);
    if (error.payload?.session) render(error.payload.session);
  } finally {
    setBusy(button, false);
    if (state.session) render(state.session);
  }
}

async function receipt() {
  clearError();
  const button = $("#receipt");
  setBusy(button, true, "assembling and verifying");
  try {
    const payload = await api(`/api/settle/sessions/${state.session.id}/receipt`, { method: "POST" });
    render(payload.session);
  } catch (error) {
    showError(error);
  } finally {
    setBusy(button, false);
    if (state.session) render(state.session);
  }
}

/* ------------------------------------------------------------ one-click run */

function must(condition, message) {
  if (!condition) throw new Error(message);
}

const signedBy = (role) => (state.session?.ratifications ?? []).some((r) => r.role === role);

async function checked(invoice) {
  $("#invoice").value = invoice;
  const before = (state.session?.checks ?? []).length;
  await check();
  const checks = state.session?.checks ?? [];
  must(checks.length > before, "the check left no record");
  return checks.at(-1);
}

const AGREEMENT_STEPS = [
  {
    label: "Load the retention case",
    run: () => {
      loadExample();
      return "the owner released retention on 4 December; $14,800.00 is due net 10";
    },
  },
  {
    label: "Compile the thread into a sheet",
    run: async () => {
      const session = await compile();
      must(session?.compiled, "the compiler produced no new sheet");
      const { terms, engine } = state.session.compiled;
      const reader = engine?.simulated ? "deterministic reader" : engine?.id ?? "reader not reported";
      return `${terms.reference} · $${(terms.amount.cents / 100).toFixed(2)} · net ${terms.due.days} · ${reader}`;
    },
  },
  {
    label: "Sign as the buyer",
    run: async () => {
      await sign("buyer");
      must(signedBy("buyer"), "the buyer signature did not land");
      return "key generated in this browser";
    },
  },
  {
    label: "Sign as the supplier",
    run: async () => {
      await sign("supplier");
      must(signedBy("supplier"), "the supplier signature did not land");
      return "both signatures cover the same digest";
    },
  },
  {
    label: "Commit the money to a hold",
    run: async () => {
      await fund();
      const payment = state.session?.payment;
      must(payment?.status === "Inflight" || payment?.status === "Success", "Fiber did not report the hold funded. Review the session before retrying.");
      return `${payment.amountCkb} held in flight · ${short(payment.paymentHash)}`;
    },
  },
  {
    label: "Anchor the sheet on the chain",
    run: async () => {
      await anchor();
      const sheet = state.session?.sheet;
      must(sheet?.verification?.ok && sheet.dryRun?.accepted, "the signed sheet is not verified on CKB");
      return `tx ${short(sheet.txHash)} · verifier accepted`;
    },
  },
];
const RELEASE_STEPS = [
  {
    label: "Release the hold",
    run: async () => {
      await settle();
      const settlement = state.session?.settlement;
      must(settlement?.ok, "the gate did not release the money");
      const ledger = ledgerStatus(settlement.ledger);
      return {
        text: `Fiber ${settlement.invoice} · CKB ledger: ${ledger.label}`,
        status: ledger.confirmed ? "Complete" : "Ledger unconfirmed",
      };
    },
  },
  {
    label: "Assemble and verify the receipt",
    run: async () => {
      await receipt();
      const record = state.session?.receipt;
      must(record, "no receipt was assembled");
      return `re-read from ${short(record.sheet.outpoint.txHash, 8, 4)} and ${short(record.check.outpoint.txHash, 8, 4)}`;
    },
  },
];

function buildBoard(scenario) {
  const checks = [];
  if (scenario !== "pass") {
    checks.push({
      label: scenario === "terms" ? "Check the Net 30 invoice" : "Check the invoice with an extra charge",
      run: async () => {
        const record = await checked(INVOICES[scenario]);
        const reason = scenario === "terms" ? "terms_conflict" : "amount_mismatch";
        must(record.status === "refused" && record.reasons?.some(item => item.code === reason),
          "The expected refusal was not observed. The run stopped before release.");
        return { text: record.reasons.map(reasonText).join("; "), status: "Refused as expected" };
      },
    });
  }
  checks.push({
    label: scenario === "pass" ? "Check the matching invoice" : "Check the corrected invoice",
    run: async () => {
      const record = await checked(INVOICES.pass);
      must(record.status === "pass", `the matching invoice did not pass (${record.status})`);
      return `Matched · ${record.verdict}${record.claim?.due_date ? ` · due ${record.claim.due_date}` : ""}`;
    },
  });
  return [["agreement", AGREEMENT_STEPS], ["check", checks], ["release", RELEASE_STEPS]].flatMap(([column, steps]) => {
    const list = $(`#board-${column}`);
    list.replaceChildren();
    return steps.map(step => {
      const status = el("span", { class: "board-state" }, "Queued");
      const detail = el("small", { class: "detail" });
      const row = el("li", {}, status, el("strong", {}, step.label), detail);
      list.append(row);
      return { step, row, status, detail };
    });
  });
}

function liveNetwork(health) {
  if (!health?.chain?.reachable || !health?.fiber?.payer?.reachable || !health?.fiber?.supplier?.reachable) return null;
  return networkLabel(health.network ?? health.chain.network);
}

async function runAll(scenario, confirmedNetwork) {
  if (state.running || state.busy || hasUnreleasedHold() || !confirmedNetwork) return;
  state.running = true;
  clearError();
  const button = $("#run-all");
  setBusy(button, true, "running the whole flow");
  $("#run-hint").textContent = "Rechecking the network before starting.";
  const rows = buildBoard(scenario);
  let failed;
  try {
    const health = await api("/api/settle/health");
    must(liveNetwork(health) === confirmedNetwork, "Network changed or is unavailable. Review and confirm again.");
  } catch (error) {
    failed = error;
  }
  for (const { step, row, status, detail } of rows) {
    if (failed) {
      row.className = "skipped";
      status.textContent = "Not run";
      continue;
    }
    row.className = "running";
    status.textContent = "Running";
    $("#run-hint").textContent = `Running on CKB ${confirmedNetwork}: ${step.label}.`;
    try {
      const outcome = await step.run();
      detail.textContent = outcome?.text ?? outcome ?? "";
      status.textContent = outcome?.status ?? "Complete";
      row.className = status.textContent === "Complete" ? "done" : "attention";
    } catch (error) {
      failed = error;
      row.className = "failed";
      status.textContent = "Stopped";
      detail.textContent = error.message;
    }
  }

  state.running = false;
  setBusy(button, false);
  const ledger = ledgerStatus(state.session?.settlement?.ledger);
  $("#run-hint").textContent = failed
    ? `${failed.message}${hasUnreleasedHold() ? " A hold exists. Review this session in Manual controls; do not start another payment." : ""}`
    : ledger.confirmed ? "Payment and ledger recorded. The receipt re-reads the agreement and check records."
      : `Payment released. CKB ledger: ${ledger.label}. See the release step before doing anything else.`;
}

/* --------------------------------------------------------------------- boot */

function loadExample() {
  $("#negotiation").value = EXAMPLE.negotiation;
  $("#buyer").value = EXAMPLE.buyer;
  $("#supplier").value = EXAMPLE.supplier;
  $("#reference").value = EXAMPLE.reference;
  $("#as-of").value = EXAMPLE.as_of;
  $("#example-hint").textContent = "A direct contractor releasing retention to an electrical subcontractor inside the ten days the statute gives it.";
}

const runDialog = $("#run-confirm");
const picker = $("#scenario-picker");
const narrow = matchMedia("(width < 48rem)");
let confirmation;
function showScenario() {
  const scenario = selectedScenario();
  const [name, description] = SCENARIOS[scenario];
  $("#selected-scenario").textContent = name;
  $("#scenario-title").textContent = name;
  $("#scenario-description").textContent = description;
  $("#run-hint").textContent = hasUnreleasedHold()
    ? "This session already has a hold. Review it in Manual controls before starting another run."
    : "Nothing starts until you confirm. Demo private keys stay in this browser.";
  buildBoard(scenario);
}
function adaptPicker() {
  picker.open = !narrow.matches || picker.querySelector(".app-rail-body").contains(document.activeElement);
}
picker.addEventListener("change", showScenario);
narrow.addEventListener("change", adaptPicker);
adaptPicker();
showScenario();
$("#run-all").addEventListener("click", () => {
  const name = liveNetwork(state.health);
  const available = Boolean(name && !hasUnreleasedHold());
  const scenario = selectedScenario();
  confirmation = available ? { scenario, network: name } : null;
  $("#run-confirm-scenario").textContent = SCENARIOS[scenario].join(". ");
  $("#run-network").textContent = available ? `Connected network: CKB ${name}.` :
    "Live run unavailable. The network and both Fiber nodes must be confirmed. You can still load the sample or view the recorded run.";
  $("#confirm-run").disabled = !available;
  runDialog.returnValue = "";
  runDialog.showModal();
});
runDialog.addEventListener("close", () => {
  if (runDialog.returnValue === "run" && confirmation) runAll(confirmation.scenario, confirmation.network);
  confirmation = null;
});
$("#load-example").addEventListener("click", () => {
  loadExample();
  $("#manual-workspace").open = true;
  $("#negotiation").focus({ preventScroll: true });
  $("#step-negotiation").scrollIntoView({ block: "start" });
});
$("#rail").addEventListener("click", (event) => {
  const link = event.target.closest("a");
  if (!link || !new URLSearchParams(location.hash.slice(1)).has("s") ||
      event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  const target = $(link.hash);
  target.setAttribute("tabindex", "-1");
  target.focus({ preventScroll: true });
  target.scrollIntoView({ block: "start" });
});

for (const button of document.querySelectorAll("[data-invoice]")) {
  button.addEventListener("click", () => {
    $("#invoice").value = INVOICES[button.dataset.invoice];
  });
}

$("#compile").addEventListener("click", compile);
for (const button of document.querySelectorAll("[data-sign]")) {
  button.addEventListener("click", () => sign(button.dataset.sign));
}
$("#reset-keys").addEventListener("click", () => {
  localStorage.removeItem("settle.key.buyer");
  localStorage.removeItem("settle.key.supplier");
  showError(new Error("both keys discarded; the next signatures will use new keys"));
  if (state.session) render(state.session);
});
$("#fund").addEventListener("click", fund);
$("#anchor").addEventListener("click", anchor);
$("#check").addEventListener("click", check);
$("#settle").addEventListener("click", settle);
$("#receipt").addEventListener("click", receipt);
$("#download-receipt").addEventListener("click", () => {
  const receipt = state.session?.receipt;
  if (!receipt) return;
  const blob = new Blob([`${JSON.stringify(receipt, null, 2)}\n`], { type: "application/json" });
  const link = el("a", { href: URL.createObjectURL(blob), download: `${receipt.session}.receipt.json` });
  document.body.appendChild(link);
  link.click();
  link.remove();
});

syncControls();
loadHealth();
const query = new URLSearchParams(location.search);
const hash = new URLSearchParams(location.hash.replace(/^#/, ""));
if (query.get("sign") && hash.get("s")) {
  signMode(query.get("sign"), hash.get("s"));
} else if (hash.get("s")) {
  $("#manual-workspace").open = true;
  setBusy(null, true);
  refresh(hash.get("s")).then(() => {
    $("#run-hint").textContent = hasUnreleasedHold()
      ? "Resumed a session with a hold. Continue in Manual controls; do not start another payment."
      : "Session restored in Manual controls. The board shows the plan for a new run, not the restored history.";
  }).catch(showError).finally(() => setBusy(null, false));
}
setInterval(loadHealth, 30_000);
