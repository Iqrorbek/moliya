import { ask } from "./net.js";
/** O'quvchi sahifasi: Tahrirlash, Izohlar, Tranzaksiyalar tarixi, Guruhlar. */
import { bookButton, composerHtml, createComposer, paymentParts, unsaved } from "./compose.js";
import { $, balanceHtml, dateOf, dateTime, dmy, esc, MONTHS, num, som, tel, telText } from "./format.js";
import { back as before, financiers } from "./students.js";
import { icon, parents, picker, telegram } from "./ui.js";

const TABS = [["", "Tahrirlash"], ["izohlar", "Izohlar"], ["tranzaksiyalar", "Tranzaksiyalar tarixi"], ["guruhlar", "Guruhlar"]];
const STATES = { active: "Aktiv", archive: "Arxiv", "pro-archive": "Arxiv", new: "Yangi", graduated: "Bitirgan" };
/** Edu tizimdagi holat; u yerda yozilmagan bo'lsa bo'sh. */
const stateOf = ({ state, student }, db) => STATES[state] ?? (student.archived ? "Arxiv" : db.students.some((x) => x.id === student.id && !x.archived) ? "Aktiv" : "");
const COUNTS = ["5", "10", "15", "20", "all"];
const drafts = new Map(); // sahifadan chiqilsa ham yozilayotgan izoh yo'qolmaydi
export const studentDraft = () => unsaved(drafts);
export const resetStudent = () => { drafts.clear(); page = null; };
let page = null; // ochiq sahifa: { id, card, comments, unsent, tx }

/** Javob: { ok, body }. Kirish eskirgan bo'lsa null. */
async function api(app, url, data) {
  try {
    const res = await ask(url, data && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
    if (res.status === 401) { app.showLogin(); return null; }
    const body = await res.json();
    return { ok: res.ok, body };
  } catch {
    return { ok: false, body: { error: data ? "Server bilan aloqa yo'q. Saqlanmagan bo'lishi mumkin." : "Server bilan aloqa yo'q." } };
  }
}

/** Tugmani ish tugaguncha o'chirib turadi. */
async function busy(btn, run) {
  const label = btn.textContent;
  btn.disabled = true;
  btn.textContent = "Saqlanmoqda…";
  try { return await run(); } finally { btn.disabled = false; btn.textContent = label; }
}

export async function studentPage(app, id, tab) {
  const p = page?.id === id && page.db === app.db ? page : (page = { id, db: app.db, app });
  p.tab = TABS.some(([k]) => k === tab) ? tab : "";
  if (p.card) return draw(p);
  $("view").innerHTML = `<div class="card panel"><div class="empty" role="status">Yuklanmoqda…</div></div>`;
  const r = await api(app, `/api/student/${encodeURIComponent(id)}`);
  if (!r || page !== p || !open(p)) return;
  if (!r.ok) return void ($("view").innerHTML = `<div class="card panel"><div class="err" role="alert">${esc(r.body.error)}</div></div>`);
  setCard(p, r.body.card);
  if (r.body.contacted) app.db.contactedSet.add(id);
  draw(p);
  loadComments(p);
  loadDebts(p);
}
const open = (p) => page === p && location.hash.startsWith(`#/oquvchi/${encodeURIComponent(p.id)}`);

/** Kartani saqlaydi va ro'yxatlardagi shu o'quvchini ham yangilaydi. */
function setCard(p, card) {
  p.card = card;
  p.app.update(card.student);
  if (card.student.managerId) p.db.managers[card.student.managerId] ??= card.managerName;
}

function draw(p) {
  const { card } = p, s = card.student;
  if (s.archived && p.tab === "guruhlar") p.tab = ""; // arxivdagining guruhi ko'rsatilmaydi
  const initials = [card.lastName, card.firstName].map((x) => [...x][0] ?? "").join("").toUpperCase();
  $("view").innerHTML = `<div class="card stu-head"><div class="stu-top"><div class="stu-avatar" aria-hidden="true">${esc(initials)}</div>
      <div class="stu-id"><h1>${esc(s.name)}</h1><div class="stu-nums">${s.phone ? `<span>${tel(s.phone)}${telegram(s.phone, s.name)}</span>` : ""}${parents(s).map((x) => `<span><i>${esc(x.who)}</i>${tel(x.phone)}${telegram(x.phone, `${s.name}, ${x.who}`)}</span>`).join("")}</div></div>
      ${coverage(card, p.db.date)}
      <div class="stu-money"><div class="stu-chips" id="st-chips"></div><div id="st-debts"></div></div></div>
    <div class="stu-tabs">${TABS.filter(([k]) => k !== "guruhlar" || !s.archived).map(([k, t]) => `<button type="button" data-tab="${k}"${k === p.tab ? ' class="on" aria-current="page"' : ""}>${t}${k === "izohlar" ? ` <span class="tcount" id="st-count"></span>` : ""}</button>`).join("")}</div></div>
    <section class="card panel mt" id="st-body"></section>`;
  $("view").querySelector(".stu-tabs").onclick = (e) => {
    const b = e.target.closest("[data-tab]");
    // Bo'lim almashishi tarixga yozilmaydi: orqaga tugmasi bir bosishda o'quvchidan chiqaradi.
    if (b) location.replace(`#/oquvchi/${encodeURIComponent(p.id)}${b.dataset.tab ? `/${b.dataset.tab}` : ""}`);
  };
  drawChips(p);
  drawDebts(p);
  count(p);
  ({ "": editTab, izohlar: commentsTab, tranzaksiyalar: txTab, guruhlar: groupsTab })[p.tab](p);
}
/** Balans amal qilish muddati, edu tizimdagidek: shu oydagi dars kunlari, balans yetadigani yashil, yetmaydigani qizil. */
function coverage(card, today) {
  if (!card.coverage) return "";
  const days = card.coverage.filter((x) => x.date.slice(0, 7) === today.slice(0, 7)).sort((a, b) => a.date.localeCompare(b.date));
  return `<div class="stu-cover"><div class="cov-top"><b>Balans amal qilish muddati</b><span class="cov-month">${MONTHS[today.slice(5, 7) - 1]} ${today.slice(0, 4)}</span></div>${!days.length ? `<div class="muted">Bu oy uchun dars kuni yo'q</div>`
    : `<ul class="cov-days">${days.map((x) => { const t = x.covered ? "balans yetadi" : "balans yetmaydi"; return `<li${x.covered ? "" : ` class="cov-no"`} title="${dmy(x.date)}: ${t}">${+x.date.slice(8)}<span class="sr">, ${t}</span></li>`; }).join("")}</ul>`}</div>`;
}
function drawChips(p) {
  const { student: s, left } = p.card;
  // Edu tizimdagi hisob: oy oxirigacha qolgan darslar narxidan balans ayiriladi. Edu narx bermasa (arxivda), faqat qarz.
  const must = left ? Math.max(0, left.price - (s.credit - s.debt)) : s.debt;
  $("st-chips").innerHTML = `${left ? `<span class="schip">Qolgan darslar soni: <b>${num(left.lessons)}</b></span>` : ""}<span class="schip${s.debt ? " bad" : ""}">To'lanish kerak: <b>${som(must)}</b></span><span class="schip">Balans: <b>${balanceHtml(s)}</b></span>`;
}
/** O'tgan oylardan qolgan qarz, edu tizimdagidek: har bir qarzi bor oy alohida kartochkada. */
async function loadDebts(p) {
  const r = await api(p.app, `/api/student/${encodeURIComponent(p.id)}/debts`);
  if (!r) return;
  p.debts = r.ok ? r.body.debts : null;
  if (open(p)) drawDebts(p);
}
function drawDebts(p) {
  const el = $("st-debts");
  if (!el || p.debts === undefined) return;
  el.innerHTML = p.debts === null ? `<p class="muted" role="status">Oylik qarzlarni edu tizimdan olib bo'lmadi.</p>`
    : p.debts.length ? `<ul class="mdebts" aria-label="Oylar bo'yicha qarz">${p.debts.map((x) => `<li><span>${dmy(x.month)}</span><b>${num(x.debt)} UZS</b></li>`).join("")}</ul>` : "";
}
function count(p) {
  const el = $("st-count");
  if (!el) return;
  el.hidden = !p.comments;
  if (p.comments) el.textContent = num(p.comments.length + p.unsent.length + p.payments.length);
}

/* ---------- Tahrirlash ---------- */
const digits = (v) => v.replace(/\D/g, "").replace(/^998(?=\d{9}$)/, "");
function editTab(p, message = "") {
  const { card, db } = p, s = card.student;
  const field = (name, label, value, type = "text", extra = "") =>
    `<div class="field"><label for="ed-${name}">${label}</label><input class="input" id="ed-${name}" name="${name}" type="${type}" value="${esc(value)}" ${extra}></div>`;
  const phones = { father: card.father, mother: card.mother };
  const WHO = { father: "Otasi", mother: "Onasi" }, names = { father: card.fatherName, mother: card.motherName };
  const state = stateOf(card, db);
  $("st-body").innerHTML = `<form id="ed-form" novalidate><div class="sgrid">
      ${field("firstName", "Ism", card.firstName, "text", 'maxlength="100" required')}
      ${field("lastName", "Familiya", card.lastName, "text", 'maxlength="100"')}
      ${field("phone", "Telefon raqam", telText(s.phone), "tel", "required")}
      ${field("birthdate", "Tug'ilgan sana", card.birthdate, "date", `max="${db.date}"`)}
      ${field("payDate", "O'quvchining pul to'lash sanasi", s.payDate, "date")}</div>
    <h3 class="sub-h">Ota-onasi</h3><div id="ed-phones"></div>
    <button class="btn sm" type="button" id="ed-add">+ Raqam qo'shish</button>
    <div class="err" id="ed-err" role="alert"></div><div class="ok-msg" id="ed-ok" role="status">${esc(message)}</div>
    <div class="mt"><button class="btn pri" type="submit">Saqlash</button></div></form>
    <form class="stu-admin" id="ed-financier"><div class="field"><label for="ed-fin${s.financier ? "" : "-in"}">Biriktirilgan moliyachi</label>${s.financier ? `<input class="input" id="ed-fin" value="${esc(s.financier)}" disabled>` : `<div class="ssel" id="ed-fin"></div>`}</div>
      <div class="field"><label for="ed-state">Holati</label><output class="input stu-state${{ Aktiv: " good", Arxiv: " warn" }[state] ?? ""}" id="ed-state">${state || "Edu tizimda belgilanmagan"}</output></div>
      ${s.financier ? "" : `<button class="btn" type="submit">Moliyachini saqlash</button>`}</form><div class="err" id="ed-merr" role="alert"></div>`;
  const form = $("ed-form");
  const shown = () => Object.keys(WHO).filter((k) => phones[k] !== "" || names[k]);
  const drawPhones = (focus) => {
    const keys = shown();
    // Ism edu tizimda yozilgan bo'lsagina chiqadi va faqat o'qiladi; raqami yo'q bo'lsa ham ko'rinadi.
    $("ed-phones").innerHTML = keys.map((k) => `<div class="sgrid">${names[k] ? field(`${k}Name`, `${WHO[k]}ning ismi`, names[k], "text", "disabled") : ""}${field(k, `${WHO[k]}ning raqami`, telText(phones[k]), "tel").replace("</label>", () => `</label>${telegram(card[k], WHO[k])}`)}</div>`).join("");
    $("ed-add").hidden = keys.length === 2;
    if (focus) $(`ed-${focus}`).focus();
  };
  drawPhones();
  $("ed-add").onclick = () => {
    const k = Object.keys(WHO).find((x) => !shown().includes(x));
    for (const x of Object.keys(WHO)) if ($(`ed-${x}`)) phones[x] = $(`ed-${x}`).value || " ";
    phones[k] = " ";
    drawPhones(k);
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    $("ed-err").textContent = $("ed-ok").textContent = "";
    const old = { firstName: card.firstName, lastName: card.lastName, phone: s.phone, birthdate: card.birthdate, payDate: s.payDate, father: card.father, mother: card.mother };
    const changes = {};
    for (const k of Object.keys(old)) {
      const input = $(`ed-${k}`);
      if (!input) continue;
      if (input.validity.badInput) return void ($("ed-err").textContent = "Sanani to'liq kiriting.");
      const v = input.value.trim();
      if (input.type === "tel" ? digits(v) !== digits(old[k]) : v !== old[k]) changes[k] = v;
    }
    if (!Object.keys(changes).length) return void ($("ed-err").textContent = "Hech narsa o'zgartirilmadi.");
    const r = await busy(form.querySelector("[type=submit]"), () => api(p.app, `/api/student/${encodeURIComponent(p.id)}`, changes));
    if (!r) return;
    if (r.ok) setCard(p, r.body.card);
    if (!open(p) || p.tab !== "" || !form.isConnected) return;
    if (!r.ok) return void ($("ed-err").textContent = r.body.error);
    draw(p);
    if (r.body.warning) $("ed-err").textContent = r.body.warning;
    else $("ed-ok").textContent = "Saqlandi ✓";
  };
  let financier = "";
  if (!s.financier) picker($("ed-fin"), { label: "Biriktirilgan moliyachi", all: "Moliyachini tanlang", none: "Biriktirilmagan", items: financiers(db), value: "", onPick: (v) => { financier = v; } });
  $("ed-financier").onsubmit = async (e) => {
    e.preventDefault();
    if (s.financier) return; // biriktirilgan moliyachi o'zgarmaydi
    $("ed-merr").textContent = "";
    if (!financier) return void ($("ed-merr").textContent = "Moliyachini tanlang.");
    const r = await busy(e.target.querySelector("button"), () => api(p.app, "/api/students/financier", { ids: [p.id], financier }));
    if (!r) return;
    const error = r.ok ? r.body.failed[0] && `Biriktirilmadi: ${r.body.failed[0].error}.` : r.body.error;
    if (!error) setCard(p, { ...card, student: { ...s, financier } });
    if (!open(p) || p.tab !== "" || !e.target.isConnected) return;
    if (error) return void ($("ed-merr").textContent = error);
    draw(p);
    $("ed-ok").textContent = "Moliyachi saqlandi ✓";
  };
}

/* ---------- Izohlar ---------- */
async function loadComments(p) {
  const q = `student=${encodeURIComponent(p.id)}`;
  const [edu, own] = await Promise.all([api(p.app, `/api/edu-comments?${q}&all`), api(p.app, `/api/comments?${q}`)]);
  if (!edu || !own) return;
  p.comments = edu.body.comments ?? [];
  p.commentsError = edu.body.error ?? own.body.error ?? (edu.body.exact ? "" : "Edu tizimdagi izohlarni olib bo'lmadi. O'rniga davomat va muzlatish yozuvlari ko'rsatilyapti.");
  p.unsent = own.body.unsent ?? [];
  p.payments = own.body.payments ?? [];
  if (!open(p)) return;
  count(p);
  if (p.tab === "izohlar") drawHistory(p);
}
function commentsTab(p) {
  $("st-body").innerHTML = `<div class="cgrid"><div id="cm-form" class="cm-form"><div class="books-head"><h3 class="ttl">${icon("msg")}Izoh yozish</h3>${bookButton}</div>${composerHtml(4)}</div>
    <div><h3 class="ttl">${icon("history")}Izohlar tarixi</h3><div class="cscroll" id="cm-list" tabindex="0" aria-label="Izohlar tarixi"></div>
      <div class="cfoot"><select class="input" id="cm-count" aria-label="Nechta izoh ko'rinsin">${COUNTS.map((c) => `<option value="${c}">${c === "all" ? "Hammasi" : `Oxirgi ${c} ta`}</option>`).join("")}</select></div></div></div>`;
  const form = createComposer($("cm-form"), {
    student: p.card.student, drafts, unauthorized: () => p.app.showLogin(),
    async saved(body, kind) {
      if (kind === "payment") p.app.paid(p.card.student);
      else p.app.commented(p.card.student, body.last);
      await loadComments(p);
    },
  });
  $("cm-count").value = "20"; // har doim oxirgi 20 tadan boshlanadi
  $("cm-count").onchange = (e) => drawHistory(p);
  $("cm-list").onclick = async (e) => {
    const b = e.target.closest("[data-send]");
    if (!b || b.disabled) return;
    const r = await busy(b, () => api(p.app, "/api/comments/send", { studentId: p.id, id: Number(b.dataset.send) }));
    if (!r) return;
    if (r.ok) { p.app.commented(p.card.student, r.body.last); await loadComments(p); }
    form.error(r.ok ? r.body.warning ?? "" : r.body.error);
  };
  drawHistory(p);
}
function drawHistory(p) {
  if (!p.comments) return void ($("cm-list").innerHTML = `<div class="empty" role="status">Yuklanmoqda…</div>`);
  const max = $("cm-count").value;
  const all = [...p.comments, ...p.unsent.map((c) => ({ ...c, unsent: true })), ...p.payments.map((c) => ({ ...c, pay: paymentParts(c) }))].sort((a, b) => b.at - a.at);
  const rows = max === "all" ? all : all.slice(0, Number(max));
  const note = p.card.student.eduComment;
  $("cm-list").innerHTML = (p.commentsError ? `<div class="err">${esc(p.commentsError)}</div>` : "")
    + (note ? `<div class="citem"><div class="top"><b>O'quvchi kartasidagi izoh</b></div><div class="txt">${esc(note)}</div></div>` : "")
    + (rows.map((c) => `<div class="citem"><div class="top"><b>${esc(c.author || "Edu tizim")}</b><span>${dateTime(c.at)}</span></div>${c.pay ? `<div class="txt">${c.pay.title}</div>` : ""}<div class="txt">${esc(c.text)}</div>${c.pay?.foot ?? ""}${c.about ? `<div class="chat-about">${esc(c.about)}</div>` : ""}${c.unsent ? `<div class="chat-unsent">Edu tizimga yuborilmagan${c.mine ? ` <button class="lnk" type="button" data-send="${c.id}">Yuborish</button>` : ""}</div>` : ""}</div>`).join("")
      || `<div class="empty">Edu tizimda ham hali izoh yozilmagan.</div>`);
}

/* ---------- Tranzaksiyalar ---------- */
async function txTab(p) {
  const body = $("st-body");
  if (!p.tx) {
    body.innerHTML = `<div class="empty" role="status">Yuklanmoqda…</div>`;
    const r = await api(p.app, `/api/student/${encodeURIComponent(p.id)}/transactions`);
    if (!r) return;
    if (r.ok) p.tx = r.body.transactions;
    if (!body.isConnected) return;
    if (!r.ok) return void (body.innerHTML = `<div class="err" role="alert">${esc(r.body.error)}</div>`);
  }
  const from = before(p.db.date, 3); // odatda oxirgi 3 oy ko'rinadi
  const inPeriod = () => (p.txAll ? p.tx : p.tx.filter((t) => dateOf(t.at) >= from));
  const older = p.tx.length - p.tx.filter((t) => dateOf(t.at) >= from).length;
  const sum = (key) => inPeriod().reduce((n, t) => n + (t[key] ? Math.abs(t.amount) : 0), 0);
  const attendance = p.tx.some((t) => t.attendance);
  body.innerHTML = `<div class="tx-head"><div class="seg" role="group" aria-label="Turi">${[["", "Hammasi"], ["in", "To'lovlar"], ["out", "Yechilgan pul"]].map(([k, t]) => `<button type="button" data-tx="${k}">${t}</button>`).join("")}</div>
    <select class="input tx-period" id="tx-period" aria-label="Davr"><option value="">Oxirgi 3 oy</option><option value="all"${p.txAll ? " selected" : ""}>Hamma vaqt</option></select><div id="tx-sum"></div></div><div id="tx-list"></div>`;
  let kind = "";
  const show = () => {
    const back = sum("refund");
    $("tx-sum").innerHTML = `${p.txAll ? "Jami" : "3 oyda"} to'langan: <b class="credit">${som(sum("payment"))}</b>${back ? ` · Qaytarilgan: <b>${som(back)}</b>` : ""}`;
    for (const b of body.querySelectorAll("[data-tx]")) { const on = b.dataset.tx === kind; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); }
    const rows = inPeriod().filter((t) => !kind || (kind === "in" ? t.payment : t.amount < 0));
    const colored = (n, plus = "") => `<span class="${n < 0 ? "debt" : n > 0 ? "credit" : "zero"}">${plus}${n < 0 ? "-" : ""}${num(Math.abs(n))}</span>`;
    $("tx-list").innerHTML = !rows.length ? `<div class="empty">${p.tx.length && !p.txAll && older ? `Oxirgi 3 oyda bunday tranzaksiya yo'q. <button class="lnk" type="button" data-older>Oldingilarini ko'rsatish (${num(older)})</button>` : p.tx.length ? "Bunday tranzaksiya yo'q." : "Edu tizimda ham bu o'quvchining tranzaksiyasi yo'q."}</div>` : `<div class="tbl-wrap tx-wrap"><table class="tx-tbl"><thead><tr>${["№", "Vaqti", "Tarixi", "To'lov turi", "Miqdori", "Avvalgi balansi", "Yangi balansi", ...(attendance ? ["Davomat holati"] : [])].map((h) => `<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${rows.map((t, i) => `<tr><td>${i + 1}</td><td>${dateTime(t.at)}</td><td>${esc(t.label)}${t.group ? `<div class="ph-extra">${esc(t.group)}</div>` : ""}</td><td>${esc(t.method)}</td><td>${colored(t.amount, t.amount > 0 ? "+" : "")}</td><td>${colored(t.before)}</td><td>${colored(t.after)}</td>${attendance ? `<td><span class="att att-${esc(t.attendanceState)}">${esc(t.attendance)}</span></td>` : ""}</tr>`).join("")}</tbody></table></div>`;
  };
  body.querySelector(".seg").onclick = (e) => { const b = e.target.closest("[data-tx]"); if (b) { kind = b.dataset.tx; show(); } };
  $("tx-period").onchange = (e) => { p.txAll = !!e.target.value; show(); };
  $("tx-list").onclick = (e) => { if (e.target.closest("[data-older]")) { p.txAll = true; $("tx-period").value = "all"; show(); } };
  show();
}

/* ---------- Guruhlar ---------- */
function groupsTab(p) {
  const { groups } = p.card;
  $("st-body").innerHTML = !groups.length ? `<div class="empty">Hozir hech qaysi guruhda o'qimayapti.</div>` : `<div class="tbl-wrap"><table><thead><tr><th scope="col">№</th><th scope="col">Guruh</th><th scope="col">O'qituvchi</th></tr></thead><tbody>${groups.map((g, i) => `<tr><td class="muted">${i + 1}</td><td>${p.db.groupById.has(g.id) ? `<a href="#/guruh/${encodeURIComponent(g.id)}">${esc(g.name)}</a>` : esc(g.name)}</td><td>${esc(g.teacher)}</td></tr>`).join("")}</tbody></table></div>`;
}
