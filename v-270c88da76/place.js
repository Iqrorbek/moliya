/** Sahifa aylantirilganda orqaga/oldinga chizig'ida uning nomi va bo'limlari chiqadi. Bo'lim bosilsa, sahifa o'sha joyga suzib boradi. */
import { glide } from "./motion.js";

const view = document.getElementById("view"), bar = document.querySelector(".hist-nav");
const name = document.createElement("b"), list = document.createElement("div");
name.className = "here-name";
list.className = "here-list";
list.setAttribute("role", "group");
list.setAttribute("aria-label", "Sahifa bo'limlari");
bar.append(name, list);

let title = null, parts = [], key = "", changed = false, due = false;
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
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = p.text;
    b.onclick = () => parts[i] && glide(parts[i].card);
    return b;
  }));
}
function draw() {
  due = false;
  if (changed) { changed = false; collect(); }
  bar.classList.toggle("here", !!title?.isConnected && scrollY > 60 && title.getBoundingClientRect().bottom < bar.getBoundingClientRect().bottom);
  if (!parts.length) return;
  let at = -1;
  parts.forEach((p, i) => { if (p.card.getBoundingClientRect().top < innerHeight * 0.35) at = i; });
  if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) at = parts.length - 1;
  [...list.children].forEach((b, i) => b.classList.toggle("on", i === at));
}
const soon = (all) => { changed ||= all; if (!due) { due = true; requestAnimationFrame(draw); } };
addEventListener("scroll", () => soon(false), { passive: true });
addEventListener("resize", () => soon(true));
new MutationObserver(() => soon(true)).observe(view, { childList: true, subtree: true });
soon(true);
