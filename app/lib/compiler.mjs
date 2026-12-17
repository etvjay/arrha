// Compile a negotiation in plain words into a term sheet. The model is asked to
// read, never to decide: whatever it returns passes the deterministic validator
// in terms.mjs before anyone sees a sheet, and a missing or contradictory term
// becomes a question or a refusal instead of a guess. If the model call fails,
// a deterministic reader produces the same shape and says so in `engine`.
import { canonicalize } from "./capsule.mjs";
import {
  TERMS_SCHEMA,
  isoDays,
  renderSheet,
  sheetDigest,
  textHash,
  validateTerms,
  dueFor,
} from "./terms.mjs";

const STUB_ENGINE = { id: "deterministic-rules-v1", revision: "2026-12-16.1", simulated: true };

export function compilerConfig(env = process.env) {
  const mode = (env.MODEL_PROVIDER ?? (env.MODEL_API_KEY ? "openai" : "stub")).toLowerCase();
  return {
    mode: mode === "stub" ? "stub" : mode,
    baseUrl: (env.MODEL_BASE_URL ?? "https://api.tokenfactory.us-north1.nebius.com/v1")
      .replace(/\/+$/, "")
      .replace(/\/chat\/completions$/, ""),
    apiKey: env.MODEL_API_KEY ?? "",
    model: env.MODEL_ID ?? "zai-org/GLM-5.3-Flash",
    revision: env.MODEL_REVISION ?? env.MODEL_ID ?? "unknown",
    timeoutMs: Number(env.MODEL_TIMEOUT_MS ?? 120_000),
  };
}

const SYSTEM_PROMPT = `You compile a negotiated commercial settlement into a JSON term sheet.

Rules:
- Never invent an amount, date, percentage, party or delivery term that is not in the text.
- If a term needed to settle is missing or ambiguous, ask for it: status "needs_clarification" with a short question per missing term.
- If the text states two different values for the same term, refuse: status "refused".
- Money is reported in integer cents. "net 30" means rule net_days with days 30. "due 2027-01-31" means rule explicit_date.
- Only discount windows that name both a percentage and a day count are accepted.

Reply with JSON only, one of:
{"status":"compiled","terms":{"reference":"...","currency":"USD","parties":{"buyer":{"name":"..."},"supplier":{"name":"..."}},"amount":{"cents":1250000,"rule":"exactly|up_to"},"due":{"rule":"net_days|explicit_date|discount_window","days":30,"date":"YYYY-MM-DD","discount_pct":2,"discount_days":10},"delivery":{"condition":"..."},"late_fee":{"rule":"none|flat_cents|pct_per_month","cents":0,"pct":0}}}
{"status":"needs_clarification","questions":["..."]}
{"status":"refused","reasons":["..."]}`;

const MONTHS = {
  january: 1, february: 2, march: 3, april: 4, may: 5, june: 6,
  july: 7, august: 8, september: 9, october: 10, november: 11, december: 12,
  jan: 1, feb: 2, mar: 3, apr: 4, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
};

const NUMBER_WORDS = {
  ten: 10, fifteen: 15, thirty: 30, forty: 40, fortyfive: 45, sixty: 60, ninety: 90,
};

function toCents(digits) {
  const value = Number(String(digits).replace(/,/g, ""));
  if (!Number.isFinite(value)) return null;
  return Math.round(value * 100);
}

/** Amounts that carry a currency marker, so day counts and percentages are not read as money. */
function extractAmounts(text) {
  const found = [];
  const patterns = [
    /(?:usd|us\$|\$)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/gi,
    /([0-9][0-9,]*(?:\.[0-9]{1,2})?)\s*(?:usd|dollars)\b/gi,
  ];
  for (const pattern of patterns) {
    for (const match of text.matchAll(pattern)) {
      const cents = toCents(match[1]);
      if (cents && !found.includes(cents)) found.push(cents);
    }
  }
  return found;
}

/**
 * "net 30" states the terms; "within 10 days" usually states a discount window.
 * So the explicit net form is read first, and the softer form is only used when
 * the text is not describing a discount.
 */
function extractTermsDays(text, { allowWithin = true } = {}) {
  const net = text.match(/net\s*\(?\s*(\d{1,3})\s*\)?/i)
    ?? text.match(/(\d{1,3})\s*days?\s*(?:net|from\s+(?:the\s+)?invoice)/i);
  if (net) return Number(net[1]);
  const netWord = text.match(/net\s+([a-z-]+)\s*days?/i);
  if (netWord) {
    const key = netWord[1].toLowerCase().replace(/-/g, "");
    if (NUMBER_WORDS[key]) return NUMBER_WORDS[key];
  }
  if (allowWithin) {
    const within = text.match(/within\s+\(?\s*(\d{1,3})\s*\)?\s*(?:calendar\s+)?days?/i)
      ?? text.match(/(?:payment|payable)\s+within\s+\(?\s*(\d{1,3})\s*\)?/i);
    if (within) return Number(within[1]);
    const withinWord = text.match(/within\s+([a-z-]+)\s*days?/i);
    if (withinWord) {
      const key = withinWord[1].toLowerCase().replace(/-/g, "");
      if (NUMBER_WORDS[key]) return NUMBER_WORDS[key];
    }
  }
  if (/due (?:up)?on receipt|payable on receipt/i.test(text)) return 0;
  return null;
}

function extractExplicitDate(text) {
  const iso = text.match(/due\s+(?:on\s+|by\s+)?(\d{4}-\d{2}-\d{2})/i);
  if (iso) return iso[1];
  const dmy = text.match(/due\s+(?:on\s+|by\s+)?(\d{1,2})\s+([a-z]{3,9})\.?,?\s+(\d{4})/i);
  if (dmy) {
    const month = MONTHS[dmy[2].toLowerCase()];
    if (month) return `${dmy[3]}-${String(month).padStart(2, "0")}-${String(Number(dmy[1])).padStart(2, "0")}`;
  }
  const mdy = text.match(/due\s+(?:on\s+|by\s+)?([a-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})/i);
  if (mdy) {
    const month = MONTHS[mdy[1].toLowerCase()];
    if (month) return `${mdy[3]}-${String(month).padStart(2, "0")}-${String(Number(mdy[2])).padStart(2, "0")}`;
  }
  return null;
}

function extractDiscount(text) {
  const match = text.match(/(\d{1,2}(?:\.\d+)?)\s*%\s*(?:discount\s*)?(?:if\s+paid\s+|when\s+paid\s+)?within\s+(\d{1,3})\s*days/i);
  if (!match) return null;
  return { pct: Number(match[1]), days: Number(match[2]) };
}

function extractDelivery(text) {
  const labelled = text.match(/delivery(?:\s+(?:condition|terms?))?\s*[:\-]\s*([^.]{5,400})/i);
  if (labelled) return labelled[1].trim().replace(/[;,]+$/, "");
  const sentence = text.match(/([^.\n]*\bdeliver(?:y|ed|s|ing)?\b[^.\n]{5,300})\./i);
  if (sentence) return sentence[1].trim();
  return null;
}

function extractLateFee(text) {
  const flat = text.match(/late fee of\s*(?:usd|us\$|\$)?\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i);
  if (flat) {
    const cents = toCents(flat[1]);
    if (cents) return { rule: "flat_cents", cents };
  }
  const pct = text.match(/(\d{1,2}(?:\.\d+)?)\s*%\s*(?:per|a)\s*month/i);
  if (pct) return { rule: "pct_per_month", pct: Number(pct[1]) };
  return { rule: "none" };
}

/** Assemble a sheet from structured hints plus what the text states. */
function stubCompile(input) {
  // Threads and forwarded emails wrap mid-sentence; a delivery condition that
  // spans a line break is still one condition.
  const text = String(input.negotiation ?? "").replace(/\s*\n\s*/g, " ");
  const questions = [];
  const refusal = [];

  const buyer = input.buyer?.trim();
  const supplier = input.supplier?.trim();
  const reference = input.reference?.trim();
  if (!buyer || !supplier) questions.push("Who is the buyer and who is the supplier? Name both parties.");
  if (!reference) questions.push("What purchase reference should the sheet quote?");
  if (buyer && supplier && buyer.toLowerCase() === supplier.toLowerCase()) {
    refusal.push("the buyer and supplier are named identically, so there is no second party to pay");
  }

  const amounts = extractAmounts(text);
  if (amounts.length > 1) {
    refusal.push(`the text states ${amounts.length} different amounts (${amounts.join(", ")} cents), so the amount is contested`);
  }
  if (amounts.length === 0) questions.push("What amount is being settled?");
  const cap = amounts.length === 1 && /\b(?:up to|not exceeding|maximum of|no more than)\b/i.test(text);

  const explicitDate = extractExplicitDate(text);
  const discount = extractDiscount(text);
  const termsDays = extractTermsDays(text, { allowWithin: !discount });

  if (explicitDate && termsDays !== null) {
    questions.push("The text gives both a day count and a fixed due date. Which one governs?");
  }

  const due = {};
  if (explicitDate && termsDays === null) {
    if (isoDays(explicitDate) === null) refusal.push(`the due date ${explicitDate} is not a real calendar date`);
    else Object.assign(due, { rule: "explicit_date", date: explicitDate });
  } else if (discount && !explicitDate) {
    Object.assign(due, { rule: "discount_window", days: termsDays ?? discount.days, discount_pct: discount.pct, discount_days: discount.days });
    if (termsDays === null) questions.push("A discount was offered but the payment terms were not stated. How many days are the terms?");
  } else if (termsDays !== null && !explicitDate) {
    Object.assign(due, { rule: "net_days", days: termsDays });
  } else if (!explicitDate && termsDays === null) {
    questions.push("When is payment due? State a day count (net 30) or a fixed date.");
  }

  const delivery = input.delivery?.trim() || extractDelivery(text);
  if (!delivery) questions.push("What delivery condition must be met before payment?");

  if (refusal.length) {
    return {
      status: "refused",
      reasons: refusal.map((message, i) => ({
        code: i === 0 && amounts.length > 1 ? "amount_conflict" : "parties_conflict",
        message,
      })),
    };
  }
  if (questions.length) return { status: "needs_clarification", questions };

  return {
    status: "compiled",
    terms: {
      schema: TERMS_SCHEMA,
      reference,
      currency: "USD",
      parties: { buyer: { name: buyer }, supplier: { name: supplier } },
      amount: { cents: amounts[0], rule: cap ? "up_to" : "exactly" },
      due,
      delivery: { condition: delivery },
      late_fee: extractLateFee(text),
    },
  };
}

async function compileWithModel(input, cfg, callModel) {
  const today = new Date().toISOString().slice(0, 10);
  const user = [
    `Buyer of record: ${input.buyer ?? "(not supplied)"}`,
    `Supplier of record: ${input.supplier ?? "(not supplied)"}`,
    `Reference: ${input.reference ?? "(not supplied)"}`,
    `Today is ${today}.`,
    ``,
    `Negotiation:`,
    String(input.negotiation ?? ""),
  ].join("\n");

  const payload = callModel
    ? await callModel({ system: SYSTEM_PROMPT, user, cfg })
    : await defaultCallModel({ system: SYSTEM_PROMPT, user, cfg });
  return interpretModelOutput(payload, input, cfg);
}

async function defaultCallModel({ system, user, cfg }) {
  // Reasoning tokens count against max_tokens, and how many a negotiation needs
  // varies between calls: with a fixed budget the same thread sometimes came
  // back with an empty message and finish_reason "length". So the first attempt
  // uses the configured budget and an exhausted one is retried with a wider one
  // before the caller falls back.
  const base = Number(process.env.COMPILER_MAX_TOKENS ?? 8192);
  const budgets = [base, base * 2, base * 4];
  let last = null;
  for (const budget of budgets) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), cfg.timeoutMs);
    try {
      const response = await fetch(`${cfg.baseUrl}/chat/completions`, {
        method: "POST",
        signal: controller.signal,
        headers: { "content-type": "application/json", authorization: `Bearer ${cfg.apiKey}` },
        body: JSON.stringify({
          model: cfg.model,
          temperature: 0,
          max_tokens: budget,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: system },
            { role: "user", content: user },
          ],
        }),
      });
      if (!response.ok) throw new Error(`model endpoint returned ${response.status}: ${(await response.text()).slice(0, 200)}`);
      const json = await response.json();
      const choice = json?.choices?.[0] ?? {};
      const message = choice.message ?? {};
      if (message.refusal) throw new Error(`model refused: ${String(message.refusal).slice(0, 120)}`);
      if (!message.content) {
        last = new Error(`model returned no content (finish_reason: ${choice.finish_reason ?? "unknown"})`);
        if (choice.finish_reason === "length") continue;
        throw last;
      }
      return JSON.parse(String(message.content).trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, ""));
    } finally {
      clearTimeout(timer);
    }
  }
  throw last ?? new Error("model returned no content");
}

function interpretModelOutput(raw, input, cfg) {
  const status = String(raw?.status ?? "");
  const engine = { id: cfg.model, revision: cfg.revision, simulated: false };

  if (status === "refused") {
    const reasons = Array.isArray(raw.reasons) ? raw.reasons : [String(raw.reasons ?? "the model refused")];
    return { status: "refused", reasons: reasons.map((message) => ({ code: "model_refused", message: String(message) })), engine };
  }
  if (status === "needs_clarification") {
    const questions = Array.isArray(raw.questions) ? raw.questions.map(String) : [];
    return { status: "needs_clarification", questions: questions.length ? questions : ["Which term is unclear?"], engine };
  }
  if (status !== "compiled" || !raw.terms) {
    throw new Error(`model returned an unusable status: ${status || "(none)"}`);
  }
  return { status: "compiled", terms: normaliseModelTerms(raw.terms, input), engine };
}

/** Coerce shape only. Values are never changed, only re-typed where the schema needs integers. */
function normaliseModelTerms(raw, input) {
  // Values the caller supplies (the parties of record and the reference the
  // buyer will quote) outrank the model's reading of a subject line.
  const pick = (supplied, read) => String(supplied ?? "").trim() || String(read ?? "").trim();
  const terms = {
    schema: TERMS_SCHEMA,
    reference: pick(input.reference, raw.reference),
    currency: String(raw.currency ?? "USD").toUpperCase(),
    parties: {
      buyer: { name: pick(input.buyer, raw.parties?.buyer?.name) },
      supplier: { name: pick(input.supplier, raw.parties?.supplier?.name) },
    },
    amount: {
      cents: Number.isInteger(raw.amount?.cents) ? raw.amount.cents : Math.round(Number(raw.amount?.cents ?? 0)),
      rule: raw.amount?.rule === "up_to" ? "up_to" : raw.amount?.rule === "exactly" ? "exactly" : String(raw.amount?.rule ?? ""),
    },
    due: {},
    delivery: { condition: String(raw.delivery?.condition ?? input.delivery ?? "").trim() },
    late_fee: { rule: "none" },
  };
  const due = raw.due ?? {};
  if (due.rule === "net_days") terms.due = { rule: "net_days", days: Number(due.days) };
  else if (due.rule === "explicit_date") terms.due = { rule: "explicit_date", date: String(due.date ?? "") };
  else if (due.rule === "discount_window") {
    terms.due = {
      rule: "discount_window",
      days: Number(due.days),
      discount_pct: Number(due.discount_pct),
      discount_days: Number(due.discount_days),
    };
  } else terms.due = { rule: String(due.rule ?? "") };

  const fee = raw.late_fee ?? { rule: "none" };
  if (fee.rule === "flat_cents") terms.late_fee = { rule: "flat_cents", cents: Number(fee.cents) };
  else if (fee.rule === "pct_per_month") terms.late_fee = { rule: "pct_per_month", pct: Number(fee.pct) };
  return terms;
}

function finalise(compiled, input) {
  const asOf = input.asOf ?? new Date().toISOString().slice(0, 10);
  const source = {
    text_hash: textHash(input.negotiation ?? ""),
    compiler: compiled.engine?.simulated ? "deterministic" : `model:${compiled.engine?.id}`,
  };
  if (compiled.status !== "compiled") return { ...compiled, source };
  const terms = { ...compiled.terms, as_of_date: asOf, source };

  const check = validateTerms(terms);
  if (!check.ok) {
    // The compiler produced something the validator rejects. Ask, do not repair.
    return {
      status: "needs_clarification",
      questions: check.errors.map((e) => `${e.message} (${e.field})`),
      errors: check.errors,
      engine: compiled.engine,
      source,
    };
  }

  const digest = sheetDigest(terms);
  return {
    status: "compiled",
    terms,
    digest,
    render: renderSheet(terms, digest),
    engine: compiled.engine,
    // The check needs a due date per invoice; surfacing it here keeps the
    // arithmetic in one place instead of re-derived by the page or the CLI.
    due_for_today: dueFor(terms, asOf),
    terms_bytes: Buffer.from(canonicalize(terms), "utf8").length,
  };
}

/**
 * Compile a negotiation. Never throws for bad input: a missing term becomes a
 * question, a contested term becomes a refusal, and a model failure becomes a
 * deterministic read that labels itself.
 */
export async function compileTerms(input, { config, callModel } = {}) {
  const cfg = config ?? compilerConfig();
  const hints = {
    buyer: input.buyer,
    supplier: input.supplier,
    reference: input.reference,
    delivery: input.delivery,
    asOf: input.asOf,
  };
  const text = String(input.negotiation ?? "").trim();
  if (text.length < 8) {
    return { status: "needs_clarification", questions: ["Paste the negotiation you want compiled."], engine: STUB_ENGINE };
  }

  if (cfg.mode === "stub" || (!cfg.apiKey && !callModel)) {
    return finalise(
      { ...stubCompile({ ...hints, negotiation: text }), engine: STUB_ENGINE },
      { ...hints, negotiation: text },
    );
  }
  try {
    return finalise(await compileWithModel({ ...hints, negotiation: text }, cfg, callModel), { ...hints, negotiation: text });
  } catch (error) {
    const fallback = stubCompile({ ...hints, negotiation: text });
    const engine = { ...STUB_ENGINE, fallback_from: cfg.model, fallback_reason: String(error.message).slice(0, 200) };
    return finalise({ ...fallback, engine }, { ...hints, negotiation: text });
  }
}

export function describeCompiler(engine) {
  if (!engine) return "compiler unknown";
  if (engine.simulated) {
    return engine.fallback_from
      ? `deterministic reader (model ${engine.fallback_from} failed: ${engine.fallback_reason})`
      : "deterministic reader, no model configured";
  }
  return `model ${engine.id} (${engine.revision})`;
}

export { STUB_ENGINE, SYSTEM_PROMPT };
