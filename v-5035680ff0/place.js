/** Lenis uslubidagi yuqori chiziq: sahifa aylantirilganda nomi va bo'limlari tepada turadi, bosilsa o'sha bo'limga suzib boradi. */
import { calm, glide, top } from "./motion.js";

const main = document.querySelector(".main"), view = document.getElementById("view");
const el = (tag, cls, text = "") => { const x = document.createElement(tag); x.className = cls; x.textContent = text; return x; };
const bar = el("div", "here"), inner = el("div", "here-in"), name = el("b", "here-name"), list = el("nav", "here-list"), up = el("button", "here-up", "↑");
list.setAttribute("aria-label", "Sahifa bo'limlari");
up.type = "button";
up.title = "Tepaga";
up.setAttribute("aria-label", "Sahifa tepasiga");
inner.append(name, list, up);
bar.append(inner);
main.prepend(bar);
up.onclick = top;

let title = null, parts = [], key = "", asked = false;
/** Sahifa qayta chizilganda sarlavha va bo'limlar qaytadan olinadi. */
function collect() {
  title = view.querySelector("h1");
  name.textContent = title?.textContent.trim() ?? "";
  parts = [...view.querySelectorAll(".card h3.ttl")].filter((h) => h.offsetParent).map((h) => ({ card: h.closest(".card"), text: h.textContent.trim() }));
  if (parts.length < 2) parts = [];
  const now = parts.map((p) => p.text).join("|");
  if (now === key) return;
  key = now;
  list.replaceChildren(...parts.map((p, i) => {
    const b = el("button", "", p.text);
    b.type = "button";
    b.onclick = () => parts[i] && glide(parts[i].card);
    return b;
  }));
}
function draw() {
  const box = title?.isConnected ? title.getBoundingClientRect() : null;
  const tall = document.documentElement.scrollHeight - innerHeight > 120;
  bar.classList.toggle("show", !!box && tall && box.bottom < 8);
  // Yirik sarlavha tepaga chiqib ketayotganda kichrayib, chiziqdagi nomga aylanadi.
  if (box && title.parentElement?.closest(".head")) {
    const gone = calm.matches ? 0 : Math.min(1, scrollY / 150);
    title.style.transformOrigin = "0 100%";
    title.style.transform = gone ? `scale(${(1 - gone * 0.28).toFixed(3)})` : "";
    title.style.opacity = gone ? (1 - gone * 0.8).toFixed(3) : "";
  }
  if (!parts.length) return;
  const end = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
  let at = -1;
  parts.forEach((p, i) => { if (p.card.getBoundingClientRect().top < innerHeight * 0.35) at = i; });
  if (end) at = parts.length - 1;
  [...list.children].forEach((b, i) => b.classList.toggle("on", i === at));
}
const soon = (again) => {
  if (asked) { asked = asked === "all" || again ? "all" : "draw"; return; }
  asked = again ? "all" : "draw";
  requestAnimationFrame(() => { const all = asked === "all"; asked = false; if (all) collect(); draw(); });
};
addEventListener("scroll", () => soon(false), { passive: true });
addEventListener("resize", () => soon(true));
new MutationObserver(() => soon(true)).observe(view, { childList: true, subtree: true });
soon(true);
