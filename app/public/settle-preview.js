const id = name => document.getElementById(name);
const panels = [...document.querySelectorAll(".work-step")];
const runLinks = [...document.querySelectorAll("[data-run-link]")];
const stepLinks = [...document.querySelectorAll("[data-step-link]")];
const stages = [...document.querySelectorAll(".workspace-stages a")];
const runHeader = document.querySelector(".run-header");
const picker = document.querySelector(".run-picker");
const menu = id("mobile-nav");
const menuToggle = document.querySelector(".mobile-nav-toggle");
const narrow = matchMedia("(width < 48rem)");

const invoices = {
  match: { amount: "$14,800.00", term: "Net 10", date: "Dec 15, 2026", explanation: "The amount and payment term match. No payment is made in this sample." },
  terms: { amount: "$14,800.00", term: "Net 30", date: "Jan 4, 2027", mismatch: "term", explanation: "The invoice asks for 30 days. The signed rule requires 10 days." },
  amount: { amount: "$17,200.00", term: "Net 10", date: "Dec 15, 2026", mismatch: "amount", explanation: "The invoice adds $2,400. The signed rule allows exactly $14,800." },
};

function stepHash(step, run) {
  return `#${step}${run === "match" ? "" : `/${run}`}`;
}

function compare({ amount, term, date, mismatch, explanation }) {
  const blocked = Boolean(mismatch);
  id("sample-amount").textContent = amount;
  id("sample-term").textContent = term;
  id("sample-date").textContent = date;
  for (const row of document.querySelectorAll("[data-rule]")) {
    row.classList.toggle("different", row.dataset.rule === mismatch);
  }
  id("sample-verdict").toggleAttribute("data-blocked", blocked);
  id("verdict-title").textContent = blocked ? "Release blocked" : "Matches signed terms";
  id("verdict-explanation").textContent = explanation;
  id("outcome-title").textContent = blocked ? "The invoice needs correction." : "The invoice passes the check.";
  id("outcome-explanation").textContent = explanation;
  id("outcome-fiber").textContent = blocked ? "Hold not released" : "Eligible for release";
  id("outcome-fiber-note").textContent = blocked
    ? "Without a matching check, Arrha cannot release the hold to the supplier."
    : "In a live run, the hold can be released to the supplier only after the matching check is anchored and verified.";
  id("outcome-ledger").textContent = blocked ? "No release recorded" : "Recorded separately";
  id("outcome-ledger-note").textContent = blocked
    ? "The mismatch does not reduce the retained balance. Both parties would need a corrected invoice or new signed terms."
    : "After payment, a separate transaction records the release and the remaining balance. A paid hold is not proof that the ledger committed.";
}

function showStep(focus = false) {
  const [step, variant] = location.hash.slice(1).split("/");
  const panel = panels.find(candidate => candidate.id === step) ?? panels[0];
  const recorded = panel.id === "receipt";
  const run = Object.hasOwn(invoices, variant) ? variant : "match";
  const active = recorded ? "receipt" : run;
  const index = Object.keys(invoices).indexOf(run) + 1;
  const name = document.querySelector(`.run-list [data-run-link="${active}"] strong`).textContent;
  id("mobile-run-name").textContent = name;
  id("run-name").textContent = name;
  id("run-label").textContent = `Sample 0${index} / 03`;
  runHeader.hidden = recorded;
  for (const link of runLinks.filter(link => link.closest(".run-list"))) {
    if (link.dataset.runLink === active) link.setAttribute("aria-current", "true");
    else link.removeAttribute("aria-current");
  }
  for (const link of stepLinks) link.hash = stepHash(link.dataset.stepLink, run);
  for (const link of stages) {
    if (link.dataset.stepLink === panel.id) link.setAttribute("aria-current", "step");
    else link.removeAttribute("aria-current");
  }
  if (!recorded) compare(invoices[run]);
  for (const candidate of panels) candidate.hidden = candidate !== panel;
  if (focus) {
    const heading = panel.querySelector("h2");
    heading.focus({ preventScroll: true });
    const { top, bottom } = heading.getBoundingClientRect();
    if (top < document.querySelector(".masthead").offsetHeight || bottom > innerHeight) {
      document.querySelector(".workspace-layout").scrollIntoView({ block: "start" });
    }
  }
}

for (const link of [...stepLinks, ...runLinks]) {
  link.addEventListener("click", event => {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (link.dataset.runLink && narrow.matches) picker.open = false;
    if (location.hash !== link.hash) history.pushState(null, "", link.hash);
    showStep(true);
  });
}

function adaptNavigation() {
  if (!narrow.matches && menu.open) {
    menu.close();
    document.querySelector(".desktop-nav a").focus();
  }
  const focusedInPicker = picker.querySelector(".run-list").contains(document.activeElement);
  picker.open = !narrow.matches || focusedInPicker;
}

if (typeof menu.showModal === "function") {
  document.querySelector(".mobile-nav-fallback").hidden = true;
  menuToggle.hidden = false;
  menuToggle.addEventListener("click", () => menu.showModal());
  id("close-menu").addEventListener("click", () => menu.close());
}
document.documentElement.classList.add("workspace-enhanced");
narrow.addEventListener("change", adaptNavigation);
window.addEventListener("popstate", () => {
  if (location.hash !== "#workspace-main") showStep(true);
});
adaptNavigation();
showStep();
