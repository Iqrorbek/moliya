/** Mayin aylantirish (Lenis) va sahifalarning yumshoq paydo bo'lishi. Kompyuterida "harakatni kamaytirish" yoqilgan xodimga hammasi oddiy ko'rinadi. */
import Lenis from "./lenis.js";

export const calm = matchMedia("(prefers-reduced-motion: reduce)");
// Ustida aylantirilganda orqadagi sahifa qimirlamaydigan oynalar.
const OWN = ".chat, .ask-bg, .wel, .cscroll, .drawer, .fs-panel, .ssel-list";
let lenis = null;
try {
  lenis = new Lenis({ autoRaf: true, lerp: 0.085, allowNestedScroll: true, stopInertiaOnNavigate: true, prevent: (el) => el.matches(OWN) });
} catch (e) { console.error("Lenis ishga tushmadi:", e); } // oddiy aylantirish qoladi

/** Sahifani darrov shu joyga qo'yadi: qayta chizilganda yoki boshqa sahifaga o'tilganda. */
export function jump(y) {
  if (!lenis) return scrollTo(0, y);
  lenis.resize(); // sahifa balandligi hozirgina o'zgargan
  lenis.scrollTo(y, { immediate: true, force: true });
}
/** Elementgacha suzib boradi. `nearest`: ko'rinib turgan bo'lsa, qimirlamaydi. */
export function glide(el, nearest = false) {
  const box = el.getBoundingClientRect(), bar = document.querySelector(".topbar")?.offsetHeight || 60; // keng ekranda: sahifa nomi turgan chiziq
  if (nearest && box.top >= bar && box.bottom <= innerHeight) return;
  if (!lenis || calm.matches) return el.scrollIntoView({ block: nearest ? "nearest" : "start" });
  lenis.resize();
  const down = nearest && box.top >= bar && box.height < innerHeight - bar;
  lenis.scrollTo(down ? scrollY + box.bottom - innerHeight + 16 : scrollY + box.top - bar - 12, { duration: 0.9 });
}

/** Sahifa tepasiga suzib qaytadi. */
export function top() {
  if (!lenis || calm.matches) return scrollTo(0, 0);
  lenis.resize();
  lenis.scrollTo(0, { duration: 1.1 });
}

/* ---------- aylantirish chizig'i ---------- */
const line = document.createElement("div");
line.className = "scroll-line";
line.setAttribute("aria-hidden", "true");
document.body.append(line);
const measure = () => {
  const room = document.documentElement.scrollHeight - innerHeight;
  line.style.transform = `scaleX(${room > 40 ? Math.min(1, Math.max(0, scrollY / room)) : 0})`;
};
addEventListener("scroll", measure, { passive: true });

/* ---------- sahifaning paydo bo'lishi ---------- */
const view = document.getElementById("view");
const SHOWN = ".card, .tbl-wrap";
const seen = new IntersectionObserver((items) => {
  for (const x of items) if (x.isIntersecting) { x.target.classList.remove("wait"); x.target.classList.add("rise"); seen.unobserve(x.target); }
}, { rootMargin: "0px 0px -40px" });
/** Ekrandan pastda turgan kartalar aylantirib yetib borilganda chiqadi. */
const hold = () => {
  for (const el of view.querySelectorAll(SHOWN)) {
    if (el.dataset.mv || el.parentElement.closest(SHOWN)) continue;
    el.dataset.mv = "1";
    if (el.getBoundingClientRect().top > innerHeight) { el.classList.add("wait"); seen.observe(el); }
  }
};
let entering = false, end;
const FADE = { duration: 260, easing: "ease-out" };
/** Boshqa sahifaga o'tilganda chaqiriladi: sahifa bir butun holda yumshoq almashadi. Fonda yangilanish va qidiruvda chaqirilmaydi. */
export function enter() {
  clearTimeout(end);
  entering = false;
  if (calm.matches) return;
  entering = true;
  for (const x of view.getAnimations()) x.cancel(); // tez-tez bosilganda harakatlar ustma-ust tushmasin
  view.animate([{ opacity: 0, transform: "translateY(16px)" }, { opacity: 1, transform: "none" }], { duration: 460, easing: "cubic-bezier(.16, 1, .3, 1)" });
  // Yirik sarlavha niqob ostidan ko'tarilib chiqadi.
  view.querySelector(".head h1, .hello h1")?.animate([{ clipPath: "inset(0 0 100% 0)", translate: "0 45%" }, { clipPath: "inset(-10% -10% -25% -10%)", translate: "0 0" }], { duration: 800, easing: "cubic-bezier(.16, 1, .3, 1)" });
  hold();
  end = setTimeout(() => { entering = false; }, 9000); // edu sekin javob bersa ham cheksiz kutmaydi
}
const WAITING = '.empty[role="status"], [aria-busy="true"]';
const waited = (n) => n.nodeType === 1 && (n.matches(WAITING) || n.querySelector(WAITING));
// Ma'lumoti keyin keladigan sahifalar: "yuklanmoqda" yozuvi o'rniga kelgan narsa ham yumshoq chiqadi.
new MutationObserver((records) => {
  measure();
  if (!entering) return;
  hold();
  for (const r of records) {
    if (![...r.removedNodes].some(waited)) continue;
    for (const n of r.addedNodes) if (n.nodeType === 1 && !waited(n)) n.animate([{ opacity: 0 }, { opacity: 1 }], FADE);
  }
}).observe(view, { childList: true, subtree: true });

/* ---------- menyudagi belgi ---------- */
const nav = document.getElementById("nav");
let placed = false;
/** To'q sariq belgini tanlangan bo'limga suradi. */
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
