#!/usr/bin/env node
// Keep the demo answering while it is being judged.
//
// Restarts the app process on the same port and with the same environment, so the
// public hostname does not change. It also restarts the tunnel, but only when there
// is a named tunnel to restart: run/tunnel.token means the hostname belongs to the
// domain and survives a restart. With the quick tunnel there is no token file, and a
// restart would mint a new hostname, so a dead quick tunnel is logged for a human
// instead.
//
// The shell version this replaces could block waiting on its own children; here every
// wait has a timeout and nothing is killed by name pattern.
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");
const APP = path.join(ROOT, "app");
const PORT = Number(process.env.PORT ?? 8801);
const INTERVAL = Number(process.env.INTERVAL ?? 20);
const PUBLIC_URL = process.env.PUBLIC_URL ?? "https://julian-pool-hitachi-smith.trycloudflare.com";
const ENV_FILE = process.env.ENV_FILE ?? "/root/.env";
const LOG = process.env.LOG ?? path.join(ROOT, "run", "keep-alive.log");
const PID_FILE = path.join(ROOT, "run", "keep-alive.app.pid");
const TUNNEL_TOKEN_FILE = process.env.TUNNEL_TOKEN_FILE ?? path.join(ROOT, "run", "tunnel.token");
const TUNNEL_LOG = path.join(ROOT, "run", "cloudflared-named.log");
const TUNNEL_PID_FILE = path.join(ROOT, "run", "cloudflared.pid");

function say(message) {
  const line = `${new Date().toISOString()} ${message}\n`;
  fs.mkdirSync(path.dirname(LOG), { recursive: true });
  fs.appendFileSync(LOG, line);
  process.stdout.write(line);
}

// /root/.env holds the Nebius key under lowercase names; the app wants MODEL_*.
function modelEnv() {
  const env = { ...process.env };
  if (!fs.existsSync(ENV_FILE)) return env;
  for (const line of fs.readFileSync(ENV_FILE, "utf8").split("\n")) {
    const m = /^\s*([A-Za-z0-9_]+)\s*=\s*(.*)$/.exec(line);
    if (!m) continue;
    const [, key, value] = m;
    if (key === "nebius_api_key") env.MODEL_API_KEY = value.trim();
    if (key === "base_url") env.MODEL_BASE_URL = value.trim();
    if (key === "model") env.MODEL_ID = value.trim();
  }
  if (env.MODEL_API_KEY) env.MODEL_PROVIDER = "openai";
  env.PORT = String(PORT);
  return env;
}

async function healthy(url, timeout) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(timeout) });
    return res.ok;
  } catch {
    return false;
  }
}

function previousPid() {
  try {
    return Number(fs.readFileSync(PID_FILE, "utf8").trim()) || null;
  } catch {
    return null;
  }
}

function stopPrevious() {
  const pid = previousPid();
  if (!pid) return;
  try {
    process.kill(pid, 0);
    process.kill(pid, "SIGKILL");
    say(`stopped the unresponsive app (pid ${pid})`);
  } catch {
    // already gone
  }
  try {
    fs.unlinkSync(PID_FILE);
  } catch {
    // nothing to remove
  }
}

function startApp() {
  const log = fs.openSync(path.join(ROOT, "run", "app.log"), "a");
  const child = spawn(process.execPath, ["server.mjs"], {
    cwd: APP,
    env: modelEnv(),
    detached: true,
    stdio: ["ignore", log, log],
  });
  child.unref();
  fs.writeFileSync(PID_FILE, `${child.pid}\n`);
  say(`started the app on ${PORT} (pid ${child.pid})`);
}

function readPid(file) {
  try {
    return Number(fs.readFileSync(file, "utf8").trim()) || null;
  } catch {
    return null;
  }
}

function stopTunnel() {
  const pid = readPid(TUNNEL_PID_FILE);
  if (!pid) return;
  try {
    process.kill(pid, 0);
    process.kill(pid, "SIGKILL");
    say(`stopped the unresponsive tunnel (pid ${pid})`);
  } catch {
    // already gone
  }
  try {
    fs.unlinkSync(TUNNEL_PID_FILE);
  } catch {
    // nothing to remove
  }
}

function startTunnel() {
  const log = fs.openSync(TUNNEL_LOG, "a");
  const child = spawn(
    process.env.CLOUDFLARED ?? "cloudflared",
    ["tunnel", "run", "--token-file", TUNNEL_TOKEN_FILE],
    { detached: true, stdio: ["ignore", log, log] },
  );
  child.unref();
  fs.writeFileSync(TUNNEL_PID_FILE, `${child.pid}\n`);
  say(`started the named tunnel (pid ${child.pid})`);
}

async function tick(tunnelChecked) {
  const local = `http://127.0.0.1:${PORT}/api/settle/health`;
  if (!(await healthy(local, 5000))) {
    say("app is not answering on " + PORT);
    stopPrevious();
    startApp();
    for (let i = 0; i < 12; i++) {
      await new Promise((r) => setTimeout(r, 2500));
      if (await healthy(local, 3000)) {
        say("app is back");
        return;
      }
    }
    say("app did not answer after 30s; see run/app.log");
    return;
  }
  if (!tunnelChecked) return;
  if (await healthy(`${PUBLIC_URL}/api/settle/health`, 20000)) return;
  if (!fs.existsSync(TUNNEL_TOKEN_FILE)) {
    say("the public URL is not answering, and a quick-tunnel restart would change the hostname: this needs a hand");
    return;
  }
  say("the public URL is not answering; restarting the named tunnel");
  stopTunnel();
  startTunnel();
  for (let i = 0; i < 10; i++) {
    await new Promise((r) => setTimeout(r, 6000));
    if (await healthy(`${PUBLIC_URL}/api/settle/health`, 20000)) {
      say("the public URL is back");
      return;
    }
  }
  say("the named tunnel did not recover after 60s; see run/cloudflared-named.log");
}

say(`watching ${PORT} every ${INTERVAL}s`);
process.on("SIGTERM", () => {
  say("watchdog stopped");
  process.exit(0);
});

let tickNumber = 0;
for (;;) {
  await tick(tickNumber % 5 === 0);
  tickNumber += 1;
  await new Promise((r) => setTimeout(r, INTERVAL * 1000));
}
