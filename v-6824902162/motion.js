/** Lenis uslubidagi harakat: mayin aylantirish, bloklarning suzib chiqishi, ustunlarning o'sishi, tepaga qaytish halqasi.
 *  Bloklar CSS bilan yashirilmaydi (faqat el.animate), shuning uchun ma'lumot hech qachon ko'rinmay qolmaydi. */
import { num } from "./format.js";
import Lenis from "./lenis.js";

const calm = matchMedia("(prefers-reduced-motion: reduce)");
const EXPO = "cubic-bezier(.16, 1, .3, 1)";
const view = document.getElementById("view"), histNav = document.querySelector(".hist-nav");

/* ---------- mayin aylantirish ---------- */
// Ichida o'zi aylanadigan oynalar odatdagidek ishlaydi, orqadagi sahifa qimirlamaydi.
const OWN = ".chat, .ask-bg, .wel, .cscroll, .drawer, .fs-panel, .ssel-list, .bp-books, .side, textarea, select";
let lenis = null;
function smooth() {
  if (calm.matches) { lenis?.destroy(); lenis = null; return; }
  try { lenis ??= new Lenis({ autoRaf: true, lerp: 0.09, wheelMultiplier: 1.05, allowNestedScroll: true, stopInertiaOnNavigate: true, prevent: (el) => !!el.matches?.(OWN) }); }
  catch (e) { console.error("Lenis ishga tushmadi:", e); } // oddiy aylantirish qoladi
}
smooth();
calm.addEventListener("change", smooth);

/** Sahifani darrov shu joyga qo'yadi: qayta chizilganda yoki boshqa sahifaga o'tilganda. */
export function jump(y) {
  if (!lenis) return scrollTo(0, y);
  lenis.resize(); // sahifa balandligi hozirgina o'zgargan
  lenis.scrollTo(y, { immediate: true, force: true });
}
/** Elementgacha suzib boradi. `nearest`: ko'rinib turgan bo'lsa, qimirlamaydi. */
export function glide(el, nearest = false) {
  const box = el.getBoundingClientRect(), bar = document.querySelector(".topbar")?.offsetHeight || histNav.offsetHeight + 14; // tepada suzib turgan chiziq
  if (nearest && box.top >= bar && box.bottom <= innerHeight) return;
  if (!lenis || calm.matches) return scrollBy(0, box.top - bar - 12);
  lenis.resize();
  const down = nearest && box.top >= bar && box.height < innerHeight - bar;
  lenis.scrollTo(down ? scrollY + box.bottom - innerHeight + 16 : scrollY + box.top - bar - 12, { duration: 0.9 });
}

/* ---------- bloklar pastdan suzib chiqadi, sarlavha parda ortidan ko'tariladi ---------- */
const BLOCKS = ".card, .tbl-wrap, .toolbar, .sub-tabs";
const TITLES = ".head h1, .hello h1, .stu-id h1";
const BARS = ".hb-fill, .exp-bar > div, .chart .bar .col, .cp-bar";
let entering = false, since = 0, end, queue = 0, resetAt = 0, titled = false;
// Brauzer kadr chizmay qo'ysa ham harakat boshida qotib qolmasin: vaqti o'tgach blok baribir ko'rinadi.
const play = (el, frames, opt) => { const a = el.animate(frames, { easing: EXPO, fill: "backwards", ...opt }); setTimeout(() => a.finish(), opt.delay + opt.duration + 150); };
function grow(el, delay) {
  let i = 0;
  for (const b of el.querySelectorAll(BARS)) {
    const up = b.matches(".chart .bar .col, .cp-bar");
    b.style.transformOrigin = up ? "bottom" : "left";
    play(b, [{ transform: up ? "scaleY(0)" : "scaleX(0)" }, { transform: "none" }], { duration: 1100, delay: delay + 150 + Math.min(i++, 14) * 45 });
  }
}
// Jadval qatorlari chapdan sirg'alib, birin-ketin chiqadi. Har jadval faqat bir marta.
const lined = new WeakSet();
function rows(el, delay) {
  for (const body of el.querySelectorAll("tbody")) {
    if (lined.has(body) || body.rows.length < 2) continue;
    lined.add(body);
    [...body.rows].slice(0, 14).forEach((tr, i) => play(tr, [{ opacity: 0, transform: "translateX(-26px)" }, { opacity: 1, transform: "none" }], { duration: 700, delay: delay + i * 65 }));
  }
}
// Katta raqamlar noldan sanalib chiqadi. Oxirida har doim asl yozuv turadi; yozuv shu payt yangilansa, sanash darrov to'xtaydi.
const NUMS = ".vl, .pur-stats b, .ach-box b, #hm-books", COUNT = 1300;
function count(box, delay) {
  for (const node of box.childNodes) {
    const m = node.nodeType === 3 && /^(\s*)(\d{1,3}(?:\u00a0\d{3})*)(\s.*)?$/s.exec(node.data);
    if (!m) continue;
    const full = node.data, goal = Number(m[2].replace(/\D/g, "")), t0 = performance.now() + delay;
    if (goal < 2) continue;
    let mine = full;
    const put = (t) => node.data === mine && ((node.data = mine = t), true);
    const step = (now) => {
      const k = Math.min(Math.max((now - t0) / COUNT, 0), 1);
      if (k === 1) return void put(full);
      if (put(m[1] + num(goal * (1 - (1 - k) ** 3)) + (m[3] ?? ""))) requestAnimationFrame(step);
    };
    step(performance.now());
    setTimeout(() => put(full), delay + COUNT + 150);
  }
}
const told = new Set(), shown = new WeakSet();
function counts(root, delay) {
  const all = [...root.querySelectorAll(NUMS)];
  if (root.matches(NUMS)) all.push(root);
  if (all.length) for (const e of [root, ...all]) if (e.id && /\d/.test(e.textContent)) told.add(e.id); // "…" hali raqam emas
  for (const b of all) count(b, delay);
}
/** Serverdan keyin kelgan raqamlar uchun: sahifaga har kirilganda bir marta sanaladi, saqlagandan keyin qayta sanalmaydi. */
export function arrived(root) {
  let block = root;
  while (block && !shown.has(block)) block = block.parentElement;
  if (block && entering && !document.hidden && !told.has(root.id)) counts(root, 0); // ko'rinmagan blok o'zi chiqqanda sanaladi
}
function show(el) {
  seen.unobserve(el);
  shown.add(el);
  if (calm.matches || document.hidden) return;
  const now = performance.now();
  if (now > resetAt) queue = 0;
  resetAt = now + 120;
  const delay = Math.min(queue++, 6) * 75; // birga chiqqan bloklar ketma-ket
  if (el.matches(TITLES)) return play(el, [{ clipPath: "inset(0 0 100% 0)", transform: "translateY(60%)" }, { clipPath: "inset(-20% -5% -20% -5%)", transform: "none" }], { duration: 950, delay });
  play(el, [{ opacity: 0, transform: "translateY(56px) scale(.975)" }, { opacity: 1, transform: "none" }], { duration: 950, delay });
  grow(el, delay);
  counts(el, delay + 100);
  rows(el, delay + 320); // avval jadvalning o'zi joyiga keladi
}
const seen = new IntersectionObserver((items) => { for (const x of items) if (x.isIntersecting) show(x.target); }, { rootMargin: "0px 0px -6% 0px" });
function scan(root) {
  const all = [...root.querySelectorAll(`${BLOCKS}, ${TITLES}`)];
  if (root.matches(`${BLOCKS}, ${TITLES}`)) all.unshift(root);
  for (const el of all) {
    if (el.matches(TITLES)) { if (titled) continue; titled = true; }
    else if (el.parentElement.closest(BLOCKS)) continue; // blok ichidagi blok alohida qimirlamaydi
    const box = el.getBoundingClientRect();
    if (box.top < innerHeight * 0.94 && box.bottom > 0) show(el); else seen.observe(el);
  }
}
/** Boshqa sahifaga o'tilganda chaqiriladi. Fonda yangilanish va qidiruvda chaqirilmaydi: ish paytida hech narsa miltillamaydi. */
export function enter() {
  clearTimeout(end);
  seen.disconnect();
  titled = false;
  told.clear();
  queue = 0;
  entering = !calm.matches;
  since = performance.now();
  if (!entering) return;
  scan(view);
  end = setTimeout(() => { entering = false; }, 9000); // edu sekin javob bersa ham cheksiz kutmaydi
}
// "Yuklanmoqda" yozuvi o'rniga kelgan ma'lumot ham shu harakat bilan chiqadi.
const WAITING = '.empty[role="status"], [aria-busy="true"]';
const waited = (n) => n.nodeType === 1 && (n.matches(WAITING) || n.querySelector(WAITING));
new MutationObserver((records) => {
  if (!entering) return;
  for (const r of records) {
    if (![...r.removedNodes].some(waited)) continue;
    // Bo'sh jadval allaqachon ko'rinib turgan bo'lsa, u qimirlamaydi: faqat qatorlar keladi.
    const still = performance.now() - since > 350 && !document.hidden && [...r.removedNodes].some((n) => n.nodeType === 1 && (n.matches(".tbl-wrap") || n.querySelector(".tbl-wrap")));
    for (const n of r.addedNodes) if (n.nodeType === 1 && n.isConnected && !waited(n)) {
      if (still && n.matches(".tbl-wrap") && n.getBoundingClientRect().top < innerHeight * 0.94) { rows(n.parentElement, 0); continue; }
      scan(n);
      if (n.parentElement.closest(BLOCKS) && !document.hidden) { grow(n, 0); counts(n, 0); rows(n, 0); }
    }
  }
}).observe(view, { childList: true, subtree: true });

/* ---------- orqaga bosilganda ro'yxat qoldirilgan joyiga qaytadi ---------- */
const path = () => location.hash.split("?")[0], places = new Map();
const stamp = () => history.replaceState({ ...(history.state ?? {}), rf: 1 }, "");
let last = path(), trip = 0;
stamp();
/** Yangi sahifa chizilgandan keyin chaqiriladi: yangi bo'lim tepadan ochiladi. */
export function arrive() {
  const back = history.state?.rf;
  if (!back) stamp();
  last = path();
  const mine = ++trip, y = back ? places.get(last) ?? 0 : 0, until = performance.now() + 4000;
  jump(0);
  const go = () => {
    if (mine !== trip || performance.now() > until) return; // odam o'zi aylantirsa, xalaqit bermaymiz
    if (document.documentElement.scrollHeight - innerHeight >= y) jump(y); else setTimeout(go, 60);
  };
  if (y) go();
}
for (const ev of ["wheel", "touchstart", "keydown", "mousedown"]) addEventListener(ev, () => { trip++; }, { passive: true });

/* ---------- tepaga qaytish: atrofidagi halqa sahifaning qayerida ekanini ko'rsatadi ---------- */
const up = document.createElement("button");
up.type = "button";
up.className = "to-top";
up.title = "Tepaga";
up.setAttribute("aria-label", "Tepaga qaytish");
up.innerHTML = '<svg viewBox="0 0 48 48" fill="none" stroke-linecap="round" aria-hidden="true"><circle cx="24" cy="24" r="21" class="tr"/><circle cx="24" cy="24" r="21" class="pr" pathLength="100"/><path d="M24 32V17M17.5 23.5 24 17l6.5 6.5" stroke-linejoin="round"/></svg>';
up.onclick = () => (lenis ? lenis.scrollTo(0, { duration: 1.4, easing: (t) => 1 - (1 - t) ** 4 }) : scrollTo(0, 0));
document.body.append(up);
const ring = up.querySelector(".pr");
let due = false;
function paint() {
  due = false;
  const y = scrollY, max = document.documentElement.scrollHeight - innerHeight;
  if (path() === last) places.set(last, y);
  up.classList.toggle("on", y > 500);
  ring.style.strokeDashoffset = String(100 - (max > 0 ? Math.min(y / max, 1) * 100 : 0));
}
addEventListener("scroll", () => { if (!due) { due = true; requestAnimationFrame(paint); } }, { passive: true });

/* ---------- tanlangan band bir joydan ikkinchisiga oqib o'tadi ---------- */
const nav = document.getElementById("nav");
let placed = false;
/** Menyudagi to'q sariq belgini tanlangan bo'limga suradi. */
export function slidePill(still = false) {
  const pill = nav.querySelector(".nav-pill"), on = nav.querySelector("a.on");
  if (!pill) return;
  pill.classList.toggle("off", !on);
  if (!on || !on.offsetHeight) { placed = false; return; } // menyu hali ko'rinmayapti
  const now = still || !placed || calm.matches;
  if (now) pill.style.transition = "none";
  pill.style.height = `${on.offsetHeight}px`;
  pill.style.transform = `translateY(${on.offsetTop}px)`;
  if (now) { void pill.offsetWidth; pill.style.transition = ""; }
  placed = true;
}
new ResizeObserver(() => slidePill(true)).observe(nav); // menyu yig'ilganda yoki ochilganda

const spots = new Map();
function flow() {
  for (const g of view.querySelectorAll(".seg")) {
    const on = g.querySelector(":scope > .on");
    if (!on) continue;
    const key = `${path()}|${g.getAttribute("aria-label")}`, was = spots.get(key), now = { x: on.offsetLeft, y: on.offsetTop, w: on.offsetWidth, h: on.offsetHeight };
    spots.set(key, now);
    if (!was?.w || !now.w || calm.matches || (was.x === now.x && was.y === now.y)) continue;
    const a = on.animate([
      { transform: `translate(${was.x - now.x}px, ${was.y - now.y}px) scale(${was.w / now.w}, ${was.h / now.h})`, transformOrigin: "0 0" },
      { transform: "none", transformOrigin: "0 0" },
    ], { duration: 420, easing: "cubic-bezier(.3, .8, .25, 1)", pseudoElement: "::before" });
    setTimeout(() => a.finish(), 600);
  }
}
let flowing = false;
new MutationObserver(() => {
  if (flowing) return;
  flowing = true;
  requestAnimationFrame(() => { flowing = false; flow(); });
}).observe(view, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
