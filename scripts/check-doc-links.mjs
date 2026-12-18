#!/usr/bin/env node
// Every relative link and image in the repository's markdown must resolve, and every
// relative link in the page's HTML/CSS must resolve to a file in public/. Anchors are
// not checked: a heading that moves is a docs edit, a file that does not exist is a
// reader hitting a 404 in the middle of the argument.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SKIP = new Set(["node_modules", ".git", "target", "build", "run", "sandbox", "resources"]);

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

const files = walk(ROOT);
const markdown = files.filter((f) => f.endsWith(".md"));
const web = files.filter((f) => f.endsWith(".html") || f.endsWith(".css"));

const problems = [];
const seen = new Set();

function publicRoot(file) {
  let dir = path.dirname(file);
  while (dir !== ROOT && dir !== path.dirname(dir)) {
    if (path.basename(dir) === "public") return dir;
    dir = path.dirname(dir);
  }
  return path.dirname(file);
}

function check(from, target, kind) {
  if (!target || target.startsWith("#")) return;
  if (/^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith("//")) return;
  const bare = target.split("#")[0].split("?")[0];
  if (!bare) return;
  // "/settle.css" is served from the server's static root, which is public/.
  const resolved = bare.startsWith("/")
    ? path.join(publicRoot(from), bare)
    : path.resolve(path.dirname(from), bare);
  const key = `${from} -> ${bare}`;
  if (seen.has(key)) return;
  seen.add(key);
  if (!fs.existsSync(resolved)) {
    problems.push(`${path.relative(ROOT, from)}: ${kind} target does not exist: ${bare}`);
  }
}

for (const file of markdown) {
  const text = fs.readFileSync(file, "utf8");
  for (const m of text.matchAll(/!?\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) check(file, m[1], "link");
  for (const m of text.matchAll(/^\s*\[[^\]]+\]:\s*(\S+)/gm)) check(file, m[1], "link");
}

for (const file of web) {
  const text = fs.readFileSync(file, "utf8");
  for (const m of text.matchAll(/(?:href|src)="([^"]+)"/g)) check(file, m[1], "asset");
}

if (problems.length) {
  console.error(problems.join("\n"));
  console.error(`\n${problems.length} broken relative target(s)`);
  process.exit(1);
}
console.log(`${markdown.length} markdown files and ${web.length} web files: every relative target resolves`);
