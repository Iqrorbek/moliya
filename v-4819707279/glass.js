/** Suyuq shisha: ortidagi rang, kursor ostidagi yorug'lik va orqaga/oldinga tugmasining linzasi. Ko'rinishi glass.css da. */
const aura = document.createElement("div");
aura.className = "aura";
aura.setAttribute("aria-hidden", "true");
document.body.prepend(aura);
const calm = matchMedia("(prefers-reduced-motion: reduce)");
// Fon sahifadan sekinroq suriladi: panellar uning ustida turgandek ko'rinadi.
addEventListener("scroll", () => { if (!calm.matches) aura.style.transform = `translateY(${-Math.min(innerHeight * 0.28, scrollY * 0.1)}px)`; }, { passive: true });

/* ---------- kursor ostidagi yorug'lik ---------- */
const LIT = ".kpi, .hello, .rep-card, .stu-head, .chess-pod, #login-form";
let lit = null, x = 0, y = 0, asked = false;
const off = () => { lit?.style.removeProperty("--mx"); lit?.style.removeProperty("--my"); lit = null; };
if (matchMedia("(hover: hover)").matches) document.addEventListener("pointermove", (e) => {
  const el = e.target.closest?.(LIT);
  if (el !== lit) { off(); lit = el; }
  if (!lit) return;
  x = e.clientX; y = e.clientY;
  if (asked) return;
  asked = true;
  requestAnimationFrame(() => {
    asked = false;
    if (!lit) return;
    const box = lit.getBoundingClientRect();
    lit.style.setProperty("--mx", `${Math.round(x - box.left)}px`);
    lit.style.setProperty("--my", `${Math.round(y - box.top)}px`);
  });
}, { passive: true });

/* ---------- linza: chetiga yaqin joyda ortidagi narsa egilib ko'rinadi ---------- */
const NS = "http://www.w3.org/2000/svg";
function lens(w, h) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const g = c.getContext("2d"), img = g.createImageData(w, h), r = h / 2, rim = r * 0.75;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    // Kapsula o'qidan yo'nalish va chetigacha masofa.
    const px = i + 0.5, py = j + 0.5, dx = px - Math.min(w - r, Math.max(r, px)), dy = py - r, far = Math.hypot(dx, dy) || 1;
    const bend = Math.max(0, 1 - Math.max(0, r - far) / rim) ** 2, at = (j * w + i) * 4;
    img.data[at] = 128 - (dx / far) * bend * 127;
    img.data[at + 1] = 128 - (dy / far) * bend * 127;
    img.data[at + 2] = 128;
    img.data[at + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const make = (name, attrs, into) => { const el = document.createElementNS(NS, name); for (const k in attrs) el.setAttribute(k, attrs[k]); into?.append(el); return el; };
  const svg = make("svg", { width: 0, height: 0, "aria-hidden": "true", class: "lens-map" });
  const f = make("filter", { id: "lens", x: 0, y: 0, width: w, height: h, filterUnits: "userSpaceOnUse", primitiveUnits: "userSpaceOnUse", "color-interpolation-filters": "sRGB" }, svg);
  make("feImage", { href: c.toDataURL(), x: 0, y: 0, width: w, height: h, result: "map", preserveAspectRatio: "none" }, f);
  make("feDisplacementMap", { in: "SourceGraphic", in2: "map", scale: 34, xChannelSelector: "R", yChannelSelector: "G" }, f);
  return svg;
}
/** Linzani hozircha faqat Chromium (Chrome, Edge) chiza oladi; boshqalarda oddiy xira shisha qoladi. */
const nav = document.querySelector(".hist-nav");
if (navigator.userAgentData?.brands?.some((b) => b.brand === "Chromium")) new ResizeObserver((_, me) => {
  const { offsetWidth: w, offsetHeight: h } = nav;
  if (!w || !h) return; // hali kirilmagan
  me.disconnect();
  try { document.body.append(lens(w, h)); document.documentElement.classList.add("lens"); }
  catch (e) { console.error("Linza chizilmadi:", e); }
}).observe(nav);
