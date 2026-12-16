const SAMPLE = {
  clause: `Section 4.2 Payment Terms

The Buyer shall pay the invoice in full within thirty (30) days of the invoice date.
Late payments accrue interest at 1.5% per month.`,
  invoice: `INVOICE INV-2041
Bill to: Northwind Studio
Issued: 2026-11-01
Amount due: USD 12,500.00
Payment: bank transfer

Design retainer for October 2026.`,
  question: "Is this invoice past the agreed payment term?",
};

const $ = (id) => document.getElementById(id);

const state = {
  session: null,
  polling: null,
  pollStarted: 0,
  tampered: false,
};

function setStatus(text, mode = "") {
  const line = $("status-line");
  line.textContent = text;
  line.className = `status-line ${mode}`.trim();
}

function show(id, visible = true) {
  $(id).classList.toggle("hidden", !visible);
}

function fillSample() {
  $("clause").value = SAMPLE.clause;
  $("invoice").value = SAMPLE.invoice;
  $("question").value = SAMPLE.question;
}

function resetCheck() {
  stopPolling();
  state.session = null;
  state.tampered = false;
  for (const id of ["answer-card", "receipt-card", "proof-card", "refusal", "checks"]) {
    $(id).classList.add("hidden");
  }
  $("checks").innerHTML = "";
  render();
}

async function api(path, options = {}) {
  const response = await fetch(path, {
    headers: { "content-type": "application/json" },
    ...options,
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(body.error ?? `request failed (${response.status})`);
    error.body = body;
    throw error;
  }
  return body;
}

function money(amount, currency) {
  if (amount === null || amount === undefined) return "—";
  const value = Number(amount);
  if (!Number.isFinite(value)) return `${currency ?? ""} ${amount}`;
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: currency ?? "USD" }).format(value);
  } catch {
    return `${currency ?? ""} ${value.toFixed(2)}`;
  }
}

function short(text, head = 10, tail = 8) {
  if (!text || text.length <= head + tail + 3) return text ?? "—";
  return `${text.slice(0, head)}…${text.slice(-tail)}`;
}

function renderSteps(session) {
  const status = session?.status ?? "new";
  const reached = {
    requested: Boolean(session),
    held: ["inflight", "working", "delivered", "settled"].includes(status) || session?.payment?.status === "Inflight",
    reading: ["working", "delivered", "settled"].includes(status),
    anchored: Boolean(session?.receipt),
    verified: Boolean(session?.verification?.ok),
    paid: Boolean(session?.settlement?.settled),
  };
  const active =
    status === "awaiting_payment" ? "held" :
    status === "inflight" ? "held" :
    status === "working" ? "reading" :
    status === "delivered" && !session?.verification?.ok ? "anchored" :
    status === "delivered" ? "verified" : null;

  document.querySelectorAll("#steps li").forEach((li) => {
    const step = li.dataset.step;
    li.classList.toggle("done", Boolean(reached[step]));
    li.classList.toggle("active", active === step && !reached[step]);
  });
}

function verdictLabel(verdict) {
  return {
    past_due: "past due",
    within_terms: "within terms",
    due_today: "due today",
    review_needed: "needs review",
    terms_found: "terms found",
  }[verdict] ?? String(verdict ?? "").replace(/_/g, " ");
}

function renderAnswer(session) {
  if (!session?.answer) return;
  show("answer-card", true);
  const answer = session.answer;
  const engine = answer.engine ?? {};
  const simulated = engine.simulated !== false;
  const readerBadge = $("reader-badge");
  readerBadge.textContent = simulated
    ? engine.fallback_from
      ? `Stub fallback · ${engine.fallback_from} unavailable`
      : "Stub reader · not a model"
    : `Model · ${engine.id}`;
  readerBadge.className = `pill ${simulated ? "pill-sim" : ""}`.trim();
  $("proof-reader-note").textContent = simulated
    ? "This is provider accountability, not trustless inference. The reading above comes from the deterministic stub."
    : `This is provider accountability, not trustless inference. The reading above came from ${engine.id}; the signature binds the provider to it, not the model to the truth.`;

  const badge = $("verdict-badge");
  badge.textContent = verdictLabel(answer.verdict);
  badge.className = `badge ${answer.verdict === "within_terms" ? "ok" : answer.verdict === "past_due" ? "bad" : ""}`;
  $("verdict-headline").textContent = answer.headline;
  $("fact-amount").textContent = money(answer.amount_due, answer.currency);
  $("fact-terms").textContent = answer.terms_days === null ? "not found" : answer.terms_days === 0 ? "on receipt" : `${answer.terms_days} days`;
  $("fact-invoice-date").textContent = answer.invoice_date ?? "not found";
  $("fact-due-date").textContent = answer.due_date ?? "not found";

  const list = $("findings");
  list.innerHTML = "";
  for (const finding of answer.findings ?? []) {
    const li = document.createElement("li");
    li.textContent = finding;
    list.appendChild(li);
  }

  const pct = Math.round((answer.confidence ?? 0) * 100);
  $("confidence-value").textContent = `${pct}%`;
  $("confidence-bar").style.width = `${pct}%`;
  $("confidence-bar").style.background = pct >= 75 ? "var(--ok)" : pct >= 50 ? "var(--warn)" : "var(--bad)";
}

function renderChecks(verification) {
  const box = $("checks");
  if (!verification) {
    box.classList.add("hidden");
    box.innerHTML = "";
    return;
  }
  box.classList.remove("hidden");
  box.innerHTML = "";
  const items = [
    ["Signature recovers to the provider identity", verification.ok || !verification.reasons.some((r) => /signature|recover|provider/i.test(r))],
    ["Payment hash in the receipt matches the held payment", !verification.reasons.some((r) => /payment/i.test(r))],
    ["Source document hash matches the signed commitment", !verification.reasons.some((r) => /source/i.test(r))],
    ["Answer hash matches the signed commitment", !verification.reasons.some((r) => /answer|output/i.test(r))],
    ["Due date equals invoice date plus terms", verification.claim ? verification.claim.arithmeticOk !== false : false],
    ["The verdict agrees with the dates it commits to", verification.claim ? verification.claim.verdictOk !== false : false],
    ["The record read from the network matches the signed bytes", verification.ok],
  ];
  for (const [text, pass] of items) {
    const row = document.createElement("div");
    row.className = `check ${pass ? "" : "fail"}`;
    row.innerHTML = `<span class="tick">${pass ? "✓" : "✕"}</span><span></span>`;
    row.lastElementChild.textContent = text;
    box.appendChild(row);
  }
  if (!verification.ok && verification.reasons.length) {
    const row = document.createElement("p");
    row.className = "fineprint";
    row.textContent = `Reasons: ${verification.reasons.join("; ")}`;
    box.appendChild(row);
  }
}

function renderReceipt(session) {
  if (!session?.receipt) return;
  show("receipt-card", true);
  show("proof-card", true);
  const receipt = session.receipt;
  $("receipt-state").textContent = session.settlement?.settled ? "paid" : "anchored";
  $("receipt-hash").textContent = receipt.capsuleHash;
  $("receipt-tx").textContent = receipt.txHash;
  $("receipt-line").textContent =
    `Anchored at block ${receipt.header.anchorBlock} · ${receipt.frameBytes} bytes · reader ${receipt.model.id} (${receipt.model.revision})`;

  $("tech-capsule").textContent = receipt.capsuleHash;
  $("tech-version").textContent = String(receipt.header.version);
  $("tech-payment").textContent = receipt.header.paymentHash;
  $("tech-source").textContent = receipt.header.sourceHash;
  $("tech-output").textContent = receipt.header.outputHash;
  $("tech-block").textContent = receipt.header.anchorBlock;
  $("tech-digest").textContent = receipt.digest ?? "—";
  $("tech-provider").textContent = receipt.providerArgs;
  $("tech-frame").textContent = `${receipt.frameBytes} bytes (${receipt.bodyBytes} body)`;
  $("tech-model").textContent = `${receipt.model.id} · revision ${receipt.model.revision}`;
}

function renderRefusal(tamper) {
  if (!tamper) {
    show("refusal", false);
    return;
  }
  show("refusal", true);
  const code = tamper.scriptCode;
  $("refusal-title").textContent = tamper.accepted
    ? "Accepted unexpectedly — this is a bug"
    : code !== null && code !== undefined
      ? `Altered copy refused — script error ${code}`
      : "Refused before anchoring";
  $("refusal-body").textContent = tamper.accepted
    ? "The deployed verifier accepted an altered receipt. Do not trust this deployment."
    : code !== null && code !== undefined
      ? "The deployed verifier rejected the altered receipt. The held payment was not released."
      : `The altered receipt could not be submitted: ${tamper.message ?? "unknown error"}. The held payment was not released.`;
  const list = $("refusal-reasons");
  list.innerHTML = "";
  for (const reason of tamper.localReasons ?? []) {
    const li = document.createElement("li");
    li.textContent = reason;
    list.appendChild(li);
  }
}

function renderPayment(session) {
  const status = session?.status ?? "new";
  const payButton = $("pay");
  const releaseButton = $("release");
  const requestAddress = $("request-address");

  if (!session) {
    payButton.disabled = true;
    releaseButton.classList.add("hidden");
    requestAddress.textContent = "Waiting for a question…";
    return;
  }

  $("price-ckb").textContent = `${session.price.ckb} CKB`;
  payButton.textContent = `Pay ${session.price.ckb} CKB on devnet`;
  requestAddress.textContent = session.payment.invoiceAddress ?? "—";

  payButton.disabled = status !== "awaiting_payment";
  payButton.classList.toggle("hidden", ["inflight", "working", "delivered", "settled"].includes(status));
  releaseButton.classList.toggle("hidden", !["delivered", "settled"].includes(status));
  const canRelease = status === "delivered" && session.verification?.ok && !state.tampered;
  releaseButton.disabled = !canRelease;
  releaseButton.textContent = session.settlement?.settled ? "Paid" : "Release payment";

  $("copy-request").disabled = !session.payment.invoiceAddress;
}

function renderStatus(session) {
  if (!session) {
    setStatus("Ready when you are.");
    return;
  }
  switch (session.status) {
    case "awaiting_payment":
      setStatus(`Payment request ready. ${session.price.ckb} CKB will be held until the receipt verifies.`, "busy");
      break;
    case "inflight":
      setStatus("Payment is held. The provider is reading the documents…", "busy");
      break;
    case "working":
      setStatus("The reader answered. Signing and anchoring the receipt…", "busy");
      break;
    case "delivered":
      if (session.settlement?.settled) setStatus("Receipt verified and payment released. Paid.", "ok");
      else if (state.tampered) setStatus("The altered receipt was refused. The payment stays held.", "bad");
      else if (session.verification?.ok) setStatus("Receipt read back from the network and verified. You can release the payment.", "ok");
      else setStatus("Receipt anchored. Verify it before releasing payment.", "busy");
      break;
    case "settled":
      setStatus("Paid. The receipt and the payment are both final.", "ok");
      break;
    case "failed":
      setStatus(`Stopped: ${session.error ?? "something went wrong"}`, "bad");
      break;
    default:
      setStatus("Working…", "busy");
  }
}

function render() {
  const session = state.session;
  renderSteps(session);
  renderPayment(session);
  renderStatus(session);
  renderAnswer(session);
  renderReceipt(session);
  // A refused copy is the state the visitor is looking at; do not show green
  // checks for the original next to a red refusal.
  renderChecks(state.tampered ? null : session?.verification);
  renderRefusal(session?.tamper);
  if (session?.tamper) state.tampered = true;
}

async function ask() {
  resetCheck();
  $("ask").disabled = true;
  $("ask-hint").textContent = "Opening a payment request…";
  try {
    const session = await api("/api/ask", {
      method: "POST",
      body: JSON.stringify({
        clause: $("clause").value,
        invoice: $("invoice").value,
        question: $("question").value,
      }),
    });
    state.session = session;
    $("ask-hint").textContent = "Payment request created.";
    render();
    $("payment-card").scrollIntoView({ behavior: "smooth", block: "nearest" });
  } catch (error) {
    setStatus(error.message, "bad");
    $("ask-hint").textContent = "Could not create the request.";
  } finally {
    $("ask").disabled = false;
  }
}

async function pay() {
  if (!state.session) return;
  $("pay").disabled = true;
  setStatus("Sending the payment and waiting for it to be held…", "busy");
  try {
    const session = await api(`/api/session/${state.session.id}/pay`, { method: "POST", body: "{}" });
    state.session = session;
    render();
    startPolling();
  } catch (error) {
    setStatus(error.message, "bad");
    $("pay").disabled = false;
  }
}

function startPolling() {
  stopPolling();
  state.pollStarted = Date.now();
  state.polling = setInterval(poll, 1200);
}

function stopPolling() {
  if (state.polling) clearInterval(state.polling);
  state.polling = null;
}

async function poll() {
  if (!state.session) return stopPolling();
  try {
    const session = await api(`/api/session/${state.session.id}`);
    state.session = session;
    render();
    if (["delivered", "settled", "failed"].includes(session.status)) stopPolling();
    if (Date.now() - state.pollStarted > 120_000) {
      stopPolling();
      setStatus("This is taking longer than expected. Check the devnet and Fiber nodes.", "bad");
    }
  } catch (error) {
    stopPolling();
    setStatus(`Lost contact with the backend: ${error.message}`, "bad");
  }
}

async function verify() {
  if (!state.session) return;
  $("verify").disabled = true;
  setStatus("Reading the receipt back from the network…", "busy");
  try {
    const result = await api(`/api/session/${state.session.id}/verify`, { method: "POST", body: "{}" });
    state.session = { ...state.session, verification: result };
    // A refusal stays on the record for this request: re-verifying the original
    // does not undo the fact that an altered copy was refused.
    state.tampered = Boolean(state.session.tamper);
    render();
    if (result.ok) setStatus("Every check passed against the record on the network.", "ok");
    else setStatus(`Verification failed: ${result.reasons.join("; ")}`, "bad");
  } catch (error) {
    setStatus(error.message, "bad");
  } finally {
    $("verify").disabled = false;
  }
}

async function tamper() {
  if (!state.session) return;
  $("tamper").disabled = true;
  setStatus("Altering one byte and asking the network to accept it…", "busy");
  try {
    const result = await api(`/api/session/${state.session.id}/tamper`, { method: "POST", body: "{}" });
    state.session = { ...state.session, tamper: result };
    state.tampered = true;
    render();
    const code = result.scriptCode;
    setStatus(
      code !== null && code !== undefined
        ? `Refused with script error ${code}. The payment stays held.`
        : "Refused. The payment stays held.",
      "bad",
    );
  } catch (error) {
    setStatus(error.message, "bad");
  } finally {
    $("tamper").disabled = false;
  }
}

async function release() {
  if (!state.session) return;
  $("release").disabled = true;
  setStatus("Releasing the held payment…", "busy");
  try {
    const settlement = await api(`/api/session/${state.session.id}/settle`, { method: "POST", body: "{}" });
    state.session = { ...state.session, settlement, status: "settled" };
    render();
    setStatus("Paid. The payment is released and the receipt is final.", "ok");
  } catch (error) {
    setStatus(error.message, "bad");
    $("release").disabled = false;
  }
}

function wireCopy() {
  document.querySelectorAll("[data-copy]").forEach((button) => {
    button.addEventListener("click", async () => {
      const text = $(button.dataset.copy)?.textContent ?? "";
      if (!text || text === "—") return;
      try {
        await navigator.clipboard.writeText(text);
        const previous = button.textContent;
        button.textContent = "Copied";
        setTimeout(() => { button.textContent = previous; }, 1200);
      } catch {
        button.textContent = "Select and copy";
      }
    });
  });
  $("copy-request").addEventListener("click", async () => {
    const address = state.session?.payment?.invoiceAddress;
    if (!address) return;
    try {
      await navigator.clipboard.writeText(address);
      $("copy-request").textContent = "Copied";
      setTimeout(() => { $("copy-request").textContent = "Copy request"; }, 1200);
    } catch {
      $("copy-request").textContent = "Select and copy";
    }
  });
}

async function loadHealth() {
  try {
    const health = await api("/api/health");
    const model = health.reader?.active === "model";
    const pill = $("reader-pill");
    pill.textContent = model ? "Model-backed reader" : "Reader: stub";
    pill.className = `pill ${model ? "" : "pill-sim"}`.trim();
    $("reader-dd").textContent = model
      ? `Model call: ${health.reader.model}; each answer is signed by the provider`
      : "Deterministic stub; no model call in this build";
    $("reader-fineprint").textContent = model
      ? `The receipt names the reader that produced the answer. This build calls ${health.reader.model} and records that in the capsule.`
      : "The receipt names the reader that produced the answer. This build runs a deterministic stub and says so in the capsule.";
  } catch {
    // Health is informational; the page still works without it.
  }
}

fillSample();
loadHealth();
wireCopy();
$("load-sample").addEventListener("click", () => {
  fillSample();
  setStatus("Sample documents restored.", "");
});
$("restart").addEventListener("click", () => {
  resetCheck();
  $("ask-hint").textContent = "One answer. One receipt. One payment.";
  window.scrollTo({ top: 0, behavior: "smooth" });
});
$("ask").addEventListener("click", ask);
$("pay").addEventListener("click", pay);
$("verify").addEventListener("click", verify);
$("tamper").addEventListener("click", tamper);
$("release").addEventListener("click", release);
render();
