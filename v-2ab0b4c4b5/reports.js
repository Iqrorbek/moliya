/** Hisobotlar: xodimlar ishi, kunlik qarz, arxivdan undirilgan pul, kitoblar. */
import { call } from "./compose.js";
import { $, dateTime, dmy, esc, num, som, tel } from "./format.js";
import { sized, twice } from "./home.js";
import { loadActivity, monthEnd, monthNav, PERIODS, periodStart, shiftMonth } from "./rating.js";
import { collected } from "./students.js";
import { call as dial, icon, picker } from "./ui.js";

const blank = () => ({ who: "", period: "day", day: "", card: "", debtMonth: "", bookMonth: "", bookDay: "", open: new Set() });
let ui = blank();
export const resetReports = () => { ui = blank(); };
const KIND = { contact: `<span class="kbadge k-contact">Izoh</span>`, payment: `<span class="kbadge k-payment">To'lov</span>`, book: `<span class="kbadge k-book">Kitob</span>` };
const METHOD = { cash: "Naqd", terminal: "Terminal" };
const student = (e) => `<a href="#/oquvchi/${encodeURIComponent(e.student_id)}">${esc(e.student || "O'quvchi")}</a>`;
const STEP = 50, SEEN = 5;

export function reportsPage(app, head) {
  const { date } = app.db;
  ui.debtMonth ||= date.slice(0, 7);
  ui.bookMonth ||= date.slice(0, 7);
  $("view").innerHTML = `${head("Hisobotlar")}<div class="toolbar" id="rp-bar"><div class="ssel" id="rp-who"></div><div class="seg" role="group" aria-label="Davr">${PERIODS.map(([k, t]) => `<button type="button" data-period="${k}">${t}</button>`).join("")}</div><input class="input day-pick" type="date" id="rp-day" max="${date}" aria-label="Kunni tanlash"></div>
    <div id="rp-work"><div class="card panel"><div class="empty" role="status">Yuklanmoqda…</div></div></div>
    <section class="card panel mt" id="rp-debt"></section><section class="card panel mt" id="rp-got"></section><section class="card panel mt" id="rp-books"></section><section class="card panel mt" id="rp-given"></section>`;
  let data = null, turn = 0;
  const show = () => work(app, $("rp-work"), data);
  const load = async () => {
    for (const b of $("rp-bar").querySelectorAll("[data-period]")) { const on = !ui.day && b.dataset.period === ui.period; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); }
    $("rp-day").value = ui.day;
    $("rp-day").classList.toggle("on", !!ui.day);
    const body = $("rp-work"), id = ++turn;
    const a = await loadActivity(app, body, ui.day || periodStart(ui.period, date), ui.day || date);
    if (!a || id !== turn || !body.isConnected) return;
    data = a;
    const sorted = [...a.staff].sort((x, y) => x.admin - y.admin || x.name.localeCompare(y.name));
    if (ui.who && !sorted.some((s) => s.key === ui.who)) ui.who = "";
    who(sorted.map((s) => [s.key, `${s.name}${s.admin ? " · admin" : ""}${s.key === a.me ? " (siz)" : ""}`]));
    show();
  };
  const who = (items) => picker($("rp-who"), { label: "Xodim", all: "Hammasi", items, value: ui.who, onPick: (v) => { ui.who = v; if (data) show(); } });
  who([]);
  $("rp-bar").onclick = (e) => { const b = e.target.closest("[data-period]"); if (b) { ui.period = b.dataset.period; ui.day = ""; load(); } };
  $("rp-day").onchange = (e) => { ui.day = e.target.value > date ? "" : e.target.value; load(); };
  load();
  debtDays(app);
  collected(app, $("rp-got"), () => {});
  bookTotals(app);
  givenDays(app);
}

/* ---------- xodimlar ishi ---------- */
function work(app, body, a) {
  const { db } = app;
  const names = new Map(a.staff.map((s) => [s.key, s.name]));
  const events = a.events.filter((e) => !ui.who || e.who === ui.who);
  const of = (kind) => events.filter((e) => e.kind === kind);
  const contacts = of("contact"), pays = of("payment"), books = of("book");
  const paid = pays.filter((e) => e.ok), waiting = pays.length - paid.length;
  const mark = (e) => (e.ok ? `<span class="kbadge k-payment">Tasdiqlangan</span>` : `<span class="kbadge k-book" title="Izohda yozilgan, lekin edu tranzaksiyasida bunday to'lov yo'q">Tasdiqlanmagan</span>`);
  const met = new Map(); // o'quvchi -> oxirgi izoh va izohlar soni
  for (const e of contacts) { const k = `${e.who}|${e.student_id}`; if (met.has(k)) met.get(k).n++; else met.set(k, { ...e, n: 1 }); }
  const debtors = db.students.filter((s) => !s.archived && s.debt > 0 && (!ui.who || s.managerId === ui.who)).sort((x, y) => y.debt - x.debt);
  const all = !ui.who;
  const who = ["Xodim", (e) => esc(names.get(e.who) ?? "")];
  const at = ["Vaqti", (e) => dateTime(e.at)], st = ["O'quvchi", student], text = ["Izoh", (e) => `<div class="rp-text">${esc(e.text)}</div>`];
  const LISTS = {
    "": ["Hamma yozuvlar", events, [at, ...(all ? [who] : []), st, ["Turi", (e) => KIND[e.kind]], ["Summa", (e) => (e.kind === "payment" ? `<b class="credit">${som(e.amount)}</b> ${mark(e)}` : "")], text], "Bu davrda hali yozuv yo'q."],
    contact: ["Bog'langan o'quvchilar", [...met.values()], [["Oxirgi vaqti", (e) => dateTime(e.at)], ...(all ? [who] : []), st, ["Izohlar soni", (e) => num(e.n)], ["Oxirgi izoh", text[1]]], "Bu davrda oddiy izoh yozilmagan."],
    payment: ["To'lov olib qolindi", pays, [at, ...(all ? [who] : []), st, ["Summa", (e) => `<b class="credit">${som(e.amount)}</b>`], ["To'lov turi", (e) => METHOD[e.method]], ["Holati", mark], text, ["Hisobotdan chiqarish", (e) => (e.mayRemove ? `<button class="btn sm danger" type="button" data-void="payment:${e.id}" aria-label="${esc(e.student)}: to'lovni hisobotdan chiqarish">✕</button>` : "")]], "Bu davrda to'lov yozilmagan."],
    book: ["Kitob berildi", books, [at, ...(all ? [who] : []), st, ["Kitob", (e) => esc(e.book)], ["Fani", (e) => esc(e.subject)], ["Hisobotdan chiqarish", (e) => (e.mayRemove ? `<button class="btn sm danger" type="button" data-void="book:${e.id}" aria-label="${esc(e.student)}: kitobni hisobotdan chiqarish">✕</button>` : "")]], "Bu davrda kitob berilmagan."],
    debt: ["Hali to'lamaganlar", debtors, [["O'quvchi", (s) => student({ student_id: s.id, student: s.name })], ...(all ? [["Xodim", (s) => esc(db.managers[s.managerId] ?? "Biriktirilmagan")]] : []), ["Telefon raqam", (s) => tel(s.phone) + dial(s.phone, s.name)], ["Qarzi", (s) => `<b class="debt">${som(s.debt)}</b>`], ["To'lov sanasi", (s) => dmy(s.payDate)]], "Qarzdor o'quvchi yo'q."],
  };
  const card = (k, color, ic, label, value, foot) => `<button type="button" class="card stat rep-card kpi-btn${ui.card === k ? " sel" : ""} kpi-${color}" data-card="${k}" aria-pressed="${ui.card === k}"><div class="lb"><span class="kpi-ic">${icon(ic)}</span>${label}</div><div class="vl">${value}</div><div class="ft">${foot}</div></button>`;
  const [title, rows, cols, empty] = LISTS[ui.card];
  body.innerHTML = `<div class="grid g4">
      ${card("contact", "indigo", "phone", "Bog'langan o'quvchilar", num(new Set(contacts.map((e) => e.student_id)).size), "Oddiy izoh yozilganlar")}
      ${card("payment", "green", "wallet", "To'lov olib qolindi", num(paid.length), `Jami: ${som(paid.reduce((n, e) => n + e.amount, 0))}${waiting ? ` · tasdiqlanmagan: ${num(waiting)} ta` : ""}`)}
      ${card("book", "amber", "book", "Kitob berildi", num(books.length), "Berilgan kitoblar")}
      ${card("debt", "red", "alert", "Hali to'lamaganlar", num(debtors.length), `Jami qarz: ${som(debtors.reduce((n, s) => n + s.debt, 0))}`)}</div>
    <section class="card panel mt"><h3 class="ttl">${icon(ui.card === "debt" ? "alert" : "msg")}${title}</h3><div class="err" id="rp-err" role="alert"></div><div id="rp-list"></div></section>`;
  const line = (r) => `<tr>${cols.map(([, f]) => `<td>${f(r) ?? ""}</td>`).join("")}</tr>`;
  $("rp-list").innerHTML = !rows.length ? `<div class="tbl-wrap"><div class="empty">${empty}</div></div>`
    : `<div class="tbl-wrap rp-scroll" tabindex="0" role="region" aria-label="${title}"><table><thead><tr>${cols.map(([h]) => `<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${rows.slice(0, STEP).map(line).join("")}</tbody></table></div>`;
  if (rows.length > SEEN) scrollRows($("rp-list").firstElementChild, rows, line);
  body.querySelector(".g4").onclick = (e) => {
    const k = e.target.closest("[data-card]")?.dataset.card;
    if (!k) return;
    ui.card = ui.card === k ? "" : k;
    work(app, body, a);
    body.querySelector(`[data-card=${k}]`).focus();
  };
  voids(app, $("rp-list"), $("rp-err"));
}
/** Jadvalda 5 ta qator ko'rinadi, qolgani ichida pastga surib ko'riladi. Pastga yetganda keyingi qatorlar qo'shiladi. */
function scrollRows(wrap, rows, line) {
  const table = wrap.firstElementChild, body = table.tBodies[0];
  let shown = Math.min(STEP, rows.length);
  // Izoh uzunligiga qarab qatorlar har xil baland, shuning uchun balandlik o'lchab qo'yiladi.
  const fit = () => { if (wrap.isConnected) wrap.style.maxHeight = `${Math.ceil(body.rows[SEEN].getBoundingClientRect().top - table.getBoundingClientRect().top + wrap.offsetHeight - wrap.clientHeight)}px`; };
  fit();
  new ResizeObserver(() => requestAnimationFrame(fit)).observe(table);
  wrap.onscroll = () => {
    if (shown >= rows.length || wrap.scrollTop + wrap.clientHeight < wrap.scrollHeight - 200) return;
    body.insertAdjacentHTML("beforeend", rows.slice(shown, shown + STEP).map(line).join(""));
    shown += STEP;
  };
}
/** Adashib yozilgan to'lov yoki kitobni ikki marta bosib hisobotdan chiqaradi. */
function voids(app, box, err) {
  twice(box, "[data-void]", async (b) => {
    const [kind, id] = b.dataset.void.split(":");
    b.disabled = true;
    const r = await call("/api/reports/void", { kind, id: Number(id) });
    if (r.status === 401) return app.showLogin();
    if (!box.isConnected) return;
    if (!r.ok) { b.disabled = false; b.textContent = "✕"; return void (err.textContent = r.body.error); }
    app.redraw();
  });
}

/* ---------- kunlik qarzdorlik ---------- */
async function debtDays(app) {
  const { date } = app.db, box = $("rp-debt"), month = ui.debtMonth;
  box.innerHTML = `<div class="books-head"><h3 class="ttl">${icon("trend")}Kunlik qarzdorlik</h3>${monthNav(month, date)}</div><div id="rp-days"><div class="empty" role="status">Yuklanmoqda…</div></div>`;
  box.onclick = (e) => { const m = e.target.closest("[data-month]"); if (m) { ui.debtMonth = shiftMonth(month, Number(m.dataset.month)); debtDays(app); } };
  const body = $("rp-days");
  const r = await call(`/api/reports/debt?month=${month}`);
  if (r.status === 401) return app.showLogin();
  if (!body.isConnected) return;
  if (!r.ok) return void (body.innerHTML = `<div class="err" role="alert">${esc(r.body.error)}</div>`);
  const { days } = r.body;
  if (!days.length) return void (body.innerHTML = `<div class="empty">Bu oy uchun saqlangan ma'lumot yo'q.</div>`);
  let prev = r.body.before?.debt ?? null;
  const rows = days.map((d) => { const x = { ...d, from: prev, diff: prev === null ? null : d.debt - prev }; prev = d.debt; return x; });
  const start = rows[0].from ?? rows[0].debt, end = rows.at(-1).debt, diff = end - start;
  const change = (n) => (n === null ? "—" : n < 0 ? `<span class="dd-down">▼ ${som(-n)}</span>` : n > 0 ? `<span class="dd-up">▲ ${som(n)}</span>` : "0");
  body.innerHTML = `<div class="pur-stats"><div><span>Boshlandi</span><b>${som(start)}</b></div><div><span>Yopildi</span><b>${som(end)}</b></div><div><span>${diff < 0 ? "Kamaydi" : diff > 0 ? "Ko'paydi" : "O'zgarmadi"}</span><b class="${diff < 0 ? "credit" : diff > 0 ? "debt" : ""}">${som(Math.abs(diff))}</b></div></div>
    <div class="tbl-wrap mt"><table class="daily"><thead><tr>${["Sana", "Kun boshida", "Kun oxirida", "O'zgarish", "Qarzdorlar"].map((h) => `<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${rows.reverse().map((d) => `<tr><td>${dmy(d.day)}${d.day === date ? ` <span class="muted">(hozircha)</span>` : ""}</td><td>${d.from === null ? "—" : som(d.from)}</td><td>${som(d.debt)}</td><td>${change(d.diff)}</td><td>${num(d.count)}</td></tr>`).join("")}</tbody></table></div><p class="muted">Dastur ochilmagan kunlar jadvalda bo'lmaydi.</p>`;
}

/* ---------- kitoblar: xarid va qoldiq ---------- */
async function bookTotals(app) {
  const box = $("rp-books");
  box.innerHTML = `<h3 class="ttl">${icon("layers")}Kitob xaridlari va xarajatlar</h3><div id="rb-body"><div class="empty" role="status">Yuklanmoqda…</div></div>`;
  const body = $("rb-body");
  const r = await call("/api/reports/books");
  if (r.status === 401) return app.showLogin();
  if (!body.isConnected) return;
  if (!r.ok) return void (body.innerHTML = `<div class="err" role="alert">${esc(r.body.error)}</div>`);
  const sum = (rows, k) => rows.reduce((n, x) => n + x[k], 0);
  const { rows } = r.body, left = (x) => x.qty - x.given;
  const subjects = [...new Set(rows.map((b) => b.subject))].map((s) => { const books = rows.filter((b) => b.subject === s); return { name: s, books, qty: sum(books, "qty"), cost: sum(books, "cost"), given: sum(books, "given") }; });
  const max = Math.max(1, ...subjects.map((s) => s.cost));
  const cells = (x) => `<td>${num(x.qty)}</td><td><div class="exp-bar"><div data-w="${(x.cost / max) * 55}"></div><b>${som(x.cost)}</b></div></td><td>${num(x.given)}</td><td><b class="${left(x) < 0 ? "debt" : ""}">${left(x) < 0 ? "-" : ""}${num(Math.abs(left(x)))}</b></td>`;
  const stat = (color, ic, label, value) => `<div class="card kpi kpi-${color}"><div class="lb"><span class="kpi-ic">${icon(ic)}</span>${label}</div><div class="vl">${value}</div></div>`;
  const total = { qty: sum(rows, "qty"), cost: sum(rows, "cost"), given: sum(rows, "given") };
  const draw = () => {
    body.innerHTML = `<div class="grid g4">${stat("red", "wallet", "Kitoblarga xarajat", som(total.cost))}${stat("indigo", "layers", "Sotib olingan", `${num(total.qty)} ta`)}${stat("amber", "book", "O'quvchilarga berilgan", `${num(total.given)} ta`)}${stat("green", "archive", "Omborda qoldi", `${left(total) < 0 ? "-" : ""}${num(Math.abs(left(total)))} ta`)}</div>
      <div class="tbl-wrap mt">${rows.some((x) => left(x) < 0) ? `<div class="grp-warn">Ba'zi kitoblar sotib olinganidan ko'p berilgan. Bosh sahifada ularning xaridini qo'shing.</div>` : ""}${!rows.length ? `<div class="empty">Kitoblar hali qo'shilmagan.</div>` : `<table><thead><tr>${["Fan", "Sotib olingan", "Xarajat", "Berilgan", "Qoldiq"].map((h) => `<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${subjects.map((s) => { const on = ui.open.has(s.name); return `<tr class="grp-row${on ? " open" : ""}"><td><button class="grp-btn" type="button" data-open="${esc(s.name)}" aria-expanded="${on}"><span class="chev"></span><b>${esc(s.name)}</b><span class="muted">${num(s.books.length)} ta kitob</span></button></td>${cells(s)}</tr>${on ? s.books.map((b) => `<tr class="grp-item"><td>${esc(b.name)}${b.deleted ? ` <span class="tag">O'chirilgan</span>` : ""}</td>${cells(b)}</tr>`).join("") : ""}`; }).join("")}<tr class="tot"><td><b>Jami</b></td><td><b>${num(total.qty)}</b></td><td><b>${som(total.cost)}</b></td><td><b>${num(total.given)}</b></td><td><b>${left(total) < 0 ? "-" : ""}${num(Math.abs(left(total)))}</b></td></tr></tbody></table>`}</div>`;
    sized(body);
  };
  body.onclick = (e) => {
    const s = e.target.closest(".grp-row")?.querySelector("[data-open]")?.dataset.open;
    if (!s) return;
    if (!ui.open.delete(s)) ui.open.add(s);
    draw();
    [...body.querySelectorAll("[data-open]")].find((b) => b.dataset.open === s).focus();
  };
  draw();
}

/* ---------- berilgan kitoblar, kunma-kun ---------- */
async function givenDays(app) {
  const { date } = app.db, box = $("rp-given"), month = ui.bookMonth;
  box.innerHTML = `<div class="books-head"><h3 class="ttl">${icon("chart")}Berilgan kitoblar statistikasi</h3>${monthNav(month, date)}</div><div id="rg-body"><div class="empty" role="status">Yuklanmoqda…</div></div>`;
  box.onclick = (e) => { const m = e.target.closest("[data-month]"); if (m) { ui.bookMonth = shiftMonth(month, Number(m.dataset.month)); ui.bookDay = ""; givenDays(app); } };
  const body = $("rg-body"), end = monthEnd(month);
  const a = await loadActivity(app, body, `${month}-01`, end > date ? date : end);
  if (!a || !body.isConnected) return;
  const books = a.events.filter((e) => e.kind === "book"), names = new Map(a.staff.map((s) => [s.key, s.name]));
  const days = Array.from({ length: Number(end.slice(8)) }, (_, i) => { const day = `${month}-${String(i + 1).padStart(2, "0")}`; return { day, rows: books.filter((e) => e.day === day) }; });
  const max = Math.max(1, ...days.map((d) => d.rows.length));
  const draw = () => {
    const sel = days.find((d) => d.day === ui.bookDay);
    body.innerHTML = `<p class="muted">Shu oyda jami: <b>${num(books.length)}</b> ta</p><div class="dchart">${days.map((d) => `<button type="button" class="dbar${d.day === date ? " today" : ""}${d === sel ? " sel" : ""}" data-bday="${d.day}"${d.day > date ? " disabled" : ""} aria-label="${dmy(d.day)}: ${d.rows.length} ta kitob"><span class="dv">${d.rows.length || ""}</span><span class="dcol${d.rows.length ? "" : " zero"}" data-h="${d.rows.length ? 8 + Math.round((d.rows.length / max) * 118) : 3}"></span><span class="dd">${+d.day.slice(8)}</span></button>`).join("")}</div>
      ${sel ? `<div class="day-box"><div class="day-sum"><b>${dmy(sel.day)}</b><span class="muted">${num(sel.rows.length)} ta kitob</span></div><div class="err" id="rg-err" role="alert"></div>${!sel.rows.length ? `<div class="empty">Bu kuni kitob berilmagan.</div>` : `<div class="tbl-wrap mt"><table><thead><tr>${["O'quvchi", "Kitob", "Fani", "Kim bergan"].map((h) => `<th scope="col">${h}</th>`).join("")}<th scope="col"><span class="sr">Hisobotdan chiqarish</span></th></tr></thead><tbody>${sel.rows.map((e) => `<tr><td>${student(e)}</td><td>${esc(e.book)}</td><td>${esc(e.subject)}</td><td>${esc(names.get(e.who) ?? "")}</td><td class="bk-acts">${e.mayRemove ? `<button class="btn sm danger" type="button" data-void="book:${e.id}" aria-label="${esc(e.student)}: kitobni hisobotdan chiqarish">✕</button>` : ""}</td></tr>`).join("")}</tbody></table></div>`}</div>` : `<p class="muted">Kunni bossangiz, kimga qaysi kitob berilgani chiqadi.</p>`}`;
    for (const el of body.querySelectorAll("[data-h]")) el.style.height = `${el.dataset.h}px`;
    if (sel) voids(app, body.querySelector(".day-box"), $("rg-err"));
    body.querySelector(".dchart").onclick = (e) => {
      const day = e.target.closest("[data-bday]")?.dataset.bday;
      if (!day) return;
      ui.bookDay = ui.bookDay === day ? "" : day;
      draw();
      body.querySelector(`[data-bday="${day}"]`).focus();
    };
  };
  draw();
}
