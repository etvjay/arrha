#!/usr/bin/env node
// Drives the real page in a real browser: clicks the same buttons a person
// clicks, waits for each step, and saves a screenshot per step. This is the UI
// check; cli/page-drive.mjs is the same walk without a browser for hosts where
// one cannot start.
//
//   node cli/ui-drive.mjs [url] [outDir]
//
// Chromium comes from CHROMIUM_BIN or the usual system locations. The page is
// driven over the public URL by default so the run covers the tunnel too.
import fs from "node:fs";
import path from "node:path";
import puppeteer from "puppeteer-core";

const URL_BASE = process.argv[2] ?? "https://julian-pool-hitachi-smith.trycloudflare.com";
const OUT = process.argv[3] ?? "/root/ui-shots";
fs.mkdirSync(OUT, { recursive: true });

const CHROMIUM = process.env.CHROMIUM_BIN ?? "/snap/bin/chromium";
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const browser = await puppeteer.launch({
  executablePath: CHROMIUM,
  headless: true,
  args: ["--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage", "--hide-scrollbars", "--window-size=1280,1600"],
  defaultViewport: { width: 1280, height: 1600 },
});
const page = await browser.newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
page.on("console", (message) => {
  if (message.type() === "error") errors.push(`console: ${message.text()}`);
});

let shot = 0;
async function capture(name, selector) {
  shot += 1;
  const file = path.join(OUT, `${String(shot).padStart(2, "0")}-${name}.png`);
  if (selector) {
    const handle = await page.$(selector);
    if (handle) {
      await handle.screenshot({ path: file });
      return file;
    }
  }
  await page.screenshot({ path: file, fullPage: false });
  return file;
}

async function textOf(selector) {
  return page.$eval(selector, (node) => node.innerText.replace(/\s+/g, " ").trim()).catch(() => "");
}

async function waitText(selector, pattern, label, timeout = 240_000) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    const text = await textOf(selector);
    if (pattern.test(text)) return text;
    await sleep(500);
  }
  throw new Error(`timed out waiting for ${label}: ${await textOf(selector)}`);
}

console.log(`driving ${URL_BASE}`);
await page.goto(URL_BASE, { waitUntil: "networkidle2", timeout: 60_000 });
await waitText("#chip-chain", /devnet tip/, "the health chips", 30_000);
console.log("health:", await textOf("#chip-chain"), "|", await textOf("#chip-fiber"), "|", await textOf("#chip-engine"));
await capture("landing");

await page.click("#load-example");
console.log("example loaded");
await capture("example", "#step-negotiation");

await page.click("#compile");
const sheet = await waitText("#sheet-out", /TERM SHEET/, "the compiled sheet");
console.log("sheet:", sheet.slice(0, 120));
await capture("sheet", "#step-sheet");

await page.click('[data-sign="buyer"]');
await waitText("#sign-out", /Both parties signed/, "the first signature", 120_000).catch(() => {});
await page.click('[data-sign="supplier"]');
console.log("signed:", (await waitText("#sign-out", /Both parties signed/, "both signatures")).slice(0, 80));
await capture("signed", "#step-sign");

await page.click("#fund");
console.log("funded:", (await waitText("#fund-out", /Held in flight|Released/, "the hold")).slice(0, 90));
await capture("funded", "#step-fund");

await page.click("#anchor");
console.log("anchored:", (await waitText("#anchor-out", /deployed verifier accepts/, "the anchor")).slice(0, 100));
await capture("anchored", "#step-anchor");

await page.click('[data-invoice="terms"]');
await page.click("#check");
console.log("refused (terms):", (await waitText("#check-out", /Refused before anchoring/, "the terms refusal")).slice(0, 90));
await capture("refused-terms", "#step-check");

await page.click('[data-invoice="amount"]');
await page.click("#check");
await sleep(1500);
await waitText("#check-out", /the invoice says \$17,200\.00/, "the amount refusal");
console.log("refused (amount):", (await textOf("#check-out")).slice(-90));
await capture("refused-amount", "#step-check");

await page.click('[data-invoice="pass"]');
await page.click("#check");
console.log("passed:", (await waitText("#check-out", /Passed ·/, "the passing check")).slice(-110));
await capture("passed", "#step-check");

await page.click("#settle");
console.log("settled:", (await waitText("#settle-out", /Released to the supplier/, "the release")).slice(0, 80));
await capture("settled", "#step-settle");

await page.click("#receipt");
console.log("receipt:", (await waitText("#receipt-out", /Verified from the chain/, "the receipt")).slice(0, 140));
await capture("receipt", "#step-receipt");

const session = await textOf("#session-line");
fs.writeFileSync(path.join(OUT, "run.txt"), `${session}\n\nerrors:\n${errors.join("\n") || "(none)"}\n`);
console.log("session:", session);
console.log("page errors:", errors.length ? errors.join(" | ") : "(none)");
await browser.close();
