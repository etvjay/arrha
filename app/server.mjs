import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { blake2b256 } from "./lib/capsule.mjs";
import { CAPSULE3_HEADER_LEN } from "./lib/capsule3.mjs";
import { deliver, verifyAnchoredFrame } from "./provider.mjs";
import { readerConfig } from "./lib/model.mjs";
import { dryRunFrame, fetchFrame, providerAddress, tip, NETWORK } from "./lib/chain.mjs";
import { createSettlementApi } from "./settlement-api.mjs";
import {
  createHoldInvoice,
  invoiceStatus,
  paymentStatus,
  sendPayment,
  settleInvoice,
  waitForPayment,
  CURRENCY,
  health as fiberHealth,
} from "./lib/fiber.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(HERE, "public");
const DATA_DIR = path.join(HERE, "data", "sessions");
const PORT = Number(process.env.PORT ?? 8801);
const PRICE_SHANNONS = BigInt(process.env.PRICE_SHANNONS ?? "100000000"); // 1 CKB on devnet
const PRICE_USD = process.env.PRICE_USD ?? "0.25";
const INVOICE_EXPIRY_SECONDS = Number(process.env.INVOICE_EXPIRY_SECONDS ?? 900);

fs.mkdirSync(DATA_DIR, { recursive: true });

/** @type {Map<string, any>} */
const sessions = new Map();

function persist(session) {
  const file = path.join(DATA_DIR, `${session.id}.json`);
  const json = JSON.stringify(session, (_key, value) => (typeof value === "bigint" ? value.toString() : value), 2);
  fs.writeFileSync(file, json);
}

function loadSessions() {
  for (const name of fs.readdirSync(DATA_DIR)) {
    if (!name.endsWith(".json")) continue;
    try {
      const session = JSON.parse(fs.readFileSync(path.join(DATA_DIR, name), "utf8"));
      sessions.set(session.id, session);
    } catch {
      // A half-written file from a crash is not worth failing boot over.
    }
  }
}

const shannonsToCkb = (value) => (Number(value) / 1e8).toFixed(value % 100_000_000n === 0n ? 0 : 2);

function publicView(session) {
  return {
    id: session.id,
    status: session.status,
    createdAt: session.createdAt,
    simulated: true,
    network: NETWORK,
    price: session.price,
    payment: {
      status: session.payment?.status ?? "none",
      paymentHash: session.payment?.paymentHash ?? null,
      invoiceAddress: session.payment?.invoiceAddress ?? null,
      expiresAt: session.payment?.expiresAt ?? null,
    },
    answer: session.status === "delivered" || session.status === "settled" ? session.answer : null,
    receipt: session.receipt ?? null,
    verification: session.verification
      ? {
        ok: session.verification.ok,
        reasons: session.verification.reasons,
        digest: session.verification.digest,
        header: session.verification.header,
        claim: session.verification.claim,
        checkedAt: session.verifiedAt ?? session.deliveredAt ?? null,
      }
      : null,
    tamper: session.tamper ?? null,
    settlement: session.settlement ?? null,
    error: session.error ?? null,
  };
}

function json(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
  });
  res.end(payload);
}

function readBody(req, limit = 512 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(new Error("request body is too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (!chunks.length) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch {
        reject(new Error("request body must be JSON"));
      }
    });
    req.on("error", reject);
  });
}

function requireText(value, name, min, max) {
  if (typeof value !== "string") throw new Error(`${name} is required`);
  const trimmed = value.trim();
  if (trimmed.length < min) throw new Error(`${name} is too short`);
  if (trimmed.length > max) throw new Error(`${name} is too long`);
  return trimmed;
}

function getSession(id) {
  return sessions.get(id);
}

function tamperFrame(frame) {
  const out = Buffer.from(frame);
  const bodyStart = CAPSULE3_HEADER_LEN;
  const bodyEnd = frame.length - 65;
  const marker = out.indexOf(Buffer.from('"summary"', "utf8"), bodyStart);
  if (marker < 0 || marker > bodyEnd) throw new Error("receipt body has no summary field to alter");
  for (let i = marker; i < bodyEnd; i++) {
    if (out[i] >= 0x30 && out[i] <= 0x39) {
      out[i] = out[i] === 0x39 ? 0x30 : 0x39;
      return out;
    }
  }
  throw new Error("receipt body has no digit to alter");
}

const routes = {
  "POST /api/ask": async (req, res) => {
    const body = await readBody(req);
    const clause = requireText(body.clause, "clause", 20, 20_000);
    const invoice = requireText(body.invoice, "invoice", 20, 20_000);
    const question = requireText(body.question, "question", 5, 500);

    const id = crypto.randomUUID();
    const preimage = "0x" + crypto.randomBytes(32).toString("hex");
    const paymentHash = blake2b256(preimage);
    const description = `document check ${id.slice(0, 8)}`;

    const hold = await createHoldInvoice({
      paymentHash,
      amountShannons: PRICE_SHANNONS,
      description,
      expirySeconds: INVOICE_EXPIRY_SECONDS,
    });

    const session = {
      id,
      status: "awaiting_payment",
      createdAt: new Date().toISOString(),
      input: { clause, invoice, question },
      price: {
        usd: PRICE_USD,
        shannons: PRICE_SHANNONS.toString(),
        ckb: shannonsToCkb(PRICE_SHANNONS),
        currency: CURRENCY,
      },
      payment: {
        paymentHash,
        preimage,
        amountShannons: PRICE_SHANNONS.toString(),
        invoiceAddress: hold.invoiceAddress,
        status: "open",
        expiresAt: new Date(Date.now() + INVOICE_EXPIRY_SECONDS * 1000).toISOString(),
      },
    };
    sessions.set(id, session);
    persist(session);
    json(res, 201, publicView(session));
  },

  "POST /api/session/:id/pay": async (req, res, { id }) => {
    const session = getSession(id);
    if (!session) return json(res, 404, { error: "unknown request" });
    if (session.status !== "awaiting_payment") {
      return json(res, 409, { error: `payment is not pending (status: ${session.status})` });
    }
    if (session.paying) return json(res, 409, { error: "payment is already in progress" });

    session.paying = true;
    persist(session);
    try {
      await sendPayment(session.payment.invoiceAddress);
      session.payment.status = await waitForPayment({
        paymentHash: session.payment.paymentHash,
        want: ["Inflight", "Success"],
        timeoutMs: 60_000,
      });
      session.status = "inflight";
      persist(session);
      json(res, 202, publicView(session));

      deliver(session)
        .then(() => persist(session))
        .catch((error) => {
          session.status = "failed";
          session.error = error.code ? `${error.code}: ${error.message}` : error.message;
          persist(session);
          console.error(`[${session.id}] delivery failed:`, session.error);
        });
    } catch (error) {
      session.paying = false;
      session.status = "awaiting_payment";
      persist(session);
      json(res, 503, { error: `payment could not be started: ${error.message}` });
    }
  },

  "GET /api/session/:id": async (req, res, { id }) => {
    const session = getSession(id);
    if (!session) return json(res, 404, { error: "unknown request" });
    json(res, 200, publicView(session));
  },

  "POST /api/session/:id/verify": async (req, res, { id }) => {
    const session = getSession(id);
    if (!session) return json(res, 404, { error: "unknown request" });
    if (!session.receipt) return json(res, 409, { error: "receipt is not ready" });

    const onChain = await fetchFrame(session.receipt.outpoint);
    const verification = verifyAnchoredFrame(onChain.frame, {
      paymentHash: session.payment.paymentHash,
      sourceHash: session.receipt.header.sourceHash,
      outputHash: session.receipt.header.outputHash,
      providerArgs: session.receipt.providerArgs,
    });
    session.verification = verification;
    session.verifiedAt = new Date().toISOString();
    persist(session);
    json(res, 200, {
      ok: verification.ok,
      reasons: verification.reasons,
      digest: verification.digest,
      header: verification.header,
      claim: verification.claim,
      checkedAt: session.verifiedAt,
    });
  },

  "POST /api/session/:id/tamper": async (req, res, { id }) => {
    const session = getSession(id);
    if (!session) return json(res, 404, { error: "unknown request" });
    if (!session.frameHex || !session.receipt) return json(res, 409, { error: "receipt is not ready" });

    const original = Buffer.from(session.frameHex.replace(/^0x/, ""), "hex");
    const tampered = tamperFrame(original);
    const local = verifyAnchoredFrame(tampered, {
      paymentHash: session.payment.paymentHash,
      sourceHash: session.receipt.header.sourceHash,
      outputHash: session.receipt.header.outputHash,
      providerArgs: session.receipt.providerArgs,
    });

    let chain = null;
    try {
      chain = await dryRunFrame(tampered);
    } catch (error) {
      chain = { accepted: null, error: error.message };
    }

    session.tamper = {
      at: new Date().toISOString(),
      accepted: chain?.accepted ?? null,
      scriptCode: chain?.scriptCode ?? null,
      message: chain?.message ?? chain?.error ?? null,
      localReasons: local.reasons,
      header: local.header,
      digest: local.digest,
    };
    persist(session);
    json(res, 200, session.tamper);
  },

  "POST /api/session/:id/settle": async (req, res, { id }) => {
    const session = getSession(id);
    if (!session) return json(res, 404, { error: "unknown request" });
    if (!session.receipt) return json(res, 409, { error: "receipt is not ready" });
    if (session.settlement?.settled) return json(res, 200, session.settlement);

    // Re-read the anchored record right before releasing money: the gate must
    // depend on the chain, not on a cached verification result.
    const onChain = await fetchFrame(session.receipt.outpoint);
    const verification = verifyAnchoredFrame(onChain.frame, {
      paymentHash: session.payment.paymentHash,
      sourceHash: session.receipt.header.sourceHash,
      outputHash: session.receipt.header.outputHash,
      providerArgs: session.receipt.providerArgs,
    });
    session.verification = verification;
    session.verifiedAt = new Date().toISOString();
    if (!verification.ok) {
      persist(session);
      return json(res, 409, {
        error: "verification failed; payment was not released",
        reasons: verification.reasons,
        settled: false,
      });
    }

    const holdStatus = await invoiceStatus(session.payment.paymentHash);
    if (holdStatus === "Open") {
      persist(session);
      return json(res, 409, {
        error: "payment has not arrived yet; nothing to release",
        reasons: ["invoice is still open"],
        settled: false,
      });
    }

    try {
      if (holdStatus !== "Paid") {
        await settleInvoice({
          paymentHash: session.payment.paymentHash,
          preimage: session.payment.preimage,
        });
      }
      const payerStatus = await waitForPayment({
        paymentHash: session.payment.paymentHash,
        want: ["Success"],
        timeoutMs: 60_000,
      });
      let finalInvoice = holdStatus;
      for (let i = 0; i < 20 && finalInvoice !== "Paid"; i++) {
        await new Promise((resolve) => setTimeout(resolve, 500));
        finalInvoice = await invoiceStatus(session.payment.paymentHash);
      }
      session.payment.status = payerStatus;
      session.status = "settled";
      session.settlement = {
        settled: true,
        paidAt: new Date().toISOString(),
        paymentHash: session.payment.paymentHash,
        capsuleHash: session.receipt.capsuleHash,
        txHash: session.receipt.txHash,
        outputHash: session.receipt.header.outputHash,
        sourceHash: session.receipt.header.sourceHash,
        anchorBlock: session.receipt.header.anchorBlock,
        invoiceStatus: finalInvoice,
      };
      persist(session);
      json(res, 200, session.settlement);
    } catch (error) {
      persist(session);
      json(res, 502, { error: `release failed: ${error.message}`, settled: false });
    }
  },

  "GET /api/health": async (req, res) => {
    let chain = null;
    try {
      const head = await tip();
      const provider = await providerAddress(head.client);
      chain = { reachable: true, tip: head.number.toString(), network: NETWORK, provider: provider.address };
    } catch (error) {
      chain = { reachable: false, detail: error.message };
    }
    const cfg = readerConfig();
    const modelActive = cfg.mode !== "stub" && Boolean(cfg.apiKey);
    json(res, 200, {
      chain,
      fiber: await fiberHealth(),
      reader: {
        active: modelActive ? "model" : "stub",
        model: modelActive ? cfg.model : "stub-rules-v1",
        revision: modelActive ? cfg.revision : "2026-12-16.2",
        simulated: !modelActive,
      },
      payment: { shannons: PRICE_SHANNONS.toString(), ckb: shannonsToCkb(PRICE_SHANNONS), currency: CURRENCY, usd: PRICE_USD },
    });
  },
};

const STATIC = {
  // The compiler at /settle is the product. The hero page kept its own address so
  // its screenshots and the recorded run still resolve.
  "/": ["settle.html", "text/html; charset=utf-8"],
  "/landing": ["landing.html", "text/html; charset=utf-8"],
  "/landing.css": ["landing.css", "text/css; charset=utf-8"],
  "/landing.js": ["landing.js", "text/javascript; charset=utf-8"],
  "/arrha": ["index.html", "text/html; charset=utf-8"],
  "/styles.css": ["styles.css", "text/css; charset=utf-8"],
  "/app.js": ["app.js", "text/javascript; charset=utf-8"],
  "/settle": ["settle.html", "text/html; charset=utf-8"],
  "/settle.js": ["settle.js", "text/javascript; charset=utf-8"],
  "/settle.css": ["settle.css", "text/css; charset=utf-8"],
  "/settle-preview": ["settle-preview.html", "text/html; charset=utf-8"],
  "/settle-preview.css": ["settle-preview.css", "text/css; charset=utf-8"],
  "/settle-preview.js": ["settle-preview.js", "text/javascript; charset=utf-8"],
  // The judge-facing brief, its diagram, and the poster for the recorded run.
  "/brief": ["brief.html", "text/html; charset=utf-8"],
  "/brief.css": ["brief.css", "text/css; charset=utf-8"],
  "/settlement-compiler.svg": ["settlement-compiler.svg", "image/svg+xml"],
  "/brief-poster.jpg": ["brief-poster.jpg", "image/jpeg"],
};

// The recorded run is 3.7 MB and a reviewer should be able to scrub it, so this is
// the one asset served in ranges rather than read whole.
const VIDEO_PATH = path.join(HERE, "data", "settlement-demo.mp4");
// The two-minute walkthrough: animation plus the real page, shown to judges.
const DEMO_VIDEO_PATH = path.join(HERE, "data", "arrha-demo.mp4");

function serveVideo(req, res, file = VIDEO_PATH) {
  let size;
  try {
    size = fs.statSync(file).size;
  } catch {
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    res.end("no recording");
    return;
  }
  const headers = { "content-type": "video/mp4", "accept-ranges": "bytes", "cache-control": "no-cache" };
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? "");
  if (!range) {
    res.writeHead(200, { ...headers, "content-length": size });
    fs.createReadStream(file).pipe(res);
    return;
  }
  const start = range[1] ? Number(range[1]) : 0;
  const end = range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
  if (start >= size || start > end) {
    res.writeHead(416, { ...headers, "content-range": `bytes */${size}` });
    res.end();
    return;
  }
  res.writeHead(206, { ...headers, "content-range": `bytes ${start}-${end}/${size}`, "content-length": end - start + 1 });
  fs.createReadStream(file, { start, end }).pipe(res);
}

// Vendored browser ESM for the signing keys (and anything else under /vendor/).
// Read from disk per request with a path guard; nothing outside public/ is served.
function serveVendor(res, pathname) {
  const target = path.join(PUBLIC_DIR, pathname.replace(/^\.\.?\//, ""));
  if (!target.startsWith(PUBLIC_DIR + path.sep) || !/\.(js|mjs|json|wasm)$/.test(target)) {
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    res.end("not found");
    return;
  }
  try {
    const buffer = fs.readFileSync(target);
    res.writeHead(200, { "content-type": "text/javascript; charset=utf-8", "cache-control": "public, max-age=3600" });
    res.end(buffer);
  } catch {
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    res.end("not found");
  }
}

function serveStatic(res, entry) {
  if (!entry) {
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    res.end("not found");
    return;
  }
  const [file, type] = entry;
  try {
    const buffer = fs.readFileSync(path.join(PUBLIC_DIR, file));
    res.writeHead(200, { "content-type": type, "cache-control": "no-cache" });
    res.end(buffer);
  } catch {
    res.writeHead(500, { "content-type": "text/plain; charset=utf-8" });
    res.end("missing static asset");
  }
}

const settle = createSettlementApi({ json, readBody });

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);
  const method = req.method ?? "GET";

  if (method === "GET" && STATIC[url.pathname]) {
    return serveStatic(res, STATIC[url.pathname]);
  }
  if (method === "GET" && url.pathname === "/settlement-demo.mp4") {
    return serveVideo(req, res);
  }
  if (method === "GET" && url.pathname === "/arrha-demo.mp4") {
    return serveVideo(req, res, DEMO_VIDEO_PATH);
  }
  if (method === "GET" && url.pathname.startsWith("/vendor/")) {
    return serveVendor(res, url.pathname);
  }
  if (url.pathname.startsWith("/api/settle/")) {
    const parts = url.pathname.split("/").filter(Boolean);
    try {
      if (parts.length === 3 && parts[2] === "health" && method === "GET") return await settle.health(res);
      if (parts.length === 3 && parts[2] === "sessions" && method === "POST") return await settle.create(req, res);
      if (parts.length === 4 && parts[2] === "sessions" && method === "GET") return await settle.get(res, parts[3]);
      if (parts.length === 5 && parts[2] === "sessions" && method === "POST") {
        const action = settle[parts[4]];
        if (typeof action === "function") return await action(req, res, parts[3]);
      }
      return json(res, 404, { error: "not found" });
    } catch (error) {
      const status = error.status ?? 500;
      if (status >= 500) console.error("settle", error);
      return json(res, status, { error: error.message, reasons: error.extra?.reasons ?? null });
    }
  }

  const route = `${method} ${url.pathname}`;
  const exact = routes[route];
  if (exact) {
    try {
      return await exact(req, res, {});
    } catch (error) {
      console.error(route, error);
      return json(res, 500, { error: error.message });
    }
  }

  const parts = url.pathname.split("/");
  if (parts.length === 4 && parts[1] === "api" && parts[2] === "session") {
    const handler = routes["GET /api/session/:id"];
    if (handler) {
      try {
        return await handler(req, res, { id: parts[3] });
      } catch (error) {
        console.error("GET /api/session/:id", error);
        return json(res, 500, { error: error.message });
      }
    }
  }
  if (parts.length === 5 && parts[1] === "api" && parts[2] === "session") {
    const key = `${method} /api/session/:id/${parts[4]}`;
    const handler = routes[key];
    if (handler) {
      try {
        return await handler(req, res, { id: parts[3] });
      } catch (error) {
        console.error(key, error);
        return json(res, 500, { error: error.message });
      }
    }
  }

  json(res, 404, { error: "not found" });
});

loadSessions();
server.listen(PORT, "0.0.0.0", () => {
  console.log(`Arrha running on http://127.0.0.1:${PORT} on ${NETWORK} (${sessions.size} stored sessions)`);
});
