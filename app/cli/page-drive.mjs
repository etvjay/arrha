#!/usr/bin/env node
// Drives public/settle.js the way a browser would, without a browser.
//
// The page module is loaded unmodified against a small DOM shim, then the same
// buttons a person clicks are clicked: compile, sign as both parties, commit the
// money, anchor, check three invoices, release, assemble the receipt. Every step
// talks to a running server, so this exercises the page's wiring and the API
// together. It does not render anything: it cannot tell you the layout is right,
// only that the logic behind each step runs and what it puts on the page.
//
//   node cli/page-drive.mjs [http://127.0.0.1:8801]
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const BASE = process.argv[2] ?? "http://127.0.0.1:8801";
const REAL_FETCH = globalThis.fetch;

/* ----------------------------------------------------------------- DOM shim */

class Node2 {
  constructor(tag, id = null) {
    this.tag = tag;
    this.id = id;
    this.children = [];
    this.attributes = {};
    this.dataset = {};
    this.listeners = new Map();
    this.className = "";
    this.textContent = "";
    this.value = "";
    this.hidden = false;
    this.disabled = false;
    this.classList = {
      toggle: (name, on) => {
        const set = new Set(String(this.className).split(/\s+/).filter(Boolean));
        if (on) set.add(name);
        else set.delete(name);
        this.className = [...set].join(" ");
      },
    };
  }
  appendChild(child) { this.children.push(child); return child; }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) { this.children = children.flat(); this.textContent = ""; }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  addEventListener(type, handler) {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), handler]);
  }
  remove() {
    const parent = this.parentNode;
    if (parent) parent.children = parent.children.filter((child) => child !== this);
  }
  scrollIntoView() {}
  querySelector(selector) {
    return find(this, selector);
  }
  querySelectorAll(selector) {
    return findAll(this, selector);
  }
  async trigger(type = "click") {
    for (const handler of this.listeners.get(type) ?? []) await handler({ type });
  }
  get text() {
    const own = this.textContent ?? "";
    const kids = this.children.map((child) => (child instanceof Node2 ? child.text : String(child))).join(" ");
    return `${own} ${kids}`.replace(/\s+/g, " ").trim();
  }
}

function splitSelector(selector) {
  const groups = [];
  let current = "";
  let quote = null;
  for (const char of selector) {
    if (quote) {
      current += char;
      if (char === quote) quote = null;
      continue;
    }
    if (char === '"' || char === "'") { quote = char; current += char; continue; }
    if (/\s/.test(char)) { if (current) { groups.push(current); current = ""; } continue; }
    current += char;
  }
  if (current) groups.push(current);
  return groups;
}

function parseGroup(group) {
  const parts = { tag: null, id: null, classes: [], attrs: [] };
  const attrPattern = /\[([a-zA-Z-]+)(?:=(?:"([^"]*)"|'([^']*)'|([^\]]*)))?\]/g;
  let rest = group.replace(attrPattern, (_match, name, quotedA, quotedB, bare) => {
    parts.attrs.push({ name, value: quotedA ?? quotedB ?? bare });
    return "";
  });
  const idMatch = rest.match(/#([\w-]+)/);
  if (idMatch) { parts.id = idMatch[1]; rest = rest.replace(idMatch[0], ""); }
  parts.classes = [...rest.matchAll(/\.([\w-]+)/g)].map((m) => m[1]);
  rest = rest.replace(/\.[\w-]+/g, "").replace(/\[[^\]]*\]/g, "").trim();
  if (rest) parts.tag = rest;
  return parts;
}

function dataKey(name) {
  return name.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
}

function matchesGroup(node, group) {
  if (!(node instanceof Node2)) return false;
  const parts = parseGroup(group);
  if (parts.id && node.id !== parts.id) return false;
  if (parts.tag && node.tag !== parts.tag) return false;
  const classes = String(node.className).split(/\s+/).filter(Boolean);
  if (parts.classes.some((name) => !classes.includes(name))) return false;
  for (const { name, value } of parts.attrs) {
    if (!name.startsWith("data-")) {
      if (node.attributes[name] === undefined) return false;
      if (value !== undefined && node.attributes[name] !== value) return false;
      continue;
    }
    const key = dataKey(name);
    if (node.dataset[key] === undefined) return false;
    if (value !== undefined && String(node.dataset[key]) !== value) return false;
  }
  return true;
}

function matches(node, selector) {
  return matchesGroup(node, selector);
}

function walk(node, visit) {
  for (const child of node.children) {
    if (!(child instanceof Node2)) continue;
    visit(child);
    walk(child, visit);
  }
}

function findScope(scope, group) {
  if (matchesGroup(scope, group)) return scope;
  let found = null;
  walk(scope, (child) => { if (!found && matchesGroup(child, group)) found = child; });
  return found;
}

function find(node, selector) {
  let scope = node;
  for (const group of splitSelector(selector)) {
    scope = findScope(scope, group);
    if (!scope) return null;
  }
  return scope;
}

function findAll(node, selector) {
  const groups = splitSelector(selector);
  let scopes = [node];
  for (const group of groups.slice(0, -1)) {
    scopes = scopes.map((scope) => findScope(scope, group)).filter(Boolean);
  }
  const last = groups.at(-1);
  const out = [];
  for (const scope of scopes) {
    if (matchesGroup(scope, last)) out.push(scope);
    walk(scope, (child) => { if (matchesGroup(child, last)) out.push(child); });
  }
  return out;
}

// The elements the page module looks up, taken from public/settle.html.
const html = readFileSync(new URL("../public/settle.html", import.meta.url), "utf8");
const body = new Node2("body");
const byId = new Map();
for (const tag of html.match(/<[a-z][^>]*>/gi) ?? []) {
  const idMatch = tag.match(/id="([^"]+)"/);
  if (!idMatch) continue;
  const name = tag.match(/^<([a-z0-9-]+)/i)[1];
  const node = new Node2(name, idMatch[1]);
  node.hidden = /\shidden(\s|>|\/)/.test(tag);
  node.className = tag.match(/class="([^"]*)"/)?.[1] ?? "";
  byId.set(idMatch[1], node);
  body.appendChild(node);
}
const ids = [...byId.keys()];

// Anchors in the step rail, and the fixture buttons.
const rail = byId.get("rail") ?? body.appendChild(new Node2("nav", "rail"));
rail.className = "rail";
for (const step of ["negotiation", "sheet", "sign", "fund", "anchor", "check", "settle", "receipt"]) {
  const anchor = new Node2("a");
  anchor.dataset.step = step;
  rail.appendChild(anchor);
}
for (const name of ["buyer", "supplier"]) {
  // settle.html already gives each signer card an id; add the button the page
  // looks for inside that same card, rather than a second card with the same id.
  const card = byId.get(`signer-${name}`) ?? body.appendChild(new Node2("div", `signer-${name}`));
  const button = new Node2("button");
  button.dataset.sign = name;
  card.appendChild(button);
  byId.set(`signer-${name}`, card);
}
for (const kind of ["pass", "terms", "amount"]) {
  const button = new Node2("button");
  button.dataset.invoice = kind;
  body.appendChild(button);
}

globalThis.document = {
  body,
  createElement: (tag) => new Node2(tag),
  createTextNode: (text) => String(text),
  querySelector: (selector) => find(body, selector),
  querySelectorAll: (selector) => findAll(body, selector),
  getElementById: (id) => byId.get(id) ?? null,
};
globalThis.localStorage = {
  store: new Map(),
  getItem(key) { return this.store.has(key) ? this.store.get(key) : null; },
  setItem(key, value) { this.store.set(key, String(value)); },
  removeItem(key) { this.store.delete(key); },
};
globalThis.history = { replaceState: (_state, _title, url) => { globalThis.location.hash = String(url).replace(/^#/, "#"); } };
globalThis.location = { hash: "" };
globalThis.setInterval = () => 0;
globalThis.fetch = (url, init) => REAL_FETCH(String(url).startsWith("http") ? url : `${BASE}${url}`, init);

/* ------------------------------------------------------------------ helpers */

const $ = (id) => byId.get(id);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitFor(predicate, label, timeoutMs = 240_000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (predicate()) return;
    await sleep(250);
  }
  throw new Error(`timed out waiting for ${label}`);
}

function step(title) {
  console.log(`\n=== ${title} ===`);
}

function text(id) {
  return $(id).text.replace(/\s+/g, " ").trim();
}

function checkError(label) {
  const message = $("error-line").textContent;
  if (message) throw new Error(`${label} failed on the page: ${message}`);
}

const negotiation = readFileSync(new URL("../cli/fixtures/retention/negotiation.txt", import.meta.url), "utf8");
const invoices = {
  pass: readFileSync(new URL("../cli/fixtures/retention/invoice-pass.txt", import.meta.url), "utf8"),
  terms: readFileSync(new URL("../cli/fixtures/retention/invoice-terms-conflict.txt", import.meta.url), "utf8"),
  amount: readFileSync(new URL("../cli/fixtures/retention/invoice-amount-mismatch.txt", import.meta.url), "utf8"),
};

/* ---------------------------------------------------------------------- run */

await import("../public/settle.js");
await waitFor(() => /chain ·/.test($("chip-chain").textContent), "the health chips", 30_000);
step("health");
console.log($("chip-chain").textContent, "|", $("chip-fiber").textContent, "|", $("chip-engine").textContent);
assert.match($("chip-chain").textContent, /devnet tip/);
assert.match($("chip-fiber").textContent, /answering/);

step("load the example");
await $("load-example").trigger();
assert.match($("negotiation").value, /retention/);
assert.equal($("buyer").value, "Calder Ridge Construction");

step("compile");
await $("compile").trigger();
checkError("compile");
await waitFor(() => !$("sheet-out").hidden || !$("compile-out").hidden, "the sheet card");
assert.match(text("sheet-out"), /TERM SHEET/, "the page did not render a sheet");
assert.match(text("sheet-out"), /CR-1187-RET/);
assert.match(text("sheet-out"), /\$14,800\.00/);
assert.match(text("sheet-out"), /net 10 days/);
console.log(text("sheet-out").slice(0, 260));

step("sign as buyer and supplier");
await document.querySelector('[data-sign="buyer"]').trigger();
await waitFor(() => /signed/.test(document.querySelector('[data-sign="buyer"]').textContent), "the buyer signature");
await document.querySelector('[data-sign="supplier"]').trigger();
await waitFor(() => /signed/.test(document.querySelector('[data-sign="supplier"]').textContent), "the supplier signature");
await waitFor(() => !$("sign-out").hidden, "the ratification summary");
assert.match(text("sign-out"), /Both parties signed the same digest/);
assert.match(text("sign-out"), /both signatures recover to their stated keys/);
console.log(text("sign-out").slice(0, 200));

step("commit the money");
await $("fund").trigger();
checkError("fund");
await waitFor(() => !$("fund-out").hidden, "the hold");
assert.match(text("fund-out"), /Held in flight|Released/);
console.log(text("fund-out").slice(0, 200));

step("anchor and run the deployed verifier");
await $("anchor").trigger();
checkError("anchor");
await waitFor(() => !$("anchor-out").hidden, "the anchor");
assert.match(text("anchor-out"), /the deployed verifier accepts it/);
console.log(text("anchor-out").slice(0, 220));

step("refuse an invoice that claims net 30");
$("invoice").value = invoices.terms;
await $("check").trigger();
checkError("check");
await waitFor(() => $("check-out").children.length >= 1, "the first refusal");
assert.match(text("check-out"), /Refused before anchoring/);
assert.match(text("check-out"), /the sheet says net 10, the invoice says net 30/);
console.log(text("check-out").slice(0, 200));

step("refuse an invoice that adds a field order");
$("invoice").value = invoices.amount;
await $("check").trigger();
checkError("check");
await waitFor(() => $("check-out").children.length >= 2, "the second refusal");
assert.match(text("check-out"), /the sheet says \$14,800\.00, the invoice says \$17,200\.00/);
console.log(text("check-out").slice(-220));

step("accept the invoice that matches");
$("invoice").value = invoices.pass;
await $("check").trigger();
checkError("check");
await waitFor(() => /Passed/.test(text("check-out")), "the passing check");
assert.match(text("check-out"), /past_due/);
assert.match(text("check-out"), /2026-12-15/);
console.log(text("check-out").slice(-260));

step("release the money");
await $("settle").trigger();
checkError("settle");
await waitFor(() => !$("settle-out").hidden, "the settlement");
assert.match(text("settle-out"), /Released to the supplier/);
console.log(text("settle-out").slice(0, 200));

step("assemble and verify the receipt");
await $("receipt").trigger();
checkError("receipt");
await waitFor(() => !$("receipt-out").hidden, "the receipt");
assert.match(text("receipt-out"), /Verified from the chain/);
assert.match(text("receipt-out"), /past_due/);
assert.equal($("download-receipt").hidden, false);
console.log(text("receipt-out").slice(0, 320));

step("done");
console.log($("session-line").textContent);
console.log("all assertions passed");
