const status = document.querySelector("#invoice-status");

for (const choice of status ? document.querySelectorAll('input[name="invoice"]') : []) {
  choice.addEventListener("change", () => {
    status.textContent = choice.closest(".comparison")
      .querySelector(choice.value === "match" ? ".verdict .match" : ".verdict .mismatch")
      .textContent.trim();
  });
}

const productNav = document.querySelector(".product-nav");
const productTrigger = productNav.querySelector("summary");
const desktopNav = document.querySelector(".desktop-nav");
const mobileNav = document.querySelector("#mobile-nav");
const mobileToggle = document.querySelector(".mobile-nav-toggle");
const narrow = matchMedia("(width < 48rem)");
const productPanel = productNav.querySelector(".product-panel");
let openedByHover = false;

function closeProduct() {
  productNav.open = false;
  openedByHover = false;
}

productNav.addEventListener("pointerenter", (event) => {
  if (event.pointerType !== "mouse" || productNav.open) return;
  openedByHover = true;
  productNav.open = true;
});
productNav.addEventListener("pointerleave", () => {
  if (openedByHover && !productPanel.contains(document.activeElement)) closeProduct();
});
productTrigger.addEventListener("click", (event) => {
  if (openedByHover && event.detail > 0) event.preventDefault();
  openedByHover = false;
});
desktopNav.addEventListener("focusout", (event) => {
  if (!productNav.contains(event.relatedTarget) && productNav.contains(event.target)) closeProduct();
});
document.addEventListener("pointerdown", (event) => {
  if (!productNav.contains(event.target)) closeProduct();
});
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || !productNav.open) return;
  if (productNav.contains(document.activeElement)) productTrigger.focus();
  closeProduct();
});

if (typeof mobileNav.showModal === "function") {
  document.querySelector(".mobile-nav-fallback").hidden = true;
  mobileToggle.hidden = false;
  mobileToggle.addEventListener("click", () => mobileNav.showModal());
}
narrow.addEventListener("change", () => {
  const active = document.activeElement;
  if (!narrow.matches && mobileNav.open) {
    mobileNav.close();
    productTrigger.focus();
  } else if (narrow.matches && desktopNav.contains(active)) {
    mobileToggle.focus();
  }
  closeProduct();
});

for (const nav of [desktopNav, mobileNav]) {
  nav.addEventListener("click", (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const target = document.getElementById(link.hash.slice(1));
    if (!target) return;
    closeProduct();
    if (mobileNav.open) mobileNav.close();
    target.setAttribute("tabindex", "-1");
    target.focus({ preventScroll: true });
  });
}

const motion = matchMedia("(prefers-reduced-motion: no-preference)");

function reveal(heading, lines, stagger) {
  if (!motion.matches) return;
  heading.setAttribute("aria-label", heading.textContent.trim().replace(/\s+/g, " "));
  let order = 0;
  for (const line of lines) {
    const characters = Array.from(line.textContent, (character) => {
      if (/\s/.test(character)) return character;
      const span = document.createElement("span");
      span.className = "reveal-char";
      span.setAttribute("aria-hidden", "true");
      span.style.setProperty("--reveal-delay", `${order++ * stagger}ms`);
      span.textContent = character;
      return span;
    });
    line.replaceChildren(...characters);
  }
}

const headline = document.querySelector("#headline");
if (headline) reveal(headline, headline.querySelectorAll(".headline-line"), 16);

const intro = document.querySelector("#why-ai");
if (intro && motion.matches && "IntersectionObserver" in window) {
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    reveal(intro, [intro], 13);
  }, { rootMargin: "-60px 0px -12% 0px" });
  observer.observe(intro);
}
