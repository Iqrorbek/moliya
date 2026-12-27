/** Mayin aylantirish (Lenis) va sahifalarning yumshoq paydo bo'lishi. Kompyuterida "harakatni kamaytirish" yoqilgan xodimga hammasi oddiy ko'rinadi. */
import Lenis from "./lenis.js";

const calm = matchMedia("(prefers-reduced-motion: reduce)");
// Ustida aylantirilganda orqadagi sahifa qimirlamaydigan oynalar.
const OWN = ".chat, .ask-bg, .wel, .cscroll, .drawer, .fs-panel, .ssel-list";
let lenis = null;
try {
  lenis = new Lenis({ autoRaf: true, lerp: 0.11, allowNestedScroll: true, stopInertiaOnNavigate: true, prevent: (el) => el.matches(OWN) });
} catch (e) { console.error("Lenis ishga tushmadi:", e); } // oddiy aylantirish qoladi

/** Sahifani darrov shu joyga qo'yadi: qayta chizilganda yoki boshqa sahifaga o'tilganda. */
export function jump(y) {
  if (!lenis) return scrollTo(0, y);
  lenis.resize(); // sahifa balandligi hozirgina o'zgargan
  lenis.scrollTo(y, { immediate: true, force: true });
}
/** Elementgacha suzib boradi. `nearest`: ko'rinib turgan bo'lsa, qimirlamaydi. */
export function glide(el, nearest = false) {
  const box = el.getBoundingClientRect(), bar = document.querySelector(".topbar")?.offsetHeight || 56; // keng ekranda: suzib turgan orqaga/oldinga tugmasi
  if (nearest && box.top >= bar && box.bottom <= innerHeight) return;
  if (!lenis || calm.matches) return el.scrollIntoView({ block: nearest ? "nearest" : "start" });
  lenis.resize();
  const down = nearest && box.top >= bar && box.height < innerHeight - bar;
  lenis.scrollTo(down ? scrollY + box.bottom - innerHeight + 16 : scrollY + box.top - bar - 12, { duration: 0.9 });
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
let entering = false, quiet, end;
const finish = () => { clearTimeout(quiet); clearTimeout(end); entering = false; view.classList.remove("enter"); };
/** Boshqa sahifaga o'tilganda chaqiriladi. Fonda yangilanish va qidiruvda chaqirilmaydi: ish paytida hech narsa miltillamaydi. */
export function enter() {
  finish();
  if (calm.matches) return;
  entering = true;
  void view.offsetWidth; // harakat boshidan boshlansin
  view.classList.add("enter");
  hold();
  quiet = setTimeout(finish, 1100);
  end = setTimeout(finish, 9000); // edu sekin javob bersa ham cheksiz kutmaydi
}
// Ma'lumoti keyin keladigan sahifalar: kelganda ham shu harakat bilan chiqadi.
new MutationObserver(() => {
  measure();
  if (!entering) return;
  hold();
  clearTimeout(quiet);
  quiet = setTimeout(finish, view.querySelector('.empty[role="status"], [aria-busy="true"]') ? 8000 : 1100);
}).observe(view, { childList: true, subtree: true });
