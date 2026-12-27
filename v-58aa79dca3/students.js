import { ask } from "./net.js";
/** O'quvchilar, Aktiv qarzdorlar va Arxiv qarzdorlar: bitta jadval, uch xil ro'yxat. */
import { $, balanceHtml, dateOf, dmy, esc, matches, MONTHS, num, som, tel, team } from "./format.js";
import { icon, picker, telegram } from "./ui.js";

const ROWS = [10, 20, 50, 100];
let perPage = 10; // har doim 10 tadan boshlanadi; o'zgartirilsa, sahifa yangilanguncha turadi
const rowsPerPage = () => perPage;
const blank = () => ({ q: "", manager: "", kind: "", state: "", due: "", period: "", from: "", to: "", page: 1 });
// "Barcha" da eng tepada hali o'qimagan yangilar turadi (izohi ham, tranzaksiyasi ham yo'q), shuning uchun Aktiv'dan ochiladi.
const first = (k) => ({ ...blank(), ...(k === "oquvchilar" && { state: "active" }) });
const ui = { oquvchilar: first("oquvchilar"), faol: blank(), arxiv: blank() };
export const resetLists = () => { for (const k in ui) ui[k] = first(k); perPage = 10; shown.clear(); last = null; got = { period: "month", from: "", to: "" }; };

/** due: to'lov sanasi ("2026-12-24"); bo'sh bo'lsa hamma qarzdorlar. */
export const filterDue = (due) => { ui.faol = { ...blank(), due }; };

const shown = new Map(); // edu tizimdan sahifalab olingan o'quvchilar
export const shownStudent = (id) => shown.get(id);
export const keepShown = (students) => { for (const s of students) shown.set(s.id, s); };
/** Edu tizimga boradigan sana Toshkent yarim tuni, ya'ni UTC'da oldingi kun; edu shu UTC kunini solishtiradi. */
const eduDay = (date) => (date ? new Date(Date.parse(date + "T00:00:00Z") - 86_400_000).getUTCDate() : 0);
/**
 * Shu kuni to'lashi kerak bo'lgan aktiv qarzdorlar, edu tizimdagi "Qarzdor" + "To'lov sanasi" filtridek:
 * oyning kuni solishtiriladi, 27-noyabr belgilangan qarzdor 27-dekabrda ham chiqadi.
 */
export const owingOn = (db, day) => { const d = eduDay(day); return db.students.filter((s) => !s.archived && s.debt > 0 && (s.payDay ?? eduDay(s.payDate)) === d); };
let last = null; // "O'quvchilar" ning oxirgi natijasi
let request = 0;
let got = { period: "month", from: "", to: "" }; // "Arxivdan undirilgan pullar" davri

/* ---------- jadval ---------- */
export function phoneColor(db, s) {
  if (db.contactedSet.has(s.id)) return "green";
  return s.payDate ? (s.payDate < db.date ? "red" : "yellow") : "";
}
const LEGEND = `<div class="phone-legend"><span><i class="pl green"></i>Bugun bog'lanildi</span><span><i class="pl yellow"></i>To'lov sanasi belgilangan</span><span><i class="pl red"></i>To'lov sanasi o'tgan</span></div>`;
const status = (s) => (s.debt ? `<span class="kbadge k-debt">Qarzdor</span>` : s.credit ? `<span class="kbadge k-payment">Haqdor</span>` : `<span class="kbadge k-zero">Qarzi yo'q</span>`);
const SECTIONS = { active: ["Aktiv", "k-payment"], archive: ["Arxiv", "k-zero"], new: ["Yangi", "k-new"] };
const section = (s) => { const [t, c] = SECTIONS[s.section] ?? []; return t ? `<span class="kbadge ${c}">${t}</span>` : `<span class="muted">Belgilanmagan</span>`; };
/** Edu tizimdagidek: menejer alohida ustunda. */
const manager = ["Menejer", (s, db) => (!s.managerId ? "" : s.managerId === db.managerId ? `<span class="mgr-tag mine">Sizniki</span>` : esc(db.managers[s.managerId] ?? ""))];
const EXTRA = {
  oquvchilar: [["O'quvchi holati", section], manager, ["Guruhi", (s) => (s.section === "archive" ? "" : `<div class="grp-cell" title="${esc(s.groupName)}">${esc(s.groupName)}</div>`)], ["Qarz holati", status]],
  faol: [manager],
  arxiv: [manager, ["Arxivlangan", (s) => dmy(dateOf(s.archivedAt))]],
};
function table(db, key, rows, start, empty) {
  if (!rows.length) return `<div class="tbl-wrap"><div class="empty">${empty}</div></div>`;
  const extra = EXTRA[key];
  const fresh = Date.parse(db.date + "T00:00:00+05:00") - 6 * 86_400_000; // oxirgi 7 kunda qo'shilgan
  return `<div class="tbl-wrap"><table class="edu-tbl"><thead><tr><th scope="col" class="cb"><input type="checkbox" data-all aria-label="Hammasini tanlash"></th><th scope="col">№</th><th scope="col">O'quvchining ismi</th><th scope="col">Telefon raqam</th><th scope="col">Balans</th><th scope="col">To'lov sanasi</th>${extra.map(([h]) => `<th scope="col">${h}</th>`).join("")}<th scope="col"><span class="sr">Amallar</span></th></tr></thead><tbody>${rows.map((s, i) => `<tr data-student="${esc(s.id)}">
    <td class="cb"><input type="checkbox" data-pick="${esc(s.id)}" aria-label="${esc(s.name)}: tanlash"></td>
    <td class="muted">${start + i + 1}</td>
    <td><a href="#/oquvchi/${encodeURIComponent(s.id)}">${esc(s.name)}</a>${key === "oquvchilar" && s.createdAt > fresh ? ` <span class="new-tag">Yangi</span>` : ""}</td>
    <td>${s.phone ? `<span class="ph ${phoneColor(db, s)}" data-ph="${esc(s.id)}">${tel(s.phone)}</span>${telegram(s.phone, s.name)}` : ""}</td>
    <td>${balanceHtml(s)}</td>
    <td>${dmy(s.payDate)}</td>
    ${extra.map(([, f]) => `<td>${f(s, db)}</td>`).join("")}
    <td class="acts"><button type="button" data-history="${esc(s.id)}" title="Tranzaksiyalar tarixi" aria-label="${esc(s.name)}: tranzaksiyalar tarixi">${icon("history", 19)}</button><button type="button" data-comments="${esc(s.id)}" title="Izoh yozish" aria-label="${esc(s.name)}: izoh yozish">${icon("msg", 19)}</button></td></tr>`).join("")}</tbody></table></div>`;
}
function pager(total, page) {
  const size = rowsPerPage();
  const count = Math.max(1, Math.ceil(total / size));
  const from = Math.max(1, Math.min(page - 1, count - 2));
  const nums = Array.from({ length: Math.min(3, count) }, (_, i) => from + i);
  const b = (to, text, label, off) => `<button type="button" data-page="${to}" aria-label="${label}"${off ? " disabled" : ""}>${text}</button>`;
  return `<div class="pager2"><span class="muted">${total ? `${num((page - 1) * size + 1)}–${num(Math.min(total, page * size))} / ${num(total)}` : "0"}</span><div class="pg">
    <select class="input rows" data-rows aria-label="Sahifadagi qatorlar">${ROWS.map((n) => `<option value="${n}"${n === size ? " selected" : ""}>${n} qator</option>`).join("")}</select>
    ${b(1, "«", "Birinchi sahifa", page <= 1)}${b(page - 1, "‹", "Oldingi sahifa", page <= 1)}
    ${nums.map((n) => `<button type="button" data-page="${n}"${n === page ? ' class="on" aria-current="page"' : ""}>${n}</button>`).join("")}
    ${b(page + 1, "›", "Keyingi sahifa", page >= count)}${b(count, "»", "Oxirgi sahifa", page >= count)}</div></div>`;
}

/* ---------- filtrlar ---------- */
const managerItems = (db, key) => [...(db.managerId ? [["me", "Mening o'quvchilarim"]] : []), ...(key === "oquvchilar" ? [] : [["none", "Biriktirilmagan"]]), ...team(db)];
function toolbar(db, key, f) {
  const extra = key === "oquvchilar"
    ? `<select class="input" name="state" aria-label="Edu tizimdagi bo'lim">${[["active", "Aktiv"], ["archive", "Arxiv"], ["new", "Yangi"], ["", "Barcha bo'limlar"]].map(([v, t]) => `<option value="${v}"${v === f.state ? " selected" : ""}>${t}</option>`).join("")}</select><div class="seg" role="group" aria-label="Holati">${[["", "Hammasi"], ["debt", "Qarzdorlar"], ["credit", "Haqdorlar"]].map(([k, t]) => `<button type="button" data-kind="${k}"${f.kind === k ? ' class="on"' : ""} aria-pressed="${f.kind === k}">${t}</button>`).join("")}</div>`
    : key === "faol" ? `<div class="due"><label class="input tm"><span>To'lov sanasi</span><input type="date" name="due" value="${f.due}"><button type="button" data-nodue aria-label="To'lov sanasi: tozalash"${f.due ? "" : " hidden"}>✕</button></label><label class="chk"><input type="checkbox" role="switch" name="today"${f.due === db.date ? " checked" : ""}> Bugun to'lov qiladiganlar</label></div>` : `<span id="period-chip"></span>`;
  return `<form class="toolbar" id="lt-form"><input class="input search" name="q" type="search" placeholder="Ism yoki telefon bo'yicha qidirish" aria-label="Ism yoki telefon bo'yicha qidirish" value="${esc(f.q)}">
    ${key === "arxiv" ? "" : `<div class="ssel" id="lt-mgr"></div>`}${extra}</form>`;
}

/** Ro'yxatni chizadi. `source(f)` natijasi: {total, debt, credit, rows} yoki {error}. */
function mount(app, key, box, source, onDraw = () => {}) {
  const { db } = app;
  const f = ui[key];
  box.innerHTML = `${toolbar(db, key, f)}<div id="lt-body"></div>`;
  const body = $("lt-body");
  let bulkTo = ""; // belgilangan o'quvchilar biriktiriladigan menejer
  const paint = (d) => {
    if (!body.isConnected) return;
    body.removeAttribute("aria-busy");
    if (d.error) return void (body.innerHTML = `<div class="err" role="alert">${esc(d.error)}</div>`);
    const size = rowsPerPage();
    bulkTo = "";
    body.innerHTML = `<div class="list-top"><span><span class="lt-red">Qarzdor:</span> ${d.debt ? "-" : ""}${num(d.debt)} UZS</span>${key === "oquvchilar" ? `<span><span class="credit">Haqdor:</span> ${num(d.credit)} UZS</span>` : ""}<span class="bulk" id="lt-bulk" hidden><b id="lt-picked"></b><div class="ssel" id="lt-manager"></div><button class="btn pri sm" type="button" id="lt-assign" disabled>Saqlash</button></span><span class="lt-count">Umumiy soni: ${num(d.total)}</span></div><div class="err" id="lt-err" role="alert"></div>
      ${d.byPhone ? `<p class="muted" role="status">Shu raqam yozilgan hamma o'quvchi ko'rsatilyapti: aktiv ham, arxivdagi ham.</p>` : ""}${LEGEND}${table(db, key, d.rows, (f.page - 1) * size, f.q || f.manager || f.kind || f.state || f.due || f.period ? "Bu filtrga mos o'quvchi topilmadi." : key === "oquvchilar" ? "O'quvchi yo'q." : "Qarzdor o'quvchi yo'q.")}${pager(d.total, f.page)}`;
    picker($("lt-manager"), { label: "Menejerga biriktirish", all: "Menejerga biriktirish…", none: "Tanlanmagan", items: team(db), value: "", onPick: (v) => { bulkTo = v; $("lt-assign").disabled = !v; } });
  };
  const draw = async () => {
    onDraw(f);
    const d = source(f);
    if (!(d instanceof Promise)) {
      const count = Math.max(1, Math.ceil(d.total / rowsPerPage()));
      if (f.page > count) { f.page = count; return draw(); }
      return paint(d);
    }
    body.setAttribute("aria-busy", "true");
    if (!body.innerHTML) body.innerHTML = `<div class="tbl-wrap"><div class="empty" role="status">Yuklanmoqda…</div></div>`;
    const result = await d;
    if (result) paint(result);
  };
  let timer;
  const later = (ms) => { clearTimeout(timer); f.page = 1; timer = setTimeout(() => body.isConnected && draw(), ms); };
  const form = $("lt-form");
  form.onsubmit = (e) => { e.preventDefault(); later(0); };
  if ($("lt-mgr")) picker($("lt-mgr"), { label: "Menejer", all: "Barcha menejerlar", items: managerItems(db, key), value: f.manager, onPick: (v) => { f.manager = v; later(0); } });
  /** Sana, "bugun" belgisi va ✕ bir-biriga mos turadi. */
  const setDue = (day, typing) => {
    f.due = day;
    if (!typing) form.elements.due.value = day;
    form.elements.today.checked = day === db.date;
    form.querySelector("[data-nodue]").hidden = !day;
  };
  form.oninput = (e) => {
    const { name, value, checked } = e.target;
    if (name === "today") setDue(checked ? db.date : "");
    else if (name === "due") setDue(value, true);
    else f[name] = value;
    later(name === "q" && key === "oquvchilar" ? 400 : 0);
  };
  form.onclick = (e) => {
    if (e.target.closest("[data-nodue]")) { e.preventDefault(); setDue(""); return later(0); }
    const b = e.target.closest("[data-kind]");
    if (!b) return;
    f.kind = b.dataset.kind;
    for (const x of form.querySelectorAll("[data-kind]")) { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", x === b); }
    later(0);
  };
  /* Tanlov faqat ko'rinib turgan qatorlarga tegishli: sahifa yoki filtr almashsa, bekor bo'ladi. */
  const picks = () => [...body.querySelectorAll("[data-pick]")];
  const picked = () => picks().filter((x) => x.checked).map((x) => x.dataset.pick);
  const drawPicked = () => {
    const n = picked().length;
    $("lt-bulk").hidden = !n;
    $("lt-picked").textContent = `${n} ta tanlandi`;
    $("lt-assign").disabled = !bulkTo;
    const all = body.querySelector("[data-all]");
    all.checked = n === picks().length;
    all.indeterminate = n > 0 && !all.checked;
  };
  const assign = async () => {
    const btn = $("lt-assign"), managerId = bulkTo, ids = picked();
    if (btn.disabled || !managerId || !ids.length) return;
    const locked = [btn, ...$("lt-manager").querySelectorAll("input, button"), ...body.querySelectorAll(".cb input")];
    for (const x of locked) x.disabled = true;
    btn.textContent = "Saqlanmoqda…";
    let error = "";
    try {
      // Bittada 20 tadan yuboriladi: ko'p o'quvchi tanlansa ham javob vaqtida keladi.
      const r = { done: [], failed: [] };
      for (let i = 0; i < ids.length && !error; i += 20) {
        const res = await ask("/api/students/manager", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: ids.slice(i, i + 20), managerId }) });
        if (res.status === 401) return app.showLogin();
        const part = await res.json();
        if (!res.ok) error = part.error;
        else { r.done.push(...part.done); r.failed.push(...part.failed); }
      }
      for (const id of r.done) for (const s of [db.students.find((x) => x.id === id), db.newcomers.find((x) => x.id === id), shown.get(id)]) if (s) s.managerId = managerId;
      if (r.failed.length) error = `${r.failed.length} ta o'quvchi biriktirilmadi: ${r.failed.slice(0, 5).map((x) => `${x.name} (${x.error})`).join(", ")}${r.failed.length > 5 ? " va boshqalar" : ""}.${error ? ` ${error}` : ""}`;
    } catch {
      error = "Server bilan aloqa yo'q. Biriktirilgan-biriktirilmaganini bilish uchun sahifani yangilang.";
    }
    if (!btn.isConnected) return;
    await draw();
    if ($("lt-err")) $("lt-err").textContent = error;
  };
  body.onclick = (e) => {
    if (e.target.closest("#lt-assign")) return void assign();
    const history = e.target.closest("[data-history]");
    if (history) return void (location.hash = `#/oquvchi/${encodeURIComponent(history.dataset.history)}/tranzaksiyalar`);
    const row = e.target.closest("[data-student]");
    if (row && !e.target.closest("a, button, .cb") && !String(getSelection())) return void (location.hash = `#/oquvchi/${encodeURIComponent(row.dataset.student)}`);
    const b = e.target.closest("[data-page]");
    if (!b || b.disabled) return;
    f.page = Number(b.dataset.page);
    draw();
    box.scrollIntoView({ block: "start" });
  };
  body.onchange = (e) => {
    if ("all" in e.target.dataset) for (const x of picks()) x.checked = e.target.checked;
    if (e.target.closest(".cb, .bulk")) return drawPicked();
    if (!("rows" in e.target.dataset)) return;
    perPage = Number(e.target.value);
    f.page = 1;
    draw();
  };
  draw();
  return { redraw: () => { f.page = 1; draw(); } };
}

const byManager = (db, f) => (s) => !f.manager || (f.manager === "none" ? !s.managerId : s.managerId === (f.manager === "me" ? db.managerId : f.manager));
const summary = (rows, f) => ({ total: rows.length, debt: rows.reduce((n, s) => n + s.debt, 0), credit: 0, rows: rows.slice((f.page - 1) * rowsPerPage(), f.page * rowsPerPage()) });
const search = (f) => (s) => !f.q.trim() || matches(f.q, s.name, s.phone, ...s.phones.map((p) => p.phone));

/* ---------- sahifalar ---------- */
export function allPage(app, head) {
  const { db } = app;
  $("view").innerHTML = `${head("O'quvchilar", "Bazadagi barcha o'quvchilar — qarzdorlar ham, haqdorlar ham")}<div id="list"></div>`;
  mount(app, "oquvchilar", $("list"), async (f) => {
    const id = ++request;
    const q = new URLSearchParams({ page: f.page, rows: rowsPerPage(), q: f.q, manager: f.manager === "me" ? db.managerId : f.manager, kind: f.kind, state: f.state });
    try {
      const res = await ask(`/api/students?${q}`);
      if (id !== request) return null; // yangiroq so'rov ketgan
      if (res.status === 401) return void app.showLogin();
      const d = await res.json();
      if (id !== request) return null;
      if (!res.ok) return { error: d.error };
      Object.assign(db.managers, d.managers);
      for (const c of d.contacted) db.contactedSet.add(c);
      for (const s of d.students) shown.set(s.id, s);
      return (last = { ...d, rows: d.students });
    } catch {
      return id === request ? { error: "Server bilan aloqa yo'q." } : null;
    }
  });
}

export function activePage(app, head) {
  const { db } = app;
  const all = db.students.filter((s) => !s.archived && s.debt > 0).sort((a, b) => b.debt - a.debt);
  $("view").innerHTML = `${head("Aktiv qarzdorlar", "Qarzi bor o'quvchilar. To'lov sanasi tanlansa, shu kunga belgilangan qarzdorlar chiqadi")}<div id="list"></div>`;
  // Sana tanlansa ham faqat qarzdorlar: edu tizimda "Qarzdor" va "To'lov sanasi" filtrlari birga qo'yilganidek.
  const rows = (f) => (f.due ? owingOn(db, f.due).sort((a, b) => b.debt - a.debt) : all);
  mount(app, "faol", $("list"), (f) => summary(rows(f).filter((s) => byManager(db, f)(s) && search(f)(s)), f));
}

/** `date` dan shuncha oy yoki kun oldingi sana. */
export const back = (date, months, days = 0) => {
  const [y, m, d] = date.split("-").map(Number);
  const end = new Date(Date.UTC(y, m - months, 0)).getUTCDate(); // o'sha oyning oxirgi kuni
  return new Date(Date.UTC(y, m - 1 - months, Math.min(d, end) - days)).toISOString().slice(0, 10);
};
export function archivePage(app, head, waiting) {
  const { db } = app;
  if (!db.archive.ready) return void ($("view").innerHTML = `${head("Arxiv qarzdorlar")}<div class="card panel"><div class="empty" role="status" data-archive>${waiting}</div></div>`);
  const all = db.students.filter((s) => s.archived && s.debt > 0).map((s) => Object.assign(s, { day: dateOf(s.archivedAt) })).sort((a, b) => b.archivedAt - a.archivedAt);
  const f = ui.arxiv;
  const PERIODS = [["m5", "indigo", "Oxirgi 5 oyda", back(db.date, 5)], ["m1", "amber", "Oxirgi 1 oyda", back(db.date, 1)], ["w1", "green", "Oxirgi 1 haftada", back(db.date, 0, 7)], ["d0", "red", "Bugun", db.date]];
  const since = (from, to = "9999") => all.filter((s) => s.day && s.day >= from && s.day <= to);
  const debt = (rows) => rows.reduce((n, s) => n + s.debt, 0);
  const [y, m] = db.date.split("-").map(Number);
  const months = Array.from({ length: 5 }, (_, i) => new Date(Date.UTC(y, m - 5 + i, 1)).toISOString().slice(0, 7)).map((k) => ({ k, n: all.filter((s) => s.day.startsWith(k)).length }));
  const max = Math.max(1, ...months.map((x) => x.n));
  $("view").innerHTML = `
    <div class="hello card"><div><div class="hello-hi">Arxiv</div><h1>Arxiv qarzdorlar</h1><div class="sub">O'qishni to'xtatgan, lekin qarzi qolgan o'quvchilar</div></div></div>
    <section class="card panel mt"><div class="arch-head"><h3 class="ttl">${icon("archive")}Arxivga o'tgan qarzdorlar soni</h3>
      <div class="range-pick"><input class="input" type="date" id="ar-from" max="${db.date}" value="${f.from}" aria-label="Sanadan"><span class="muted">dan</span><input class="input" type="date" id="ar-to" max="${db.date}" value="${f.to}" aria-label="Sanagacha"><span class="muted">gacha</span></div></div>
      <div class="grid g4">${PERIODS.map(([k, color, title, from]) => {
        const rows = since(from);
        return `<button type="button" class="card kpi kpi-btn kpi-${color}" data-period="${k}"><div class="lb"><span class="kpi-ic">${icon("archive")}</span>${title}</div><div class="vl">${num(rows.length)}</div><div class="ft">Qarzi: <span class="mini-pill">${som(debt(rows))}</span></div></button>`;
      }).join("")}</div><div id="ar-range"></div></section>
    <section class="card panel mt" id="ar-got"></section>
    <section class="card panel mt"><h3 class="ttl">${icon("chart")}Oxirgi 5 oyda arxivga o'tgan qarzdorlar</h3>
      <div class="chart"><div class="gridlines"><i></i><i></i><i></i><i></i></div><div class="bars">${months.map((x) => `<div class="bar"><div class="n">${num(x.n)}</div><div class="col${x.n ? "" : " zero"}" data-h="${Math.round((x.n / max) * 125)}"></div><div class="m">${MONTHS[+x.k.slice(5) - 1]}</div></div>`).join("")}</div></div></section>
    <section class="card panel mt" id="ar-panel"><div class="arch-list-head"><button type="button" class="fs-btn" id="ar-fs" aria-label="To'liq ekran" title="To'liq ekran"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button><div class="ach" id="ar-ach"></div></div><div id="list"></div></section>`;
  for (const el of $("view").querySelectorAll("[data-h]")) el.style.height = `${Math.max(3, el.dataset.h)}px`;

  const range = () => (f.period === "range" ? [f.from || "0000", f.to || "9999"] : [PERIODS.find(([k]) => k === f.period)?.[3] ?? "", "9999"]);
  const inPeriod = (s) => { const [a, b] = range(); return !f.period || (s.day && s.day >= a && s.day <= b); };
  let rows = null;
  /** Ro'yxat ustida: tanlangan menejer (yoki hamma) undirgan pul va ulushi. */
  const achieved = () => {
    const mgr = f.manager === "me" ? db.managerId : f.manager;
    const mine = (rows ?? []).filter((r) => !mgr || r.managerId === mgr);
    const sum = (k) => mine.reduce((n, r) => n + r[k], 0);
    $("ar-ach").innerHTML = rows && mgr !== "none" ? `<div class="ach-box"><span>${mgr ? esc(db.managers[mgr] ?? "") : "Hamma menejerlar"} undirgan</span><b>${som(sum("sum"))}</b></div><div class="ach-box acc"><span>Ulushi</span><b>${som(sum("share"))}</b></div>` : "";
  };
  collected(app, $("ar-got"), (r) => { rows = r; achieved(); });
  const list = mount(app, "arxiv", $("list"), () => summary(all.filter((s) => inPeriod(s) && byManager(db, f)(s) && search(f)(s)), f), () => {
    for (const b of $("view").querySelectorAll("[data-period]")) { const on = b.dataset.period === f.period; b.classList.toggle("sel", on); b.setAttribute("aria-pressed", on); }
    achieved();
    const title = f.period === "range" ? `${f.from ? `${dmy(f.from)} dan` : ""} ${f.to ? `${dmy(f.to)} gacha` : ""}`.trim() : PERIODS.find(([k]) => k === f.period)?.[2];
    $("period-chip").innerHTML = title ? `<span class="filter-chip">${esc(title)}<button type="button" id="ar-clear" aria-label="Davrni bekor qilish">✕</button></span>` : "";
    const rows = f.period === "range" ? since(...range()) : [];
    $("ar-range").innerHTML = f.period === "range" ? `<div class="range-res"><span>${icon("calendar", 18)}${esc(title)}</span><span><b>${num(rows.length)}</b> qarzdor, ${som(debt(rows))}</span></div>` : "";
  });
  const pick = (period, scroll) => {
    f.period = period;
    if (period !== "range") $("ar-from").value = $("ar-to").value = f.from = f.to = "";
    list.redraw();
    if (scroll) $("ar-panel").scrollIntoView({ block: "start", behavior: "smooth" });
  };
  $("view").querySelector(".g4").onclick = (e) => {
    const b = e.target.closest("[data-period]");
    if (b) pick(f.period === b.dataset.period ? "" : b.dataset.period, f.period !== b.dataset.period);
  };
  $("ar-panel").addEventListener("click", (e) => { if (e.target.closest("#ar-clear")) pick(""); });
  $("ar-from").onchange = $("ar-to").onchange = () => {
    f.from = $("ar-from").value;
    f.to = $("ar-to").value;
    pick(f.from || f.to ? "range" : "");
  };
  $("ar-fs").onclick = () => {
    const on = $("ar-panel").classList.toggle("fs-panel");
    $("ar-fs").setAttribute("aria-label", on ? "To'liq ekrandan chiqish" : "To'liq ekran");
  };
}
/** "Arxivdan undirilgan pullar": davr, uchta ko'rsatkich va menejerlar jadvali. */
export function collected(app, box, onRows) {
  const { date } = app.db;
  const [y, m, d] = date.split("-").map(Number);
  const monday = back(date, 0, (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7);
  const PERIODS = [["day", "Bugun", date], ["week", "Shu hafta", monday], ["month", "Shu oy", `${date.slice(0, 7)}-01`], ["range", "Sana oralig'i"]];
  box.innerHTML = `<div class="arch-head"><h3 class="ttl">${icon("wallet")}Arxivdan undirilgan pullar</h3><div class="toolbar got-bar"><div class="seg" role="group" aria-label="Davr">${PERIODS.map(([k, t]) => `<button type="button" data-got="${k}">${t}</button>`).join("")}</div>
    <div class="range-pick" id="got-range"><input class="input" type="date" id="got-from" max="${date}" value="${got.from}" aria-label="Sanadan"><span class="muted">dan</span><input class="input" type="date" id="got-to" max="${date}" value="${got.to}" aria-label="Sanagacha"><span class="muted">gacha</span></div></div></div><div id="got-body"></div>`;
  const body = $("got-body");
  let turn = 0;
  const pct = (n) => `${String(n).replace(".", ",")}%`;
  const percent = (r) => (r.low === null ? "Belgilanmagan" : `${r.low === r.high ? pct(r.low) : `${pct(r.low)}–${pct(r.high)}`}${r.blank ? ` (${num(r.blank)} tasida belgilanmagan)` : ""}`);
  const draw = async () => {
    for (const b of box.querySelectorAll("[data-got]")) { const on = b.dataset.got === got.period; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); }
    $("got-range").hidden = got.period !== "range";
    const from = got.period === "range" ? got.from || "2020-01-01" : PERIODS.find(([k]) => k === got.period)[2];
    const to = got.period === "range" ? got.to || date : date;
    const id = ++turn;
    let r;
    try {
      const res = await ask(`/api/archive-payments?from=${from}&to=${to}`);
      if (res.status === 401) return app.showLogin();
      r = await res.json();
    } catch { r = { error: "Server bilan aloqa yo'q." }; }
    if (id !== turn || !body.isConnected) return;
    if (r.error) return void (body.innerHTML = `<div class="err" role="alert">${esc(r.error)}</div>`);
    onRows(r.rows);
    const sum = (k) => r.rows.reduce((n, x) => n + x[k], 0);
    body.innerHTML = `<div class="pur-stats"><div><span>Jami undirildi</span><b class="acc">${som(sum("sum"))}</b></div><div><span>Menejerlar ulushi jami</span><b>${som(sum("share"))}</b></div><div><span>To'lovlar soni</span><b>${num(sum("count"))}</b></div></div>
      <div class="tbl-wrap mt">${!r.rows.length ? `<div class="empty">Bu davrda arxivdagi o'quvchilardan tasdiqlangan to'lov yo'q.</div>` : `<table class="daily"><thead><tr>${["Menejer", "To'lovlar", "Undirilgan summa", "Foiz", "Menejer ulushi"].map((h) => `<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${r.rows.map((x) => `<tr${x.mine ? ' class="got-me"' : ""}><td>${esc(x.author)}${x.mine ? " (siz)" : ""}</td><td>${num(x.count)}</td><td>${som(x.sum)}</td><td>${percent(x)}</td><td>${som(x.share)}</td></tr>`).join("")}</tbody><tfoot><tr><td><b>Jami</b></td><td><b>${num(sum("count"))}</b></td><td><b>${som(sum("sum"))}</b></td><td></td><td><b>${som(sum("share"))}</b></td></tr></tfoot></table>`}</div>${r.waiting.count ? `<p class="got-wait">Hisobga qo'shilmagan: <b>${num(r.waiting.count)} ta, ${som(r.waiting.sum)}</b>. ${r.waiting.failed ? `Shundan ${num(r.waiting.failed)} tasini edu tizimda tekshirib bo'lmadi, keyinroq qayta oching.` : "Izohda yozilgan, lekin tranzaksiyada bunday to'lov yo'q."}</p>` : ""}<p class="muted">To'lov izohda ham, edu tranzaksiyasida ham bir xil summada bo'lsa hisoblanadi.</p>`;
  };
  box.querySelector(".seg").onclick = (e) => { const b = e.target.closest("[data-got]"); if (b) { got.period = b.dataset.got; draw(); } };
  $("got-from").onchange = $("got-to").onchange = () => { got.from = $("got-from").value; got.to = $("got-to").value; draw(); };
  draw();
}
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !e.defaultPrevented && !document.querySelector(".chat")) document.querySelector(".fs-panel")?.classList.remove("fs-panel");
}, true);
