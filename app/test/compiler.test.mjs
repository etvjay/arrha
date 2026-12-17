import test from "node:test";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { compileTerms, describeCompiler, compilerConfig } from "../lib/compiler.mjs";
import { sheetDigest, validateTerms } from "../lib/terms.mjs";

const HINTS = {
  buyer: "Northwind Factors",
  supplier: "Harbour Logistics",
  reference: "PO-4417",
  asOf: "2026-12-16",
};

const stub = { config: { ...compilerConfig({}), mode: "stub", apiKey: "" } };

test("a truncated model reply is retried with a wider budget", async () => {
  const seen = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const body = JSON.parse(init.body);
    seen.push(body.max_tokens);
    const truncated = seen.length === 1;
    return {
      ok: true,
      json: async () => ({
        choices: [{
          finish_reason: truncated ? "length" : "stop",
          message: {
            content: truncated ? "" : JSON.stringify({
              status: "compiled",
              terms: {
                reference: "PO-4417",
                currency: "USD",
                parties: { buyer: { name: "Northwind Factors" }, supplier: { name: "Harbour Logistics" } },
                amount: { cents: 1_250_000, rule: "exactly" },
                due: { rule: "net_days", days: 30 },
                delivery: { condition: "40 pallets delivered to the depot" },
              },
            }),
          },
        }],
      }),
    };
  };
  try {
    const result = await compileTerms({
      ...HINTS,
      negotiation: "We agree to settle PO-4417 at USD 12,500. Payment net 30. Delivery: 40 pallets delivered to the depot.",
    }, { config: { ...compilerConfig({}), mode: "openai", apiKey: "k" } });
    assert.equal(result.status, "compiled");
    assert.equal(result.engine.simulated, false);
    assert.deepEqual(seen, [8192, 16384]);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("the retention fixture: the model reads the balance, the rules refuse to guess", async () => {
  const negotiation = readFileSync(new URL("../cli/fixtures/retention/negotiation.txt", import.meta.url), "utf8");
  const hints = {
    negotiation,
    buyer: "Calder Ridge Construction",
    supplier: "Vasquez Electric Inc.",
    reference: "CR-1187-RET",
    asOf: "2026-12-16",
  };

  // The text names the subcontract price and the balance, so the deterministic
  // reader refuses to pick one. That refusal is the intended fallback behaviour:
  // two amounts is a question, not a choice.
  const fallback = await compileTerms(hints, stub);
  assert.equal(fallback.status, "refused");
  assert.deepEqual(fallback.reasons.map((r) => r.code), ["amount_conflict"]);

  // The model sees which amount is the balance, and the rules then validate it.
  const model = await compileTerms(hints, {
    config: { ...compilerConfig({}), mode: "openai", apiKey: "k" },
    callModel: async () => ({
      status: "compiled",
      terms: {
        currency: "USD",
        amount: { cents: 1_480_000, rule: "exactly" },
        due: { rule: "net_days", days: 10 },
        delivery: { condition: "release conditional on the subcontract ledger balance and no open good faith dispute" },
      },
    }),
  });
  assert.equal(model.status, "compiled");
  assert.deepEqual(model.terms.amount, { cents: 1_480_000, rule: "exactly" });
  assert.deepEqual(model.terms.due, { rule: "net_days", days: 10 });
  assert.match(model.terms.delivery.condition, /good faith dispute/);
  assert.equal(model.due_for_today.due_date, "2026-12-26");
});

test("fixture 1: a clean net-30 negotiation compiles", async () => {
  const result = await compileTerms({
    ...HINTS,
    negotiation: "We agree to settle PO-4417 at USD 12,500. Payment net 30 from the invoice date. "
      + "Delivery: 40 pallets delivered to the buyer's depot and signed for on arrival.",
  }, stub);

  assert.equal(result.status, "compiled");
  assert.deepEqual(result.terms.due, { rule: "net_days", days: 30 });
  assert.deepEqual(result.terms.amount, { cents: 1_250_000, rule: "exactly" });
  assert.match(result.terms.delivery.condition, /40 pallets/);
  assert.equal(result.terms.as_of_date, "2026-12-16");
  assert.equal(result.engine.simulated, true);
  assert.equal(result.terms.source.compiler, "deterministic");
  assert.equal(result.digest, sheetDigest(result.terms));
  assert.deepEqual(result.due_for_today, { ok: true, due_date: "2027-01-15", terms_days: 30 });
  assert.equal(validateTerms(result.terms).ok, true);
  assert.match(result.render, /Net 30 days/);
});

test("fixture 2: a discount window compiles with both numbers kept", async () => {
  const result = await compileTerms({
    ...HINTS,
    negotiation: "Invoice of $8,400 with 2% discount if paid within 10 days, otherwise net 45. "
      + "Delivery: the migration runbook and two handover calls.",
  }, stub);
  assert.equal(result.status, "compiled");
  assert.deepEqual(result.terms.due, { rule: "discount_window", days: 45, discount_pct: 2, discount_days: 10 });
  assert.equal(result.terms.amount.cents, 840_000);
});

test("fixture 3: an explicit due date compiles as a date, not a day count", async () => {
  const result = await compileTerms({
    ...HINTS,
    negotiation: "Amount USD 3,750, due on 31 January 2027. "
      + "Delivery: the signed acceptance certificate from the buyer's site engineer.",
  }, stub);
  assert.equal(result.status, "compiled");
  assert.deepEqual(result.terms.due, { rule: "explicit_date", date: "2027-01-31" });
  assert.equal(result.terms.amount.cents, 375_000);
});

test("fixture 4: ambiguity asks instead of inventing", async () => {
  const result = await compileTerms({
    ...HINTS,
    negotiation: "Same arrangement as last quarter, payment as usual.",
  }, stub);
  assert.equal(result.status, "needs_clarification");
  assert.ok(result.questions.length >= 2, result.questions.join("; "));
  const joined = result.questions.join(" ");
  assert.match(joined, /amount/i);
  assert.match(joined, /due/i);
  assert.equal(result.terms, undefined);
});

test("fixture 5: two different amounts is a refusal, not a pick", async () => {
  const result = await compileTerms({
    ...HINTS,
    negotiation: "We said USD 12,500 earlier but the invoice will be USD 13,400. Net 30. "
      + "Delivery: pallets to the depot.",
  }, stub);
  assert.equal(result.status, "refused");
  assert.equal(result.reasons[0].code, "amount_conflict");
  assert.match(result.reasons[0].message, /1250000, 1340000/);
});

test("a missing party or reference becomes a question, not a blank field", async () => {
  const result = await compileTerms({
    negotiation: "Settle USD 900 net 14. Delivery: one signed delivery note.",
  }, stub);
  assert.equal(result.status, "needs_clarification");
  assert.match(result.questions.join(" "), /buyer and who is the supplier/);
  assert.match(result.questions.join(" "), /reference/i);
});

test("a model read is used when a model answers", async () => {
  const result = await compileTerms({
    ...HINTS,
    negotiation: "net 30, twelve thousand five hundred dollars, delivery to the depot",
  }, {
    config: { ...compilerConfig({ MODEL_ID: "test-model" }), mode: "openai", apiKey: "k" },
    callModel: async ({ system, user }) => {
      assert.match(system, /Never invent/);
      assert.match(user, /Northwind Factors/);
      return {
        status: "compiled",
        terms: {
          reference: "PO-4417",
          currency: "USD",
          parties: { buyer: { name: "Northwind Factors" }, supplier: { name: "Harbour Logistics" } },
          amount: { cents: 1_250_000, rule: "up_to" },
          due: { rule: "net_days", days: 30 },
          delivery: { condition: "Delivery to the depot, signed for." },
          late_fee: { rule: "none" },
        },
      };
    },
  });
  assert.equal(result.status, "compiled");
  assert.equal(result.engine.id, "test-model");
  assert.equal(result.engine.simulated, false);
  assert.equal(result.terms.source.compiler, "model:test-model");
  assert.equal(result.terms.amount.rule, "up_to");
  assert.equal(describeCompiler(result.engine), "model test-model (test-model)");
});

test("a model that reports it cannot read is believed", async () => {
  const result = await compileTerms({ ...HINTS, negotiation: "we'll sort it out as before" }, {
    config: { ...compilerConfig({}), mode: "openai", apiKey: "k" },
    callModel: async () => ({ status: "needs_clarification", questions: ["Which quarter's arrangement?"] }),
  });
  assert.equal(result.status, "needs_clarification");
  assert.deepEqual(result.questions, ["Which quarter's arrangement?"]);
  assert.equal(result.engine.simulated, false);
});

test("a model output the validator rejects is sent back as a question", async () => {
  const result = await compileTerms({ ...HINTS, negotiation: "net 30, delivery to depot" }, {
    config: { ...compilerConfig({}), mode: "openai", apiKey: "k" },
    callModel: async () => ({
      status: "compiled",
      terms: {
        reference: "PO-4417",
        currency: "USD",
        parties: { buyer: { name: "A" }, supplier: { name: "B" } },
        amount: { cents: 0, rule: "exactly" },
        due: { rule: "net_days", days: 30 },
        delivery: { condition: "delivery to depot" },
      },
    }),
  });
  assert.equal(result.status, "needs_clarification");
  assert.ok(result.errors.some((e) => e.code === "amount_invalid"));
});

test("a delivery condition that wraps across lines is still one condition", async () => {
  const result = await compileTerms({
    ...HINTS,
    negotiation: "Fixed fee USD 2,250 for the final cut. Payment net 14 from the invoice date.\n"
      + "Delivery: the final cut delivered with both revision rounds included and the\n"
      + "music licence cleared for web and paid social.",
  }, stub);
  assert.equal(result.status, "compiled");
  assert.equal(
    result.terms.delivery.condition,
    "the final cut delivered with both revision rounds included and the music licence cleared for web and paid social",
  );
});

test("the caller's reference and parties outrank the model's reading", async () => {
  const result = await compileTerms({
    ...HINTS,
    negotiation: "Subject: Kestrel Foods customer story - final cut confirmed. Fixed fee USD 2,250, net 14.",
  }, {
    config: { ...compilerConfig({}), mode: "openai", apiKey: "k" },
    callModel: async () => ({
      status: "compiled",
      terms: {
        reference: "Kestrel Foods customer story - final cut confirmed",
        currency: "USD",
        parties: { buyer: { name: "Northlight" }, supplier: { name: "Ferraro Films" } },
        amount: { cents: 225_000, rule: "exactly" },
        due: { rule: "net_days", days: 14 },
        delivery: { condition: "the final cut" },
      },
    }),
  });
  assert.equal(result.status, "compiled");
  assert.equal(result.terms.reference, "PO-4417");
  assert.equal(result.terms.parties.supplier.name, "Harbour Logistics");
});

test("a model failure falls back to the deterministic read and says so", async () => {
  const result = await compileTerms({
    ...HINTS,
    negotiation: "USD 4,000 net 30. Delivery: the signed delivery note.",
  }, {
    config: { ...compilerConfig({ MODEL_ID: "broken-model" }), mode: "openai", apiKey: "k" },
    callModel: async () => { throw new Error("endpoint returned 503"); },
  });
  assert.equal(result.status, "compiled");
  assert.equal(result.engine.simulated, true);
  assert.equal(result.engine.fallback_from, "broken-model");
  assert.match(result.engine.fallback_reason, /503/);
  assert.match(describeCompiler(result.engine), /failed/);
});
