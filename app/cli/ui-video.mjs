#!/usr/bin/env node
// Records the page walk as a video: a title card, the real flow in a real
// browser against the public URL, and a closing card that states what the run
// does not prove. Frames come from the CDP screencast, so the pacing is the
// pacing of the run.
//
//   node cli/ui-video.mjs [url] [workDir]
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import puppeteer from "puppeteer-core";

const URL_BASE = process.argv[2] ?? "https://julian-pool-hitachi-smith.trycloudflare.com";
const WORK = process.argv[3] ?? "/root/video";
const FRAMES = path.join(WORK, "frames");
fs.rmSync(WORK, { recursive: true, force: true });
fs.mkdirSync(FRAMES, { recursive: true });

const CHROMIUM = process.env.CHROMIUM_BIN ?? "/snap/bin/chromium";
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const browser = await puppeteer.launch({
  executablePath: CHROMIUM,
  headless: true,
  args: ["--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage", "--hide-scrollbars", "--force-device-scale-factor=1"],
  defaultViewport: { width: 1280, height: 900 },
});
const page = await browser.newPage();
const cdp = await page.createCDPSession();

const frames = [];
let sessionId = 0;
cdp.on("Page.screencastFrame", async ({ data, sessionId: frameId, metadata }) => {
  const index = frames.length;
  const file = path.join(FRAMES, `${String(index).padStart(5, "0")}.jpg`);
  fs.writeFileSync(file, Buffer.from(data, "base64"));
  frames.push({ file, at: metadata.timestamp });
  try {
    await cdp.send("Page.screencastFrameAck", { sessionId: frameId });
  } catch {
    // The session ends when the page closes; nothing to acknowledge then.
  }
});
await cdp.send("Page.startScreencast", { format: "jpeg", quality: 82, maxWidth: 1280, maxHeight: 900, everyNthFrame: 1 });

const title = `data:text/html;charset=utf-8,${encodeURIComponent(`
<!doctype html><html><body style="margin:0;height:100vh;background:#f5f2ea;color:#16191f;
font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Helvetica,Arial,sans-serif;display:grid;place-items:center">
<div style="max-width:760px;padding:0 40px">
  <p style="font-family:ui-monospace,Menlo,monospace;font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:#6a6e76;margin:0 0 18px">Fiber Network Product Hackathon</p>
  <h1 style="font-family:'Iowan Old Style',Palatino,Georgia,serif;font-size:56px;line-height:1.05;margin:0 0 22px;letter-spacing:-.02em">Settlement compiler</h1>
  <p style="font-size:22px;line-height:1.45;color:#3a3f47;margin:0 0 14px">Two parties agree the terms in words. Both sign the same sheet. The money is held, checked against the signed terms, and released on the record — not on a promise.</p>
  <p style="font-size:18px;line-height:1.5;color:#6a6e76;margin:0">Today's case: a California direct contractor releasing retention to an electrical subcontractor inside the ten days the statute gives it.</p>
  <p style="font-family:ui-monospace,Menlo,monospace;font-size:13px;color:#6a6e76;margin:34px 0 0">CKB devnet · Fiber 0.10.1 · GLM-5.3-Flash reads the documents</p>
</div></body></html>`)}`;

const closing = `data:text/html;charset=utf-8,${encodeURIComponent(`
<!doctype html><html><body style="margin:0;height:100vh;background:#16191f;color:#f5f2ea;
font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Helvetica,Arial,sans-serif;display:grid;place-items:center">
<div style="max-width:820px;padding:0 40px">
  <h1 style="font-family:'Iowan Old Style',Palatino,Georgia,serif;font-size:42px;margin:0 0 26px;letter-spacing:-.02em">What this run proves, and what it does not</h1>
  <p style="font-size:20px;line-height:1.5;margin:0 0 18px">It proves the mechanism. Two browser-held keys signed the same sheet digest. The sheet and the invoice check are anchored on CKB and re-read from it. The deployed script accepted the record. The money moved over Fiber only after the check passed, and the receipt re-verified from the two outpoints alone.</p>
  <p style="font-size:20px;line-height:1.5;margin:0 0 18px;color:#c9c4b6">It does not prove the work was done, that the keys belong to real companies, that the invoice is authentic, that the CKB/USD rate is a market rate, or that anyone will pay for this. Fiber's release candidate is not mainnet-ready. This is a devnet demonstration.</p>
  <p style="font-family:ui-monospace,Menlo,monospace;font-size:14px;color:#9c9789;margin:26px 0 0">settlement compiler · devnet · 2026-12-17</p>
</div></body></html>`)}`;

async function hold(ms, label) {
  if (label) console.log(label);
  await sleep(ms);
}

async function click(selector, ms = 1400) {
  await page.click(selector);
  await sleep(ms);
}

async function waitText(selector, pattern, label, timeout = 240_000) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    const text = await page.$eval(selector, (node) => node.innerText.replace(/\s+/g, " ")).catch(() => "");
    if (pattern.test(text)) return text;
    await sleep(400);
  }
  throw new Error(`timed out waiting for ${label}`);
}

async function waitRunLog(timeout = 360_000) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    const rows = await page.$$eval("#run-log li", (nodes) => nodes.map((node) => node.className)).catch(() => []);
    if (rows.length >= 10 && rows.every((name) => name === "done" || name === "failed" || name === "skipped")) return rows;
    await sleep(500);
  }
  throw new Error("timed out waiting for the one-click log");
}

async function scrollTo(selector, offset = -120) {
  await page.$eval(selector, (node, off) => {
    const top = node.getBoundingClientRect().top + window.scrollY + off;
    window.scrollTo({ top, behavior: "smooth" });
  }, offset);
  await sleep(900);
}

await page.goto(title, { waitUntil: "load" });
await hold(6500, "title card");

await page.goto(URL_BASE, { waitUntil: "networkidle2", timeout: 90_000 });
await hold(2500, "page");

const ONE_CLICK = process.argv.includes("--one-click");
if (ONE_CLICK) {
  await scrollTo("#run-card", -60);
  await hold(2600, "the run card");
  await click("#run-all", 600);
  await waitRunLog();
  await scrollTo("#run-card", -70);
  await hold(3600, "the log, all ten steps");
  await scrollTo("#step-fund", -40);
  await hold(2400, "the hold");
  await scrollTo("#step-check", -40);
  await hold(3000, "the refusals and the pass");
  await scrollTo("#step-receipt", -40);
  await hold(4200, "receipt");
  await scrollTo(".limits", -40);
  await hold(3600, "limits");
} else {
  await click("#load-example", 1800);
await scrollTo("#step-negotiation", -40);
await hold(1200);
await click("#compile", 600);
await waitText("#sheet-out", /TERM SHEET/, "the sheet");
await scrollTo("#step-sheet", -40);
await hold(3200, "sheet");

await scrollTo("#step-sign", -40);
await click('[data-sign="buyer"]', 1500);
await click('[data-sign="supplier"]', 2200);
await scrollTo("#step-sign", -40);
await hold(3000, "signatures");

await scrollTo("#step-fund", -40);
await click("#fund", 400);
await waitText("#fund-out", /Held in flight|Released/, "the hold");
await hold(3200, "hold");

await scrollTo("#step-anchor", -40);
await click("#anchor", 400);
await waitText("#anchor-out", /deployed verifier accepts/, "the anchor");
await hold(3400, "anchor");

await scrollTo("#step-check", -40);
await click('[data-invoice="terms"]', 900);
await click("#check", 400);
await waitText("#check-out", /net 30/, "the terms refusal");
await hold(3400, "refusal: terms");
await click('[data-invoice="amount"]', 900);
await click("#check", 400);
await waitText("#check-out", /17,200/, "the amount refusal");
await hold(3200, "refusal: amount");
await click('[data-invoice="pass"]', 900);
await click("#check", 400);
await waitText("#check-out", /Passed ·/, "the passing check");
await scrollTo("#step-check", -40);
await hold(3400, "check passes");

await scrollTo("#step-settle", -40);
await click("#settle", 400);
await waitText("#settle-out", /Released to the supplier/, "the release");
await hold(3200, "release");

await scrollTo("#step-receipt", -40);
await click("#receipt", 400);
await waitText("#receipt-out", /Verified from the chain/, "the receipt");
await hold(4200, "receipt");

await scrollTo(".limits", -40);
await hold(4200, "limits");
}

await page.goto(closing, { waitUntil: "load" });
await hold(7000, "closing card");

try {
  await cdp.send("Page.stopScreencast");
} catch {
  // ignore
}
await browser.close();

/* --------------------------------------------------------------- encode */

if (frames.length < 10) throw new Error(`only ${frames.length} frames captured`);
fs.writeFileSync(path.join(WORK, "frames.json"), JSON.stringify([...frames].sort((a, b) => a.at - b.at), null, 1));
const out = path.join(WORK, "settlement-demo.mp4");
execFileSync(process.execPath, [path.join(import.meta.dirname, "video-encode.mjs"), WORK, out], { stdio: "inherit" });
