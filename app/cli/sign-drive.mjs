// Drive the two-device signing path: compile a sheet through the API, then open
// the signer screen in a fresh browser profile (no stored keys), sign as the
// supplier, and confirm the session records that signature.
//   node cli/sign-drive.mjs [baseUrl]
import fs from "node:fs";
import puppeteer from "puppeteer-core";

const BASE = process.argv[2] ?? "http://127.0.0.1:8801";
const OUT = "/root/ui-run-sign";
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

const CASE_TEXT = `Owner: Calder Ridge Construction (buyer). Supplier: Vasquez Electric Inc.
Invoice CR-1187-RET dated 5 December 2026 for $14,800.00, retention release on the
Pacific Ridge job. Terms: net 10 from invoice date. The owner released retention on
4 December; the balance is not in dispute. Agreement is governed by the contract, which
says nothing about discounts. As of 16 December 2026.`;

const compiled = await fetch(`${BASE}/api/settle/sessions`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ negotiation: CASE_TEXT, as_of: "2026-12-16" }),
}).then((r) => r.json());
if (compiled.status !== "compiled") {
  console.log("compile did not produce a sheet:", JSON.stringify(compiled).slice(0, 300));
  process.exit(1);
}
const id = compiled.session.id;
console.log(`session ${id}: ${compiled.session.compiled.terms.reference} digest ${compiled.session.compiled.digest.slice(0, 12)}…`);

const browser = await puppeteer.launch({
  executablePath: process.env.CHROMIUM_BIN ?? "/snap/bin/chromium",
  headless: true,
  args: ["--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage", "--hide-scrollbars"],
  defaultViewport: { width: 420, height: 860 },
});
const page = await browser.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e.stack || e.message).split("\n").slice(0,3).join(" | ")));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });

await page.goto(`${BASE}/settle?sign=supplier#s=${id}`, { waitUntil: "networkidle2", timeout: 60_000 });
await page.screenshot({ path: `${OUT}/01-signer.png` });
const headline = await page.$eval("h1", (n) => n.textContent.trim());
console.log("signer headline:", headline);

await page.click("button.primary");
await page.waitForFunction(() => document.body.textContent.includes("Signed."), { timeout: 60_000 });
await page.screenshot({ path: `${OUT}/02-signed.png` });

const after = await fetch(`${BASE}/api/settle/sessions/${id}`).then((r) => r.json());
const roles = (after.ratifications ?? []).map((r) => `${r.role}:${r.public_key.slice(0, 10)}`);
console.log("ratifications:", roles.join(", ") || "none");
console.log("digest matches:", after.compiled.digest === compiled.session.compiled.digest);
console.log("page errors:", errors.length ? errors.slice(0, 3).join(" | ") : "(none)");
await browser.close();
