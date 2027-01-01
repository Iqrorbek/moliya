/** Kunduzgi/tungi rejim: suyuq shisha tugma. Tanlov shu brauzerda saqlanadi, serverga ketmaydi. */
import { store } from "./ui.js";

const KEY = "moliya-rejim", root = document.documentElement;
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const switches = [];
let turn = 0;
const SUN = `<svg class="lq-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.6"/><path d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.4 5.4 7 7M17 17l1.6 1.6M18.6 5.4 17 7M7 17l-1.6 1.6"/></svg>`;
const MOON = `<svg class="lq-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M19.6 14.6A8.2 8.2 0 0 1 9.4 4.4a8.2 8.2 0 1 0 10.2 10.2z"/></svg>`;

function show(night) {
  root.classList.toggle("dark", night);
  for (const s of switches) s.checked = night;
}
/** Yangi rang tugmadan boshlab suv halqasidek butun sahifaga yoyiladi. */
async function pour(night, from) {
  store.set(KEY, night ? "tun" : "kun");
  if (!document.startViewTransition || calm.matches || document.hidden) return show(night);
  const b = from.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
  const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const mine = ++turn;
  root.classList.add("pour");
  const move = document.startViewTransition(() => show(night));
  try {
    await move.ready;
    root.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] },
      { duration: 750, easing: "cubic-bezier(.45, .05, .2, 1)", pseudoElement: "::view-transition-new(root)" });
    await move.finished;
  } catch { /* harakat bekor bo'lsa ham rejim almashgan */ }
  if (mine === turn) root.classList.remove("pour"); // tez-tez bosilsa, oxirgisi tugatadi
}
function add(place) {
  const box = document.createElement("label");
  box.className = "lq";
  box.title = "Kunduzgi / tungi rejim";
  box.innerHTML = `<input type="checkbox" role="switch" aria-label="Tungi rejim"><span class="lq-drop"></span>${SUN}${MOON}`;
  const input = box.firstChild;
  input.checked = root.classList.contains("dark");
  input.onchange = () => pour(input.checked, box);
  switches.push(input);
  place.append(box);
}
add(document.querySelector(".hist-nav")); // kompyuterda tepadagi chiziqda
add(document.querySelector(".topbar"));   // telefonda tepadagi panelda
addEventListener("storage", (e) => { if (e.key === KEY) show(e.newValue === "tun"); }); // boshqa oynada almashtirilsa
