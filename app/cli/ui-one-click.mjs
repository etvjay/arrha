#!/usr/bin/env node
// Clicks the page's one-click run in a real browser and holds it to the log it
// prints. The page does the work; this script only starts it, waits for every
// step to settle, and reports what the DOM says — including a failure.
//
//   node cli/ui-one-click.mjs [url] [outDir]
import fs from "node:fs";
import path from "node:path";
import puppeteer from "puppeteer-core";

const URL_BASE = process.argv[2] ?? "http://127.0.0.1:8801/";
const OUT = process.argv[3] ?? "/root/ui-run";
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: process.env.CHROMIUM_BIN ?? "/snap/bin/chromium",
  headless: true,
  args: ["--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage", "--hide-scrollbars"],
  defaultViewport: { width: 1280, height: 900 },
});
const page = await browser.newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
page.on("console", (message) => {
  if (message.type() === "error") errors.push(`console: ${message.text()}`);
});

await page.goto(URL_BASE, { waitUntil: "networkidle2", timeout: 90_000 });
await page.screenshot({ path: path.join(OUT, "01-before.png") });

const hasRunButton = await page.$("#run-all");
if (!hasRunButton) throw new Error("no #run-all button on the page");
await page.click("#run-all");

// Wait until no row is running and every row settled.
const started = Date.now();
let rows = [];
while (Date.now() - started < 360_000) {
  rows = await page.$$eval("#run-log li", (nodes) =>
    nodes.map((node) => ({
      label: node.children[1]?.childNodes[0]?.textContent?.trim() ?? "",
      detail: node.querySelector(".detail")?.textContent ?? "",
      status: node.className,
      mark: node.querySelector(".mark")?.textContent?.trim() ?? "",
    })),
  );
  const running = rows.some((row) => row.status === "running");
  const settled = rows.length >= 10 && rows.every((row) => row.status === "done" || row.status === "failed" || row.status === "skipped");
  if (!running && settled) break;
  await new Promise((resolve) => setTimeout(resolve, 500));
}

await page.screenshot({ path: path.join(OUT, "02-run-log.png") });
await page.$eval("#step-receipt", (node) => node.scrollIntoView({ block: "start" }));
await new Promise((resolve) => setTimeout(resolve, 600));
await page.screenshot({ path: path.join(OUT, "03-receipt.png") });

const footer = await page.$eval("#session-line", (node) => node.innerText);
const errorLine = await page.$eval("#error-line", (node) => node.innerText);
const receipt = await page.$eval("#receipt-out", (node) => node.innerText).catch(() => "");
const settled = await page.$eval("#settle-out", (node) => node.innerText).catch(() => "");
const hint = await page.$eval("#run-hint", (node) => node.innerText);
const buttonLabel = await page.$eval("#run-all", (node) => node.innerText);

const done = rows.filter((row) => row.status === "done").length;
const failed = rows.filter((row) => row.status === "failed");
const skipped = rows.filter((row) => row.status === "skipped").length;
const seconds = ((Date.now() - started) / 1000).toFixed(1);

fs.writeFileSync(path.join(OUT, "run.json"), JSON.stringify({ footer, hint, buttonLabel, done, skipped, failed, rows, errorLine, seconds, errors }, null, 2));

console.log(`${done} done, ${failed.length} failed, ${skipped} skipped in ${seconds}s`);
for (const row of rows) console.log(`  ${row.mark} ${row.label}${row.detail} [${row.status}]`);
console.log(`session: ${footer}`);
console.log(`settle card: ${settled.split("\n")[0] ?? "(empty)"}`);
console.log(`receipt card: ${receipt.split("\n").slice(0, 2).join(" / ") || "(empty)"}`);
console.log(`run hint: ${hint}`);
console.log(`button now: ${buttonLabel}`);
console.log(`page errors: ${errors.length ? errors.join(" | ") : "(none)"}`);

await browser.close();
if (failed.length || errors.length) process.exitCode = 1;
