/** Guruhlar ro'yxati (filtrlar bilan) va guruh ichi. */
import { $, balanceHtml, dateOf, dmy, esc, matches, num, som, tel } from "./format.js";
import { phoneColor } from "./students.js";
import { icon, picker, telegram } from "./ui.js";

const DAYS = ["", "Dushanba", "Seshanba", "Chorshanba", "Payshanba", "Juma", "Shanba", "Yakshanba"];
const SHORT = ["", "Du", "Se", "Chor", "Pay", "Ju", "Sha", "Yak"];
const days = (g) => g.days.map((d) => SHORT[d] ?? d).join("-");
const time = (g) => [g.start, g.end].filter(Boolean).join("–");
const PARITY = { odd: [1, 3, 5], even: [2, 4, 6] };

const blank = () => ({ teacher: "", start: "", end: "", day: "", course: "", q: "", parity: "" });
let f = blank();
export const resetGroups = () => { f = blank(); };

const byName = (a, b) => a.localeCompare(b, "uz", { numeric: true, sensitivity: "base" });
const unique = (rows, key) => [...new Set(rows.map((g) => g[key]).filter(Boolean))].sort(byName);

export function groupsPage(app, head) {
  const groups = [...app.db.summary.groups].sort((a, b) => byName(a.name, b.name));
  const teachers = unique(groups, "teacher"), courses = unique(groups, "course");
  if (f.teacher && !teachers.includes(f.teacher)) f.teacher = "";
  if (f.course && !courses.includes(f.course)) f.course = "";
  const options = (rows, value, all) => `<option value="">${all}</option>${rows.map(([v, t]) => `<option value="${esc(v)}"${String(v) === value ? " selected" : ""}>${esc(t)}</option>`).join("")}`;
  const clock = (name, label) => `<label class="input tm"><span>${label}</span><input type="time" name="${name}" value="${f[name]}"><button type="button" data-clear="${name}" aria-label="${label}: tozalash">✕</button></label>`;
  $("view").innerHTML = `${head("Guruhlar")}<form class="toolbar grp-bar">
      <div class="ssel" id="g-teacher"></div>${clock("start", "Boshlanish vaqti")}${clock("end", "Tugash vaqti")}
      <select class="input" name="day" aria-label="Kun">${options(DAYS.map((d, i) => [i, d]).slice(1), f.day, "Kun")}</select>
      <select class="input" name="course" aria-label="Kurs">${options(courses.map((c) => [c, c]), f.course, "Kurs")}</select>
      <input class="input search" name="q" type="search" placeholder="Qidirish" aria-label="Guruh nomi bo'yicha qidirish" value="${esc(f.q)}">
      <div class="ssel dd" id="g-parity"></div></form><div id="g-list"></div>`;
  const form = $("view").querySelector("form");
  const draw = () => {
    for (const b of form.querySelectorAll("[data-clear]")) b.hidden = !f[b.dataset.clear];
    const rows = groups.filter((g) =>
      (!f.teacher || g.teacher === f.teacher) && (!f.course || g.course === f.course)
      && (!f.start || (g.start && g.start >= f.start)) && (!f.end || (g.end && g.end <= f.end))
      && (!f.day || g.days.includes(Number(f.day)))
      && (!f.parity || (g.days.length > 0 && g.days.every((d) => PARITY[f.parity].includes(d))))
      && (!f.q.trim() || matches(f.q, g.name)));
    const students = new Set(rows.flatMap((g) => g.members.map((m) => m.id))).size;
    $("g-list").innerHTML = `<div class="list-top"><span>Jami o'quvchilar soni: <b>${num(students)}</b></span><span class="lt-count">Umumiy soni: ${num(rows.length)}</span></div>
      <div class="tbl-wrap">${!rows.length ? `<div class="empty">${groups.length ? "Bu filtrga mos guruh topilmadi." : "Guruh yo'q."}</div>` : `<table class="edu-tbl"><thead><tr>${["№", "Guruh nomi", "Kurs", "Darajasi", "Kun", "Dars vaqti", "O'qituvchi", "Xona"].map((h) => `<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${rows.map((g, i) => `<tr class="click" data-group="${esc(g.id)}"><td class="muted">${i + 1}</td><td><a class="grp-link" href="#/guruh/${encodeURIComponent(g.id)}">${esc(g.name)}</a></td><td>${esc(g.course)}</td><td>${esc(g.level)}</td><td>${esc(days(g))}</td><td>${esc(time(g))}</td><td>${esc(g.teacher)}</td><td>${esc(g.room)}</td></tr>`).join("")}</tbody></table>`}</div>`;
  };
  form.onsubmit = (e) => e.preventDefault();
  form.oninput = (e) => { if (e.target.name in f) { f[e.target.name] = e.target.value; draw(); } };
  form.onclick = (e) => {
    const c = e.target.closest("[data-clear]");
    if (!c) return;
    e.preventDefault();
    f[c.dataset.clear] = form.elements[c.dataset.clear].value = "";
    draw();
  };
  $("g-list").onclick = (e) => {
    const row = e.target.closest("[data-group]");
    if (row && !e.target.closest("a") && !String(getSelection())) location.hash = `#/guruh/${encodeURIComponent(row.dataset.group)}`;
  };
  picker($("g-teacher"), { label: "O'qituvchi", all: "O'qituvchi", items: teachers.map((t) => [t, t]), value: f.teacher, onPick: (v) => { f.teacher = v; draw(); } });
  dropdown($("g-parity"), "Toq / juft kunlar", [["odd", "Toq kunlar"], ["even", "Juft kunlar"]], f.parity, (v) => { f.parity = v; draw(); });
  draw();
}

/** Oddiy ochiladigan tanlov: tanlangani belgilanadi, ✕ bilan bekor qilinadi. */
function dropdown(box, label, items, value, onPick) {
  box.innerHTML = `<button type="button" class="input dd-btn" aria-haspopup="true" aria-expanded="false"></button><button type="button" class="ssel-x" aria-label="${label}: tozalash">✕</button><span class="ssel-arrow" aria-hidden="true">▾</span><div class="ssel-list" role="group" aria-label="${label}" hidden></div>`;
  const btn = box.querySelector(".dd-btn"), x = box.querySelector(".ssel-x"), list = box.querySelector(".ssel-list");
  const toggle = (on) => { list.hidden = !on; btn.setAttribute("aria-expanded", on); };
  const show = () => {
    btn.textContent = items.find(([v]) => v === value)?.[1] ?? label;
    btn.classList.toggle("muted", !value);
    x.hidden = !value;
    list.innerHTML = items.map(([v, t]) => `<button type="button" class="ssel-opt${v === value ? " sel" : ""}" data-v="${v}" aria-pressed="${v === value}">${t}${v === value ? `<span aria-hidden="true">✓</span>` : ""}</button>`).join("");
  };
  const pick = (v) => { value = v; show(); toggle(false); btn.focus(); onPick(v); };
  btn.onclick = () => toggle(list.hidden);
  x.onclick = () => pick("");
  list.onclick = (e) => { const o = e.target.closest("[data-v]"); if (o) pick(o.dataset.v); };
  box.onkeydown = (e) => { if (e.key === "Escape" && !list.hidden) { toggle(false); btn.focus(); } };
  box.addEventListener("focusout", (e) => { if (!box.contains(e.relatedTarget)) toggle(false); });
  show();
}

export function groupPage(app, head, id) {
  const { db } = app;
  const g = db.groupById.get(id);
  if (!g) return void ($("view").innerHTML = `${head("Guruh topilmadi")}<a href="#/guruhlar">Barcha guruhlar</a>`);
  const byId = new Map(db.students.map((s) => [s.id, s]));
  const rows = g.members.map((m) => ({ ...m, s: byId.get(m.id) })).filter((m) => m.s).sort((a, b) => byName(a.s.name, b.s.name));
  const info = [["Kurs", g.course], ["Darajasi", g.level], ["Kun", days(g)], ["Dars vaqti", time(g)], ["O'qituvchi", g.teacher], ["Xona", g.room], ["O'quvchilar soni", num(rows.length)], ["Qarzdorlar", g.debtors ? `${num(g.debtors)} ta, ${som(g.debt)}` : "Yo'q"]];
  $("view").innerHTML = `${head(esc(g.name))}
    <section class="card panel"><h3 class="ttl">${icon("info")}Guruh ma'lumotlari</h3><div class="grp-info">${info.map(([k, v]) => `<div><div class="k">${k}</div><div class="v">${v ? esc(v) : `<span class="muted">Belgilanmagan</span>`}</div></div>`).join("")}</div></section>
    <section class="card panel mt"><h3 class="ttl">${icon("users")}O'quvchilar</h3><div class="tbl-wrap">${!rows.length ? `<div class="empty">Bu guruhda faol o'quvchi yo'q.</div>` : `<table class="edu-tbl"><thead><tr>${["№", "O'quvchini ismi", "Qo'shilgan sanasi", "Telefon raqam", "Balans", "Narxi", "Izoh"].map((h) => `<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${rows.map(({ s, joinedAt, price }, i) => `<tr data-student="${esc(s.id)}"><td class="muted">${i + 1}</td><td><a href="#/oquvchi/${encodeURIComponent(s.id)}">${esc(s.name)}</a></td><td>${dmy(dateOf(joinedAt))}</td><td>${s.phone ? `<span class="ph ${phoneColor(db, s)}" data-ph="${esc(s.id)}">${tel(s.phone)}</span>${telegram(s.phone, s.name)}` : ""}</td><td>${balanceHtml(s)}</td><td>${price === null ? "" : som(price)}</td><td><span class="cnote" data-note="${esc(s.id)}">${app.noteCell(s)}</span></td></tr>`).join("")}</tbody></table>`}</div></section>`;
  $("view").querySelector("tbody")?.addEventListener("click", (e) => {
    const row = e.target.closest("[data-student]");
    if (row && !e.target.closest("a, button") && !String(getSelection())) location.hash = `#/oquvchi/${encodeURIComponent(row.dataset.student)}`;
  });
}
