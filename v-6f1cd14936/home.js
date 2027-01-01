/** Bosh sahifa: salomlashish, to'rtta karta, qarz o'zgarishi, berilgan kitoblar va kitob xaridlari. */
import { call } from "./compose.js";
import { $, dmy, esc, MONTHS, nextDay, num, som } from "./format.js";
import { arrived } from "./motion.js";
import { owingOn } from "./students.js";
import { greeting, icon } from "./ui.js";

let form = null; // yozilayotgan xarid: { subject, bookId, qty, day }
export const resetHome = () => { form = null; };
/** Xarid yozilayotganda sahifa o'zidan-o'zi qayta chizilmasin. */
export const homeBusy = () => !!form;

export const sized = (root) => { for (const el of root.querySelectorAll("[data-w]")) el.style.width = `${el.dataset.w}%`; };
/** Avval kurslar (kitobi borlari), bosilgach o'sha kursning kitoblari. */
const bookPicker = (r) => {
  const subjects = r.subjects.filter((s) => r.catalog.some((b) => b.subject === s));
  const books = r.catalog.filter((b) => b.subject === form.subject);
  return `<div class="buy-subs" role="group" aria-label="Kurs">${subjects.map((s) => `<button type="button" data-subject="${esc(s)}"${s === form.subject ? ' class="on"' : ""} aria-pressed="${s === form.subject}">${esc(s)}</button>`).join("")}</div>
    ${books.length ? `<div class="buy-books" role="group" aria-label="${esc(form.subject)} kitoblari">${books.map((b) => `<button type="button" data-book="${b.id}"${b.id === form.bookId ? ' class="on"' : ""} aria-pressed="${b.id === form.bookId}">${esc(b.name)}</button>`).join("")}</div>` : ""}`;
};

export async function homePage(app, user) {
  const { db } = app, { hi, text } = greeting();
  const tomorrow = nextDay(db.date);
  const due = (day) => owingOn(db, day).length, owe = (day) => `Jami qarz: <span class="mini-pill">${som(owingOn(db, day).reduce((n, s) => n + s.debt, 0))}</span>`;
  const { active } = db.summary;
  const kpi = (color, ic, label, value, foot, attrs = "") => `<${attrs ? "a" : "div"} ${attrs} class="card kpi kpi-${color}"><div class="lb"><span class="kpi-ic">${icon(ic)}</span>${label}</div><div class="vl">${value}</div><div class="ft">${foot}</div></${attrs ? "a" : "div"}>`;
  $("view").innerHTML = `<div class="hello card"><div><h1>${hi}, ${esc(user.firstName)}! <img class="wave" src="v-6f1cd14936/wave.svg" alt=""></h1><p class="hello-msg">${esc(text)}</p><span class="chip">${icon("calendar", 16)}Bugun: ${dmy(db.date)} · ${user.admin ? "Admin" : "Menejer"}</span></div></div>
    <div class="grid g4 mt">
      ${kpi("amber", "calendar", "Bugun to'lov qiladiganlar", num(due(db.date)), owe(db.date), 'href="#/faol" id="hm-due"')}
      ${kpi("red", "alert", "Umumiy qarzdorlar", num(active.count), `Jami qarz: <span class="mini-pill">${som(active.sum)}</span>`, 'href="#/faol" id="hm-all"')}
      ${kpi("indigo", "book", "Bugun berilgan kitoblar", `<span id="hm-books">…</span>`, `<span id="hm-books-ft"></span>`)}
      ${kpi("green", "calendar", "Ertaga to'lov qiladiganlar", num(due(tomorrow)), owe(tomorrow), 'href="#/faol" id="hm-next"')}
    </div>
    <div id="hm-err"></div>
    <div class="grid g2 mt"><section class="card panel" id="hm-delta"></section><section class="card panel" id="hm-given"></section></div>
    <section class="card panel mt" id="hm-buy"></section>`;
  $("hm-due").onclick = () => app.showDue(db.date);
  $("hm-next").onclick = () => app.showDue(tomorrow);
  $("hm-all").onclick = () => app.showDue("");
  const root = $("hm-buy");
  const r = await call("/api/reports/home");
  if (r.status === 401) return app.showLogin();
  if (!root.isConnected) return;
  if (!r.ok) return void ($("hm-err").innerHTML = `<div class="err mt" role="alert">${esc(r.body.error)}</div>`);
  paint(app, r.body);
}

function paint(app, r) {
  const { active } = app.db.summary;
  $("hm-books").textContent = num(r.books.today);
  $("hm-books-ft").textContent = `Barcha berilgan kitoblar jami: ${num(r.books.total)} ta`;

  // Ikkala son ham serverda saqlangan yozuvdan: kam o'quvchi ko'radigan xodimda ham solishtirish to'g'ri chiqadi.
  const old = r.before, now = r.now?.debt ?? active.sum, d = old ? now - old.debt : 0;
  $("hm-delta").innerHTML = `<h3 class="ttl">${icon(d < 0 ? "trendDown" : "trend")}Qarzdorlik qanchaga o'zgardi</h3>${!old
    ? `<div class="empty">Oldingi kun ma'lumoti hali yo'q. Solishtirish ertadan boshlanadi.</div>`
    : `<div class="delta-box"><div><div class="lb">${dmy(old.day)} oxirida → hozir</div><div class="vl">${som(old.debt)} <span class="arrow" aria-hidden="true">→</span> ${som(now)}${d && old.debt ? ` <span class="mini-pill ${d < 0 ? "good" : "bad"}">${d < 0 ? "-" : "+"}${(Math.abs(d / old.debt) * 100).toFixed(1).replace(".", ",")}%</span>` : ""}</div></div></div>
      <div class="mt"><span class="pill ${d < 0 ? "good" : d > 0 ? "bad" : "flat"}">${d < 0 ? `▼ ${som(-d)}ga kamaydi` : d > 0 ? `▲ ${som(d)}ga oshdi` : "O'zgarmadi"}</span></div>`}`;

  const rows = [...r.books.rows].sort((a, b) => b.count - a.count), max = Math.max(1, ...rows.map((b) => b.count));
  $("hm-given").innerHTML = `<div class="books-head"><h3 class="ttl">${icon("book")}Bugun berilgan kitoblar</h3><span class="muted">Jami: <b>${num(r.books.today)}</b> ta</span></div>${!rows.length ? `<div class="empty">Kitoblar hali qo'shilmagan.</div>`
    : `<div class="bk-scroll" tabindex="0" role="group" aria-label="Bugun berilgan kitoblar soni"><div class="chart"><div class="gridlines"><i></i><i></i><i></i><i></i></div><div class="bars">${rows.map((b) => `<div class="bar" title="${esc(b.name)}, ${esc(b.subject)}"><div class="n">${num(b.count)}</div><div class="col${b.count ? "" : " zero"}" data-h="${Math.round((b.count / max) * 125)}"></div><div class="m">${esc(b.name)}</div></div>`).join("")}</div></div></div>`}`;
  for (const el of $("hm-given").querySelectorAll("[data-h]")) el.style.height = `${el.dataset.h}px`;
  buyPanel(app, r);
  for (const id of ["hm-books", "hm-delta", "hm-buy"]) arrived($(id));
}

function buyPanel(app, r, all = false) {
  const { date } = app.db, box = $("hm-buy"), p = r.purchases;
  const month = MONTHS[+date.slice(5, 7) - 1];
  const rows = all ? p.rows : p.rows.slice(0, 10);
  box.innerHTML = `<div class="books-head"><h3 class="ttl">${icon("layers")}Kitob xaridlari</h3>${p.mayAdd ? `<button class="btn grad" type="button" id="bu-open" aria-expanded="${!!form}">${form ? "Yopish" : "+ Xarid qo'shish"}</button>` : ""}</div>
    <div class="pur-stats"><div><span>Bugun xarajat</span><b class="acc">${som(p.today)}</b></div><div><span>${month[0].toUpperCase()}${month.slice(1)} oyi xarajati</span><b>${som(p.month)}</b></div><div><span>Shu oy sotib olingan</span><b>${num(p.qty)} ta</b></div></div>
    ${!form || !p.mayAdd ? "" : !r.catalog.length ? `<div class="pur-form">Avval admin Sozlamalar → Kitoblar bo'limida kitob qo'shishi kerak.</div>` : `<form class="pur-form" id="bu-form" novalidate>${bookPicker(r)}${!form.bookId ? "" : `<div class="pur-grid buy-grid">
      <div class="field"><label for="bu-qty">Soni</label><input class="input" id="bu-qty" inputmode="numeric" maxlength="5" autocomplete="off" value="${esc(form.qty)}"></div>
      <div class="field"><label for="bu-day">Sana</label><input class="input" id="bu-day" type="date" max="${date}" value="${form.day}"></div></div>
      <div class="pur-foot"><span id="bu-sum" class="muted"></span><button class="btn pri" type="submit">Saqlash</button></div>`}</form>`}
    <div class="err" id="bu-err" role="alert"></div>
    <div class="tbl-wrap mt">${!rows.length ? `<div class="empty">Hali kitob xaridi yozilmagan.</div>` : `<table><thead><tr><th scope="col">Sana</th><th scope="col">Kitob</th><th scope="col">Soni</th><th scope="col">Narxi</th><th scope="col">Jami</th><th scope="col"><span class="sr">O'chirish</span></th></tr></thead><tbody>${rows.map((x) => `<tr><td>${dmy(x.day)}</td><td>${esc(x.name)}<div class="ph-extra">${esc(x.subject)}</div></td><td>${num(x.qty)}</td><td>${som(x.price)}</td><td><b>${som(x.total)}</b></td><td class="bk-acts">${x.mayRemove ? `<button class="btn sm danger" type="button" data-unbuy="${x.id}" aria-label="${esc(x.name)}: xaridni o'chirish">✕</button>` : ""}</td></tr>`).join("")}</tbody></table>`}</div>
    ${p.rows.length > rows.length ? `<button class="link-btn" type="button" id="bu-all">Hammasini ko'rsatish (${num(p.rows.length)})</button>` : ""}`;
  if ($("bu-open")) $("bu-open").onclick = () => { form = form ? null : { subject: "", bookId: 0, qty: "", day: date }; buyPanel(app, r, all); box.querySelector(".buy-subs button")?.focus(); };
  if ($("bu-all")) $("bu-all").onclick = () => buyPanel(app, r, true);
  const send = async (btn, url, data) => {
    const label = btn.textContent;
    btn.disabled = true;
    btn.textContent = "Saqlanmoqda…";
    const res = await call(url, data);
    btn.disabled = false;
    btn.textContent = label;
    if (res.status === 401) return void app.showLogin();
    if (!box.isConnected) return;
    if (!res.ok) return void ($("bu-err").textContent = res.status ? res.body.error : "Server bilan aloqa yo'q. Saqlangan-saqlanmaganini bilish uchun sahifani yangilang.");
    if (data.bookId) form = null;
    paint(app, res.body);
  };
  twice(box, "[data-unbuy]", (b) => send(b, "/api/reports/purchases/delete", { id: Number(b.dataset.unbuy) }));
  const f = $("bu-form");
  if (!f) return;
  const book = () => r.catalog.find((b) => b.id === form.bookId);
  const sum = () => { const b = book(), n = Number(form.qty); if (b) $("bu-sum").innerHTML = `Bitta narxi: ${som(b.price)}${n ? ` · Jami: <b>${som(b.price * n)}</b>` : ""}`; };
  f.onclick = (e) => {
    const s = e.target.closest("[data-subject]"), b = e.target.closest("[data-book]");
    if (s) form = { ...form, subject: s.dataset.subject, bookId: 0 };
    else if (b) form = { ...form, bookId: Number(b.dataset.book) };
    else return;
    buyPanel(app, r, all);
    (b ? $("bu-qty") : box.querySelector(".buy-books button"))?.focus();
  };
  f.oninput = () => {
    $("bu-qty").value = $("bu-qty").value.replace(/\D/g, "");
    form = { ...form, qty: $("bu-qty").value, day: $("bu-day").value };
    sum();
  };
  f.onsubmit = (e) => {
    e.preventDefault();
    const btn = f.querySelector("[type=submit]");
    if (btn.disabled) return;
    $("bu-err").textContent = "";
    if (!book()) return void ($("bu-err").textContent = "Kitobni tanlang.");
    if (!Number(form.qty)) return void ($("bu-err").textContent = "Nechta olinganini yozing.");
    if (!form.day) return void ($("bu-err").textContent = "Sanani tanlang.");
    send(btn, "/api/reports/purchases", { bookId: form.bookId, qty: Number(form.qty), day: form.day, price: book().price });
  };
  sum();
}

/** Birinchi bosishda so'raydi, ikkinchisida bajaradi. */
export function twice(root, selector, run) {
  root.onclick = (e) => {
    const b = e.target.closest(selector);
    if (!b || b.disabled) return;
    if (b.dataset.sure) { delete b.dataset.sure; return void run(b); }
    const label = b.textContent;
    b.dataset.sure = "1";
    b.textContent = "Rostdanmi?";
    b.addEventListener("blur", () => { if (b.dataset.sure) { delete b.dataset.sure; b.textContent = label; } }, { once: true });
    b.focus();
  };
}
