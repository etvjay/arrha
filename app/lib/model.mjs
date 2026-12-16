// Document reader. The stub is the default and is labelled as such. When a
// model endpoint is configured, the same interface makes a real call and the
// capsule records the model that produced the answer. Any failure falls back
// to the stub, and the answer says so.
import { canonicalize } from "./capsule.mjs";

const STUB_MODEL = { id: "stub-rules-v1", revision: "2026-12-16.2", simulated: true };

const MONTHS = {
  january: 1, february: 2, march: 3, april: 4, may: 5, june: 6,
  july: 7, august: 8, september: 9, october: 10, november: 11, december: 12,
};

const NUMBER_WORDS = {
  ten: 10, fifteen: 15, twenty: 20, thirty: 30, forty: 40, fortyfive: 45,
  sixty: 60, ninety: 90,
};

export function readerConfig(env = process.env) {
  const mode = (env.MODEL_PROVIDER ?? (env.MODEL_API_KEY ? "openai" : "stub")).toLowerCase();
  return {
    mode: mode === "stub" ? "stub" : mode,
    // Accept a base URL or a full /chat/completions URL; the request appends the path.
    baseUrl: (env.MODEL_BASE_URL ?? "https://api.tokenfactory.us-north1.nebius.com/v1")
      .replace(/\/+$/, "")
      .replace(/\/chat\/completions$/, ""),
    apiKey: env.MODEL_API_KEY ?? "",
    model: env.MODEL_ID ?? "zai-org/GLM-5.3-Flash",
    revision: env.MODEL_REVISION ?? env.MODEL_ID ?? "unknown",
    timeoutMs: Number(env.MODEL_TIMEOUT_MS ?? 30_000),
  };
}

function termDays(text) {
  const digits = text.match(/(?:net|within)\s*\(?\s*(\d{1,3})\s*\)?\s*(?:calendar\s+)?days?/i);
  if (digits) return Number(digits[1]);
  const bare = text.match(/net\s*(\d{1,3})\b/i);
  if (bare) return Number(bare[1]);
  const words = text.match(/(?:within|net)\s+([a-z]+(?:\s+[a-z]+)?)\s*\(?(\d{1,3})?\)?\s*days?/i);
  if (words) {
    const key = words[1].replace(/\s+/g, "");
    if (NUMBER_WORDS[key]) return NUMBER_WORDS[key];
    if (words[2]) return Number(words[2]);
  }
  if (/due upon receipt/i.test(text)) return 0;
  return null;
}

function money(text) {
  const m = text.match(
    /(?:total(?:\s+due)?|amount\s+due|balance\s+due|amount)\s*[:\-]?\s*(USD|EUR|GBP)?\s*([$€£])?\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i,
  );
  if (!m) return null;
  const symbol = m[2] === "€" ? "EUR" : m[2] === "£" ? "GBP" : m[2] === "$" ? "USD" : null;
  return { currency: (m[1] ?? symbol ?? "USD").toUpperCase(), amount: m[3].replace(/,/g, "") };
}

function isoDate(text, labels) {
  for (const label of labels) {
    const m = text.match(
      new RegExp(`${label}\\s*[:\\-]?\\s*([0-9]{4}-[0-9]{2}-[0-9]{2}|[0-9]{1,2}\\s+[A-Za-z]+\\s+[0-9]{4})`, "i"),
    );
    if (!m) continue;
    const value = m[1];
    if (/^[0-9]{4}-/.test(value)) return value;
    const [day, monthName, year] = value.split(/\s+/);
    const month = MONTHS[monthName.toLowerCase()];
    if (!month) continue;
    return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }
  return null;
}

function addDays(iso, days) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function daysBetween(a, b) {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

export function readWithStub({ clause, invoice, question }, { today = new Date().toISOString().slice(0, 10) } = {}) {
  const terms = termDays(clause);
  const amount = money(invoice);
  const invoiceDate = isoDate(invoice, ["invoice date", "issued", "date of issue"]);
  const invoiceRef = (invoice.match(/invoice\s*(?:no\.?|number|#)?\s*[:\-]?\s*([A-Z0-9][A-Z0-9\-/]{2,})/i) ?? [])[1] ?? null;
  const dueDate = invoiceDate && terms !== null ? addDays(invoiceDate, terms) : null;

  const findings = [];
  if (terms !== null) {
    findings.push(
      terms === 0
        ? "The clause requires payment on receipt."
        : `The clause allows ${terms} days from the invoice date.`,
    );
  } else {
    findings.push("No payment window was found in the clause.");
  }
  if (amount) {
    findings.push(
      `${invoiceRef ? `Invoice ${invoiceRef} bills` : "The invoice bills"} ${amount.currency} ${Number(amount.amount).toLocaleString("en-US", { minimumFractionDigits: 2 })}.`,
    );
  } else {
    findings.push("No total amount was found on the invoice.");
  }

  let verdict = "review_needed";
  let headline = "The documents need a human look";
  let confidence = 0.42;

  if (terms !== null && amount && dueDate) {
    const overdueBy = daysBetween(dueDate, today);
    if (overdueBy > 0) {
      verdict = "past_due";
      headline = `Invoice ${invoiceRef ?? ""} is ${overdueBy} day${overdueBy === 1 ? "" : "s"} past the agreed term`.replace(/\s+/g, " ");
      confidence = 0.91;
      findings.push(`Payment was due ${dueDate}; ${overdueBy} days have passed.`);
    } else if (overdueBy === 0) {
      verdict = "due_today";
      headline = "Payment is due today under the agreed term";
      confidence = 0.91;
      findings.push(`Payment is due ${dueDate}.`);
    } else {
      verdict = "within_terms";
      headline = `Invoice ${invoiceRef ?? ""} is still within the agreed term`.replace(/\s+/g, " ");
      confidence = 0.9;
      findings.push(`Payment is due ${dueDate}, ${-overdueBy} days from now.`);
    }
  } else if (terms !== null && amount) {
    verdict = "terms_found";
    headline = "Payment terms found, but the invoice date is missing";
    confidence = 0.6;
  }

  return {
    verdict,
    headline,
    amount_due: amount ? amount.amount : null,
    currency: amount ? amount.currency : null,
    invoice_ref: invoiceRef,
    terms_days: terms,
    invoice_date: invoiceDate,
    due_date: dueDate,
    confidence,
    findings,
    question,
    generated_at: today,
    engine: { ...STUB_MODEL },
  };
}

const SYSTEM_PROMPT = `You read a payment clause and an invoice, then answer one question about them.
Return only a JSON object with exactly these keys:
{
  "verdict": one of "past_due", "within_terms", "due_today", "terms_found", "review_needed",
  "headline": a single sentence under 140 characters, naming the invoice if it has a number,
  "amount_due": the amount as a decimal string without separators, or null,
  "currency": ISO 4217 code, or null,
  "invoice_ref": the invoice number as a string, or null,
  "terms_days": integer days allowed by the clause, or null,
  "invoice_date": "YYYY-MM-DD", or null,
  "due_date": "YYYY-MM-DD", or null,
  "confidence": a number from 0 to 1 reflecting how well the documents support the verdict,
  "findings": 2 to 5 short strings that cite what in the documents supports the verdict
}
Use only the supplied documents. Do not invent dates or amounts. Do not give legal advice.
Compute due_date from invoice_date plus terms_days when both are known.`;

function normalise(raw, question, today, cfg) {
  if (!raw || typeof raw !== "object") throw new Error("model returned no object");
  const verdicts = new Set(["past_due", "within_terms", "due_today", "terms_found", "review_needed"]);
  if (!verdicts.has(raw.verdict)) throw new Error(`unsupported verdict: ${raw.verdict}`);
  if (typeof raw.headline !== "string" || raw.headline.length < 8) throw new Error("headline missing");
  const confidence = Number(raw.confidence);
  if (!Number.isFinite(confidence) || confidence < 0 || confidence > 1) throw new Error("confidence out of range");
  const findings = Array.isArray(raw.findings)
    ? raw.findings.filter((f) => typeof f === "string" && f.length > 3).slice(0, 6)
    : [];
  if (findings.length < 1) throw new Error("findings missing");
  const date = (value) => (typeof value === "string" && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value) ? value : null);
  const decimal = (value) => {
    if (value === null || value === undefined) return null;
    const n = Number(String(value).replace(/,/g, ""));
    return Number.isFinite(n) ? n.toFixed(2) : null;
  };
  const currency = typeof raw.currency === "string" && /^[A-Za-z]{3}$/.test(raw.currency)
    ? raw.currency.toUpperCase()
    : null;
  const termsDays = Number.isInteger(raw.terms_days) ? raw.terms_days : null;

  return {
    verdict: raw.verdict,
    headline: raw.headline.slice(0, 160),
    amount_due: decimal(raw.amount_due),
    currency,
    invoice_ref: typeof raw.invoice_ref === "string" ? raw.invoice_ref.slice(0, 40) : null,
    terms_days: termsDays,
    invoice_date: date(raw.invoice_date),
    due_date: date(raw.due_date),
    confidence: Math.round(confidence * 100) / 100,
    findings,
    question,
    generated_at: today,
    engine: { id: cfg.model, revision: cfg.revision, simulated: false },
  };
}

async function readWithModel(input, cfg) {
  const today = new Date().toISOString().slice(0, 10);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), cfg.timeoutMs);
  try {
    const response = await fetch(`${cfg.baseUrl}/chat/completions`, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${cfg.apiKey}`,
      },
      body: JSON.stringify({
        model: cfg.model,
        temperature: 0,
        max_tokens: 1500,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          {
            role: "user",
            content: `Payment clause:\n${input.clause}\n\nInvoice:\n${input.invoice}\n\nQuestion: ${input.question}\n\nToday is ${today}.`,
          },
        ],
      }),
    });
    if (!response.ok) {
      const detail = (await response.text()).slice(0, 300);
      throw new Error(`model endpoint returned ${response.status}: ${detail}`);
    }
    const payload = await response.json();
    const message = payload?.choices?.[0]?.message ?? {};
    if (message.refusal) throw new Error(`model refused: ${String(message.refusal).slice(0, 120)}`);
    if (!message.content) throw new Error("model returned no content");
    const content = String(message.content)
      .trim()
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "");
    return normalise(JSON.parse(content), input.question, today, cfg);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Read the documents with the configured reader. The stub is used when no
 * endpoint is configured; a failed model call also falls back to the stub so
 * the demo survives a network failure. The answer always states which engine
 * produced it, and that statement is inside the signed capsule.
 */
export async function readDocuments(input) {
  const cfg = readerConfig();
  if (cfg.mode === "stub" || !cfg.apiKey) {
    return readWithStub(input);
  }
  try {
    return await readWithModel(input, cfg);
  } catch (error) {
    const fallback = readWithStub(input);
    fallback.engine = {
      ...STUB_MODEL,
      fallback_from: cfg.model,
      fallback_reason: String(error.message).slice(0, 200),
    };
    return fallback;
  }
}

/** The answer bytes the receipt commits to. Canonical so the hash is stable. */
export function answerBytes(answer) {
  return Buffer.from(canonicalize(answer), "utf8");
}
