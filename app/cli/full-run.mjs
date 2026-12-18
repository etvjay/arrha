// One full settlement against a running instance, so the ledger gate is
// exercised the way a judge exercises it: compile, sign, hold, anchor, check,
// settle. Prints one line per stage and stops at the first refusal.
import fs from "node:fs";
import { readKey, signSheet } from "../lib/ratify.mjs";

const base = process.argv[2] ?? "http://127.0.0.1:8801";
const page = fs.readFileSync(new URL("../public/settle.js", import.meta.url), "utf8");
const take = (pattern) => {
  const match = page.match(pattern);
  if (!match) throw new Error(`could not read ${pattern} from settle.js`);
  return match[1];
};
const negotiation = take(/negotiation: `([\s\S]*?)`,\n/);
const invoice = take(/pass: `([\s\S]*?)`,\n/);

const post = async (path, body) => {
  const response = await fetch(base + path, {
    method: "POST",
    headers: body ? { "content-type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const why = payload.error ?? `HTTP ${response.status}`;
    throw new Error(`${path}: ${why}${payload.reasons ? " " + JSON.stringify(payload.reasons).slice(0, 240) : ""}`);
  }
  return payload;
};

try {
  const created = await post("/api/settle/sessions", { negotiation });
  const session = created.session;
  console.log("compiled", session.id, session.compiled.terms.amount.cents, "cents");
  for (const role of ["buyer", "supplier"]) {
    const signed = signSheet(session.compiled.digest, readKey(role), role);
    await post(`/api/settle/sessions/${session.id}/sign`, { role, public_key: signed.public_key, signature: signed.value });
  }
  console.log("signed both");
  const funded = await post(`/api/settle/sessions/${session.id}/fund`);
  console.log("funded", funded.status);
  await post(`/api/settle/sessions/${session.id}/anchor`);
  console.log("anchored");
  const checked = await post(`/api/settle/sessions/${session.id}/check`, { invoice });
  console.log("checked", checked.verdict);
  const settled = await post(`/api/settle/sessions/${session.id}/settle`);
  const ledger = settled.session?.settlement?.ledger;
  console.log("settled", Boolean(settled.settled), "ledger:", JSON.stringify(ledger && { txHash: ledger.txHash, balance: ledger.next?.balance, released: ledger.next?.released, onChain: ledger.onChain?.balance }));
  console.log("session", session.id);
} catch (error) {
  console.log("stopped:", String(error.message).slice(0, 300));
  process.exit(1);
}
