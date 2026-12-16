import test from "node:test";
import assert from "node:assert/strict";
import { CHECK_REFUSALS, checkAgainstSheet, readInvoice } from "../lib/check.mjs";
import { textHash } from "../lib/terms.mjs";

const stub = { config: { mode: "stub", apiKey: "" } };

function terms(overrides = {}) {
  return {
    schema: "settlement-terms/1",
    reference: "PO-4417",
    currency: "USD",
    parties: { buyer: { name: "Northwind Factors" }, supplier: { name: "Harbour Logistics" } },
    amount: { cents: 1_250_000, rule: "exactly" },
    due: { rule: "net_days", days: 30 },
    delivery: { condition: "40 pallets delivered to the depot, signed for on arrival." },
    late_fee: { rule: "none" },
    as_of_date: "2026-12-16",
    source: { text_hash: textHash("net 30, 12500 usd"), compiler: "deterministic" },
    ...overrides,
  };
}

const read = (overrides = {}) => ({
  status: "read",
  invoice_date: "2026-12-16",
  amount_cents: 1_250_000,
  stated_terms_days: 30,
  contradictions: [],
  confidence: "high",
  engine: { id: "test", revision: "1", simulated: true },
  ...overrides,
});

test("a matching invoice passes with the verdict the dates imply", () => {
  const result = checkAgainstSheet(terms(), read(), { asOf: "2027-01-20" });
  assert.equal(result.ok, true, JSON.stringify(result.reasons));
  assert.equal(result.verdict, "past_due");
  assert.equal(result.claim.due_date, "2027-01-15");
  assert.equal(result.claim.invoice_days + result.claim.terms_days, result.claim.due_days);
  assert.equal(result.claim.amount_cents, 1_250_000);
  assert.deepEqual(result.checks.map((c) => c.id), ["amount", "due_date", "terms"]);
});

test("verdicts follow the as-of date on the due date and before it", () => {
  assert.equal(checkAgainstSheet(terms(), read(), { asOf: "2027-01-15" }).verdict, "due_today");
  assert.equal(checkAgainstSheet(terms(), read(), { asOf: "2027-01-14" }).verdict, "within_terms");
});

test("an invoice over the cap is refused with both numbers", () => {
  const result = checkAgainstSheet(
    terms({ amount: { cents: 1_250_000, rule: "up_to" } }),
    read({ amount_cents: 1_500_000 }),
    { asOf: "2026-12-20" },
  );
  assert.equal(result.ok, false);
  assert.equal(result.reasons[0].code, "amount_exceeds_cap");
  assert.equal(result.reasons[0].detail.cap, "$12,500.00");
  assert.equal(result.reasons[0].detail.invoice, "$15,000.00");
  assert.equal(result.claim, null);
});

test("an amount that is not the ratified amount is refused", () => {
  const result = checkAgainstSheet(terms(), read({ amount_cents: 1_200_000 }), { asOf: "2026-12-20" });
  assert.equal(result.ok, false);
  assert.equal(result.reasons[0].code, "amount_mismatch");
});

test("an invoice claiming longer terms than the sheet is refused", () => {
  const result = checkAgainstSheet(terms(), read({ stated_terms_days: 60 }), { asOf: "2026-12-20" });
  assert.equal(result.ok, false);
  assert.equal(result.reasons[0].code, "terms_conflict");
  assert.deepEqual(result.reasons[0].detail, { ratified_terms_days: 30, invoice_terms_days: 60 });
});

test("an invoice dated on the ratified due date passes; one dated after it is refused", () => {
  const sheet = terms({ due: { rule: "explicit_date", date: "2027-01-31" } });
  const onTime = checkAgainstSheet(sheet, read({ invoice_date: "2027-01-31", stated_terms_days: null }), { asOf: "2027-01-31" });
  assert.equal(onTime.ok, true, JSON.stringify(onTime.reasons));
  assert.equal(onTime.claim.terms_days, 0);

  const late = checkAgainstSheet(sheet, read({ invoice_date: "2027-02-10", stated_terms_days: null }), { asOf: "2027-02-10" });
  assert.equal(late.ok, false);
  assert.equal(late.reasons[0].code, "invoice_after_due_date");
});

test("an unreadable invoice becomes review_needed, not a guess", () => {
  const result = checkAgainstSheet(terms(), { status: "unreadable", questions: ["The total could not be read."] }, { asOf: "2026-12-20" });
  assert.equal(result.ok, false);
  assert.equal(result.verdict, "review_needed");
  assert.equal(result.reasons[0].code, "review_needed");
  assert.equal(result.claim, null);
});

test("a sheet that fails validation cannot be used to check anything", () => {
  const result = checkAgainstSheet(terms({ amount: { cents: 0, rule: "exactly" } }), read(), { asOf: "2026-12-20" });
  assert.equal(result.ok, false);
  assert.equal(result.reasons[0].code, "sheet_invalid");
});

test("every refusal code has a sentence a reader understands", () => {
  for (const [code, message] of Object.entries(CHECK_REFUSALS)) {
    assert.ok(message.length > 15, code);
  }
});

test("the invoice reader extracts the date, total and terms from a plain invoice", async () => {
  const result = await readInvoice(
    "INVOICE 8841\nDated 2026-12-16\nSupplier: Harbour Logistics\nTotal due USD 12,500.00\nPayment net 30\n",
    stub,
  );
  assert.equal(result.status, "read");
  assert.equal(result.invoice_date, "2026-12-16");
  assert.equal(result.amount_cents, 1_250_000);
  assert.equal(result.stated_terms_days, 30);
  assert.equal(result.engine.simulated, true);
});

test("the invoice reader asks when the total or the date is missing", async () => {
  const noTotal = await readInvoice("Invoice 8841 dated 2026-12-16, payment net 30.", stub);
  assert.equal(noTotal.status, "unreadable");
  assert.match(noTotal.questions.join(" "), /total/i);

  const noDate = await readInvoice("Invoice 8841. Total due USD 900.00", stub);
  assert.equal(noDate.status, "unreadable");
  assert.match(noDate.questions.join(" "), /date/i);
});

test("a low-confidence model reading is treated as unreadable", async () => {
  const result = await readInvoice("blurry scan", {
    config: { mode: "openai", apiKey: "k", model: "m" },
    callModel: async () => ({
      invoice_date: "2026-12-16",
      amount_cents: 90000,
      stated_terms_days: null,
      contradictions: [],
      confidence: "low",
    }),
  });
  assert.equal(result.status, "unreadable");
});

test("model contradictions are surfaced rather than resolved", async () => {
  const result = await readInvoice("invoice text", {
    config: { mode: "openai", apiKey: "k", model: "m" },
    callModel: async () => ({
      invoice_date: "2026-12-16",
      amount_cents: 90000,
      contradictions: ["the total appears as 900.00 and 950.00"],
      confidence: "high",
    }),
  });
  assert.equal(result.status, "unreadable");
  assert.match(result.questions[0], /900\.00 and 950\.00/);
});

test("a model failure falls back to the deterministic reader and says so", async () => {
  const result = await readInvoice("Invoice dated 2027-01-02, total due USD 400.00", {
    config: { mode: "openai", apiKey: "k", model: "broken" },
    callModel: async () => { throw new Error("timeout"); },
  });
  assert.equal(result.status, "read");
  assert.equal(result.amount_cents, 40_000);
  assert.equal(result.engine.fallback_from, "broken");
});
