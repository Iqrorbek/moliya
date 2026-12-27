/** Reyting: podium, ballar jadvali va oy bo'yicha kunlik statistika. */
import { call } from "./compose.js";
import { $, dateTime, dmy, esc, MONTHS, num, som } from "./format.js";
import { rank } from "./score.js";
import { icon } from "./ui.js";

/** O'rin medali: 1 oltin, 2 kumush, 3 bronza. */
const medal = (place, size) => `<svg class="medal m${place}" width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true"><path class="rb" d="M13 3h9l5 15h-9zM35 3h-9l-5 15h9z"/><circle class="rim" cx="24" cy="30" r="15"/><circle class="in" cx="24" cy="30" r="11"/><path class="st" d="m24 22.5 2.3 4.7 5.2.8-3.8 3.6.9 5.2-4.6-2.5-4.6 2.5.9-5.2-3.8-3.6 5.2-.8z"/></svg>`;
const blank = () => ({ period: "month", day: "", month: "", sort: "place", desc: false });
let ui = blank();
export const resetRating = () => { ui = blank(); };

/** Bugun / shu hafta / shu oy boshlanishi. Hafta dushanbadan. */
export function periodStart(period, date) {
  if (period === "month") return `${date.slice(0, 7)}-01`;
  if (period !== "week") return date;
  const t = new Date(date + "T00:00:00Z");
  return new Date(t - ((t.getUTCDay() + 6) % 7) * 86_400_000).toISOString().slice(0, 10);
}
export const PERIODS = [["day", "Bugun"], ["week", "Shu hafta"], ["month", "Shu oy"]];
export const shiftMonth = (month, by) => { const [y, m] = month.split("-").map(Number); return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7); };
export const monthEnd = (month) => { const [y, m] = month.split("-").map(Number); return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10); };
export const monthName = (month) => `${MONTHS[+month.slice(5) - 1]} ${month.slice(0, 4)}`;
export const monthNav = (month, date) => `<div class="mnav"><button class="btn sm" type="button" data-month="-1" aria-label="Oldingi oy">‹</button><b>${monthName(month)}</b><button class="btn sm" type="button" data-month="1" aria-label="Keyingi oy"${month >= date.slice(0, 7) ? " disabled" : ""}>›</button></div>`;

/** Xodimlar yozuvlari. Kirish eskirgan yoki xato bo'lsa null, xato matni `box` da chiqadi. */
export async function loadActivity(app, box, from, to) {
  const r = await call(`/api/reports/activity?from=${from}&to=${to}`);
  if (r.status === 401) { app.showLogin(); return null; }
  if (!box.isConnected) return null;
  if (!r.ok) { box.innerHTML = `<div class="err" role="alert">${esc(r.body.error)}</div>`; return null; }
  return r.body;
}
/** Faqat shu dasturdan foydalanadiganlar: kirgan yoki yozuv qilgan. Adminlar faqat yozuv qilgan bo'lsa ko'rinadi. */
const players = (a) => { const busy = new Set(a.events.map((e) => e.who)); return a.staff.filter((s) => busy.has(s.key) || (s.user && !s.admin)); };

export function ratingPage(app, head) {
  const { date } = app.db;
  ui.month ||= date.slice(0, 7);
  $("view").innerHTML = `${head("Reyting", "Qaysi menejer oldinda ketyapti")}<div class="toolbar" id="rt-bar"><div class="seg" role="group" aria-label="Davr">${PERIODS.map(([k, t]) => `<button type="button" data-period="${k}">${t}</button>`).join("")}</div><input class="input day-pick" type="date" id="rt-day" max="${date}" aria-label="Kunni tanlash"></div>
    <div id="rt-body"><div class="card panel"><div class="empty" role="status">Yuklanmoqda…</div></div></div><section class="card panel mt" id="rt-daily"></section>`;
  let turn = 0;
  const draw = async () => {
    for (const b of $("rt-bar").querySelectorAll("[data-period]")) { const on = !ui.day && b.dataset.period === ui.period; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); }
    $("rt-day").value = ui.day;
    $("rt-day").classList.toggle("on", !!ui.day);
    for (const tr of $("rt-daily").querySelectorAll("[data-day]")) tr.classList.toggle("seld", tr.dataset.day === ui.day);
    const body = $("rt-body"), id = ++turn;
    const a = await loadActivity(app, body, ui.day || periodStart(ui.period, date), ui.day || date);
    if (a && id === turn && body.isConnected) table(app, body, a);
  };
  $("rt-bar").onclick = (e) => { const b = e.target.closest("[data-period]"); if (b) { ui.period = b.dataset.period; ui.day = ""; draw(); } };
  $("rt-day").onchange = (e) => { ui.day = e.target.value > date ? "" : e.target.value; draw(); };
  draw();
  daily(app, (day) => { ui.day = ui.day === day ? "" : day; draw(); $("view").scrollIntoView({ block: "start", behavior: "smooth" }); });
}

/** Reytingdagi son bosilganda chiqadigan o'quvchilar: nomi, yozuvlarni tanlash, ustunlar. */
const TEXT = (e) => `<div class="rp-text">${esc(e.text)}</div>`;
const LISTS = {
  pays: ["to'lov qilgan o'quvchilar", (ev) => ev.filter((e) => e.kind === "payment" && e.ok), [["Summa", (e) => `<b class="credit">${som(e.amount)}</b>`], ["To'lov turi", (e) => (e.method === "cash" ? "Naqd" : "Terminal")], ["Vaqti", (e) => dateTime(e.at)]]],
  met: ["bog'langan o'quvchilar", (ev) => {
    const by = new Map(); // o'quvchi -> oxirgi izohi va izohlar soni
    for (const e of ev) if (e.kind === "contact") { const m = by.get(e.student_id); if (m) m.n++; else by.set(e.student_id, { ...e, n: 1 }); }
    return [...by.values()];
  }, [["Izohlar soni", (e) => num(e.n)], ["Oxirgi izoh", TEXT], ["Vaqti", (e) => dateTime(e.at)]]],
  books: ["kitob olgan o'quvchilar", (ev) => ev.filter((e) => e.kind === "book"), [["Kitob", (e) => esc(e.book)], ["Fani", (e) => esc(e.subject)], ["Vaqti", (e) => dateTime(e.at)]]],
};
function table(app, body, a) {
  const rows = rank(players(a), a.events);
  const title = ui.day ? dmy(ui.day) : PERIODS.find(([k]) => k === ui.period)[1];
  const winners = rows.filter((r) => r.score > 0);
  const best = (k) => winners.filter((r) => r[k] > 0).sort((x, y) => y[k] - x[k])[0];
  const lead = (color, ic, label, r, value) => `<div class="card kpi kpi-${color}"><div class="lb"><span class="kpi-ic">${icon(ic)}</span>${label}</div><div class="lead">${r ? `<div class="who">${esc(r.name)}</div><div class="big">${value(r)}</div>` : `<div class="who muted">Hali yo'q</div>`}</div></div>`;
  const COLS = [["place", "#"], ["name", "Menejer"], ["score", "Ball"], ["pays", "To'lovlar soni"], ["met", "Bog'langan"], ["books", "Kitoblar"]];
  body.innerHTML = `<div class="chess-pod"><div class="cp-title">Davr: <b>${title}</b></div>${!winners.length ? `<div class="empty">Bu davrda hali natija yo'q.</div>` : `<div class="cp-stage">${[2, 1, 3].map((p) => {
      const r = winners[p - 1];
      return r ? `<div class="cp-col p${p}"><div class="cp-piece">${medal(p, 60)}</div><div class="cp-rank">${p}-o'rin</div><div class="cp-name" title="${esc(r.name)}">${esc(r.name)}</div><div class="cp-val">${num(r.score)} ball</div><div class="cp-bar" data-h="${46 + Math.round((r.score / winners[0].score) * 104)}">${p}</div></div>` : "";
    }).join("")}</div>`}</div>
    <div class="grid g3 mt">${lead("amber", "trophy", "Umumiy natija bo'yicha 1-o'rin", winners[0], (r) => `${num(r.score)} ball`)}${lead("green", "wallet", "Eng ko'p tushum", best("sum"), (r) => som(r.sum))}${lead("indigo", "phone", "Eng ko'p bog'langan", best("met"), (r) => `${num(r.met)} o'quvchi`)}</div>
    <div class="tbl-wrap mt" id="rt-table"></div><div id="rt-list"></div><p class="muted">Ball (100 dan): tushum 50, bog'langan o'quvchilar 30, kitoblar 20. Faqat shu dasturda yozilganlar hisoblanadi; to'lov edu tranzaksiyasida ham bo'lsa sanaladi.</p>`;
  for (const el of body.querySelectorAll("[data-h]")) el.style.height = `${el.dataset.h}px`;
  const box = $("rt-table");
  const draw = () => {
    const by = ui.sort, dir = ui.desc ? -1 : 1;
    const list = [...rows].sort((x, y) => dir * (by === "name" ? x.name.localeCompare(y.name) : x[by] - y[by]) || x.place - y.place);
    box.innerHTML = `<table><thead><tr>${COLS.map(([k, t]) => `<th scope="col"${k === by ? ` aria-sort="${ui.desc ? "descending" : "ascending"}"` : ""}><button class="th-sort" type="button" data-sort="${k}">${t}${k === by ? (ui.desc ? " ▼" : " ▲") : ""}</button></th>`).join("")}</tr></thead><tbody>${list.map((r) => `<tr${r.key === a.me ? ' class="got-me"' : ""}><td><span class="rank r${r.score ? r.place : 0}">${r.place}</span></td><td>${esc(r.name)}${r.key === a.me ? " (siz)" : ""}${r.score && r.place <= 3 ? `<span class="piece-sm">${medal(r.place, 22)}</span>` : ""}</td><td><span class="score-pill">${num(r.score)}</span></td>${["pays", "met", "books"].map((k) => `<td>${r[k] ? `<button class="lnk cnt" type="button" data-show="${k}" data-who="${esc(r.key)}" aria-label="${esc(r.name)}, ${LISTS[k][0]}: ${num(r[k])}">${num(r[k])}</button>` : 0}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  };
  let open = ""; // ochiq ro'yxat: ustun va xodim
  const showList = (kind, key) => {
    open = open === `${kind} ${key}` ? "" : `${kind} ${key}`;
    const el = $("rt-list");
    if (!open) return void (el.innerHTML = "");
    const [name, pick, cols] = LISTS[kind], list = pick(a.events.filter((e) => e.who === key));
    el.innerHTML = `<section class="card panel mt"><div class="books-head"><h3 class="ttl">${icon("users")}${esc(rows.find((r) => r.key === key).name)}: ${name}</h3><button class="btn sm" type="button" aria-label="Ro'yxatni yopish">✕</button></div>
      <div class="tbl-wrap"><table><thead><tr>${["№", "O'quvchi", ...cols.map(([h]) => h)].map((h) => `<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${list.map((e, n) => `<tr><td class="muted">${n + 1}</td><td><a href="#/oquvchi/${encodeURIComponent(e.student_id)}">${esc(e.student || "O'quvchi")}</a></td>${cols.map(([, f]) => `<td>${f(e)}</td>`).join("")}</tr>`).join("")}</tbody></table></div></section>`;
    el.querySelector("button").onclick = () => showList(kind, key);
    el.scrollIntoView({ block: "nearest", behavior: "smooth" });
  };
  box.onclick = (e) => {
    const c = e.target.closest("[data-show]");
    if (c) return showList(c.dataset.show, c.dataset.who);
    const k = e.target.closest("[data-sort]")?.dataset.sort;
    if (!k) return;
    ui.desc = k === ui.sort ? !ui.desc : !(k === "place" || k === "name");
    ui.sort = k;
    draw();
    box.querySelector(`[data-sort=${k}]`).focus();
  };
  draw();
}

/** Oy bo'yicha har kuni kim oldinda bo'lgani. */
async function daily(app, onDay) {
  const { date } = app.db, box = $("rt-daily"), month = ui.month;
  box.innerHTML = `<div class="books-head"><h3 class="ttl">${icon("calendar")}Kunlik statistika</h3>${monthNav(month, date)}</div><div id="rt-days"><div class="empty" role="status">Yuklanmoqda…</div></div>`;
  box.onclick = (e) => {
    const m = e.target.closest("[data-month]"), d = e.target.closest("[data-day]");
    if (m) { ui.month = shiftMonth(month, Number(m.dataset.month)); daily(app, onDay); } else if (d) onDay(d.dataset.day);
  };
  const body = $("rt-days"), end = monthEnd(month);
  const a = await loadActivity(app, body, `${month}-01`, end > date ? date : end);
  if (!a || !body.isConnected) return;
  if (!a.events.length) return void (body.innerHTML = `<div class="empty">Bu oyda hali yozuv yo'q.</div>`);
  const days = [...new Set(a.events.map((e) => e.day))].sort().reverse();
  const people = players(a);
  const byDay = days.map((day) => ({ day, rows: new Map(rank(people, a.events.filter((e) => e.day === day)).map((r) => [r.key, r])) }));
  const wins = new Map();
  for (const d of byDay) { d.best = Math.max(...[...d.rows.values()].map((r) => r.score)); for (const r of d.rows.values()) if (r.score > 0 && r.score === d.best) wins.set(r.key, (wins.get(r.key) ?? 0) + 1); }
  const active = new Set(a.events.map((e) => e.who));
  const cols = people.filter((p) => active.has(p.key)).sort((x, y) => (wins.get(y.key) ?? 0) - (wins.get(x.key) ?? 0) || x.name.localeCompare(y.name));
  const most = Math.max(...wins.values());
  body.innerHTML = `<div class="wins">${cols.map((p) => `<span class="win${wins.get(p.key) === most ? " top" : ""}">${wins.get(p.key) === most ? `${medal(1, 18)} ` : ""}${esc(p.name)}: <b>${num(wins.get(p.key) ?? 0)}</b> kun</span>`).join("")}</div>
    <div class="tbl-wrap"><table class="daily"><thead><tr><th scope="col">Sana</th>${cols.map((p) => `<th scope="col">${esc(p.name)}</th>`).join("")}</tr></thead><tbody>${byDay.map((d) => `<tr class="click${d.day === ui.day ? " seld" : ""}" data-day="${d.day}"><td><button class="lnk" type="button">${dmy(d.day)}</button></td>${cols.map((p) => { const r = d.rows.get(p.key), top = r.score > 0 && r.score === d.best; return `<td${top ? ' class="lead-cell"' : ""}>${top ? `${medal(1, 18)} ` : ""}${r.score ? `${num(r.score)} ball` : "—"}</td>`; }).join("")}</tr>`).join("")}</tbody></table></div><p class="muted">Kun bosilsa, yuqoridagi reyting shu kunni ko'rsatadi.</p>`;
}
