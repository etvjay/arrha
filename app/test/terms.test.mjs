import test from "node:test";
import assert from "node:assert/strict";
import {
  TERMS_SCHEMA,
  TERM_ERRORS,
  addDays,
  describeAmount,
  describeDue,
  dueFor,
  humanOnlyClauses,
  isoDays,
  renderSheet,
  sheetDigest,
  textHash,
  validateTerms,
} from "../lib/terms.mjs";

function baseSheet(overrides = {}) {
  return {
    schema: TERMS_SCHEMA,
    reference: "PO-4417",
    currency: "USD",
    parties: { buyer: { name: "Northwind Factors" }, supplier: { name: "Harbour Logistics" } },
    amount: { cents: 1_250_000, rule: "exactly" },
    due: { rule: "net_days", days: 30 },
    delivery: { condition: "Delivery of 40 pallets to the buyer's depot, signed for on arrival." },
    late_fee: { rule: "none" },
    as_of_date: "2026-12-16",
    source: { text_hash: textHash("net 30, 12,500 usd, delivery to depot"), compiler: "deterministic" },
    ...overrides,
  };
}

const codes = (result) => result.errors.map((e) => e.code);

test("a complete net-30 sheet validates", () => {
  const result = validateTerms(baseSheet());
  assert.deepEqual(result.errors, []);
  assert.equal(result.ok, true);
});

test("every rejection reason is reachable and named", () => {
  const cases = [
    [{ schema: "settlement-terms/2" }, "schema_unknown"],
    [{ currency: "EUR" }, "currency_unsupported"],
    [{ reference: "" }, "reference_missing"],
    [{ reference: "x".repeat(65) }, "reference_missing"],
    [{ parties: { buyer: { name: "A" } } }, "party_missing"],
    [{ parties: { buyer: { name: "A" }, supplier: { name: "A" } } }, "parties_identical"],
    [{ amount: { cents: 0, rule: "exactly" } }, "amount_invalid"],
    [{ amount: { cents: 100, rule: "approx" } }, "amount_rule_unknown"],
    [{ due: { rule: "upon_delivery" } }, "due_rule_unknown"],
    [{ due: { rule: "net_days", days: 366 } }, "due_days_out_of_range"],
    [{ due: { rule: "net_days", days: -1 } }, "due_days_out_of_range"],
    [{ due: { rule: "explicit_date", date: "2026-02-31" } }, "due_date_invalid"],
    [{ due: { rule: "discount_window", days: 30, discount_pct: 2, discount_days: 30 } }, "discount_window_invalid"],
    [{ due: { rule: "discount_window", days: 30, discount_pct: 0, discount_days: 10 } }, "discount_window_invalid"],
    [{ delivery: { condition: "  " } }, "delivery_condition_missing"],
    [{ late_fee: { rule: "flat_cents", cents: 0 } }, "late_fee_invalid"],
    [{ late_fee: { rule: "pct_per_month", pct: 40 } }, "late_fee_invalid"],
    [{ late_fee: { rule: "compound" } }, "late_fee_invalid"],
    [{ as_of_date: "16/12/2026" }, "as_of_date_invalid"],
    [{ source: { text_hash: "0x1234", compiler: "deterministic" } }, "source_text_missing"],
  ];
  for (const [override, code] of cases) {
    const result = validateTerms(baseSheet(override));
    assert.equal(result.ok, false, `${code} should fail`);
    assert.ok(codes(result).includes(code), `${code} expected, got ${codes(result).join(",")}`);
    assert.equal(TERM_ERRORS[code].length > 10, true);
  }
});

test("all gaps are reported together so one clarification round is enough", () => {
  const result = validateTerms({
    schema: TERMS_SCHEMA,
    currency: "USD",
    amount: { cents: 0, rule: "exactly" },
    parties: {},
    due: { rule: "net_days", days: 400 },
    as_of_date: "2026-12-16",
    source: { text_hash: textHash("x") },
  });
  const seen = codes(result);
  for (const code of ["party_missing", "amount_invalid", "due_days_out_of_range", "delivery_condition_missing"]) {
    assert.ok(seen.includes(code), `missing ${code} in ${seen.join(",")}`);
  }
});

test("the digest ignores key order", () => {
  const a = baseSheet();
  const b = {
    late_fee: a.late_fee,
    source: a.source,
    as_of_date: a.as_of_date,
    delivery: a.delivery,
    due: a.due,
    amount: a.amount,
    parties: a.parties,
    currency: a.currency,
    reference: a.reference,
    schema: a.schema,
  };
  assert.equal(sheetDigest(a), sheetDigest(b));
});

test("the digest changes when a term changes", () => {
  const a = baseSheet();
  const b = baseSheet({ amount: { cents: 1_250_001, rule: "exactly" } });
  assert.notEqual(sheetDigest(a), sheetDigest(b));
});

test("due dates follow the rule that was ratified", () => {
  assert.deepEqual(dueFor(baseSheet(), "2026-12-16"), {
    ok: true, due_date: "2027-01-15", terms_days: 30,
  });
  assert.deepEqual(dueFor(baseSheet({ due: { rule: "explicit_date", date: "2027-01-31" } }), "2026-12-16"), {
    ok: true, due_date: "2027-01-31", terms_days: 46,
  });
  assert.deepEqual(dueFor(baseSheet({ due: { rule: "explicit_date", date: "2026-12-01" } }), "2026-12-16"), {
    ok: false, reason: "invoice_after_due_date",
  });
  assert.deepEqual(dueFor(baseSheet(), "not-a-date"), { ok: false, reason: "invoice_date_invalid" });
});

test("calendar arithmetic rejects impossible dates instead of rolling them over", () => {
  assert.equal(isoDays("2026-02-31"), null);
  assert.equal(isoDays("2026-2-3"), null);
  // Cross-checked against Date.UTC rather than assumed: 2026-01-01 is 20454.
  assert.equal(isoDays("2026-01-01"), 20454);
  assert.equal(isoDays("2026-02-28"), 20512);
  assert.equal(addDays("2026-12-16", 30), "2027-01-15");
});

test("the plain-language sheet is deterministic and states the same terms", () => {
  const sheet = baseSheet();
  const text = renderSheet(sheet);
  assert.equal(text, renderSheet(baseSheet()));
  assert.match(text, /PO-4417/);
  assert.match(text, /Northwind Factors/);
  assert.match(text, /Exactly \$12,500\.00 USD/);
  assert.match(text, /Net 30 days from the invoice date\./);
  assert.match(text, /40 pallets/);
  assert.equal(describeAmount({ amount: { cents: 500_000, rule: "up_to" } }), "Up to $5,000.00");
  assert.equal(describeDue({ due: { rule: "explicit_date", date: "2027-01-31" } }), "Due on 2027-01-31.");
  assert.equal(
    describeDue({ due: { rule: "discount_window", days: 30, discount_pct: 2, discount_days: 10 } }),
    "Net 30 days, with 2% off if paid within 10 days.",
  );
});

test("the human-only clauses are stated explicitly", () => {
  const clauses = humanOnlyClauses();
  assert.equal(clauses.length, 3);
  assert.ok(clauses.some((c) => c.includes("demo keys")));
});
