import { ask } from "./net.js";
/** Sozlamalar (faqat admin): Kitoblar, Foizlar va Xodimlar. */
import { $, esc, num, som, telText } from "./format.js";
import { icon } from "./ui.js";

let tab = "books", subject = "", data = null, dialog = null;
export const resetSettings = () => { dialog?.(); tab = "books"; subject = ""; data = null; };

const digits = (v) => v.replace(/\D/g, "");
/** Yozayotganda xonalarga ajratadi, kursor o'z raqami yonida qoladi. */
function groupDigits(input) {
  const left = digits(input.value.slice(0, input.selectionStart)).length;
  const d = digits(input.value).replace(/^0+(?=\d)/, "").slice(0, 9);
  input.value = d && num(d);
  let at = 0;
  for (let n = 0; at < input.value.length && n < left; at++) if (/\d/.test(input.value[at])) n++;
  input.setSelectionRange(at, at);
}

/** Muvaffaqiyatda bo'sh matn, aks holda xato matni. Kirish eskirgan bo'lsa null. */
async function send(app, path = "", body) {
  try {
    const res = await ask(`/api/settings${path}`, body && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (res.status === 401) { app.showLogin(); return null; }
    const r = await res.json();
    if (!res.ok) return r.error;
    data = r;
    return "";
  } catch {
    return body ? "Server bilan aloqa yo'q. Saqlanmagan bo'lishi mumkin." : "Server bilan aloqa yo'q.";
  }
}
async function busy(btn, run) {
  const label = btn.textContent;
  btn.disabled = true;
  btn.textContent = "Saqlanmoqda…";
  try { return await run(); } finally { btn.disabled = false; btn.textContent = label; }
}

export async function settingsPage(app, head) {
  $("view").innerHTML = `${head("Sozlamalar")}<div class="toolbar"><div class="seg" role="group" aria-label="Bo'lim"><button type="button" data-set="books">Kitoblar</button><button type="button" data-set="percent">Foizlar</button><button type="button" data-set="staff">Xodimlar</button></div></div><div id="set-body"><div class="card panel"><div class="empty" role="status">Yuklanmoqda…</div></div></div>`;
  const body = $("set-body"), seg = $("view").querySelector(".seg");
  const draw = () => {
    for (const b of seg.children) { b.classList.toggle("on", b.dataset.set === tab); b.setAttribute("aria-pressed", b.dataset.set === tab); }
    if (data) ({ books: booksTab, percent: percentTab, staff: staffTab })[tab](app, body);
  };
  seg.onclick = (e) => { const b = e.target.closest("[data-set]"); if (b) { tab = b.dataset.set; draw(); } };
  draw();
  const error = await send(app);
  if (error === null || !body.isConnected) return;
  if (error) return void (body.innerHTML = `<div class="err" role="alert">${esc(error)}</div>`);
  draw();
}

/* ---------- Kitoblar ---------- */
function booksTab(app, body) {
  if (!data.subjects.includes(subject)) subject = data.subjects[0];
  const options = (value) => data.subjects.map((s) => `<option${s === value ? " selected" : ""}>${esc(s)}</option>`).join("");
  body.innerHTML = `<div class="sub-tabs" role="group" aria-label="Fanlar"></div><div class="set-cols"><section class="card panel" id="bk-list"></section>
    <form class="card panel" id="bk-add" novalidate><h3 class="ttl">${icon("book")}Yangi kitob qo'shish</h3>
      <div class="field"><label for="bk-name">Kitob nomi</label><input class="input" id="bk-name" maxlength="100" autocomplete="off"></div>
      <div class="field"><label for="bk-subject">Fani</label><select class="input" id="bk-subject">${options(subject)}</select></div>
      <div class="field"><label for="bk-price">Bitta kitob narxi (so'm)</label><input class="input" id="bk-price" inputmode="numeric" autocomplete="off"></div>
      <div class="err" id="bk-err" role="alert"></div><button class="btn pri wide" type="submit">Qo'shish</button></form></div>`;
  const tabs = body.querySelector(".sub-tabs"), list = $("bk-list"), form = $("bk-add");

  const draw = () => {
    tabs.innerHTML = data.subjects.map((s) => `<button type="button" data-subject="${esc(s)}"${s === subject ? ' class="on"' : ""} aria-pressed="${s === subject}">${esc(s)} <span>${num(data.books.filter((b) => b.subject === s).length)}</span></button>`).join("");
    const rows = data.books.filter((b) => b.subject === subject);
    list.innerHTML = `<h3 class="ttl">${icon("book")}${esc(subject)}</h3><div class="err" id="bk-lerr" role="alert"></div><div class="tbl-wrap">${!rows.length ? `<div class="empty">Bu fanda hali kitob yo'q.</div>` : `<table><thead><tr><th scope="col">№</th><th scope="col">Nomi</th><th scope="col">Narxi</th><th scope="col">Holati</th><th scope="col"><span class="sr">Amallar</span></th></tr></thead><tbody>${rows.map((b, i) => `<tr data-book="${b.id}"><td class="muted">${i + 1}</td><td class="bk-name">${esc(b.name)}</td><td><div class="price-in"><input class="input" inputmode="numeric" autocomplete="off" value="${num(b.price)}" aria-label="${esc(b.name)}: narxi"><span>so'm</span></div></td><td>${b.hidden ? `<span class="tag">Yashirilgan</span>` : `<span class="kbadge k-payment">Mavjud</span>`}</td><td class="bk-acts"><button class="btn sm" type="button" data-act="edit">Tahrirlash</button> <button class="btn sm" type="button" data-act="hide">${b.hidden ? "Qaytarish" : "Yashirish"}</button></td></tr>`).join("")}</tbody></table>`}</div><p class="muted">Yangi narx faqat keyingi xaridlarga ta'sir qiladi.</p>`;
  };
  const bookOf = (el) => data.books.find((b) => b.id === Number(el.closest("[data-book]")?.dataset.book));
  tabs.onclick = (e) => {
    const b = e.target.closest("[data-subject]");
    if (!b) return;
    $("bk-subject").value = subject = b.dataset.subject;
    draw();
  };
  list.oninput = (e) => { if (e.target.closest(".price-in")) groupDigits(e.target); };
  list.onkeydown = (e) => {
    if (!e.target.closest(".price-in")) return;
    if (e.key === "Enter") e.target.blur();
    if (e.key === "Escape") { e.target.value = num(bookOf(e.target).price); e.target.blur(); }
  };
  list.addEventListener("focusout", async (e) => {
    const box = e.target.closest(".price-in"), book = box && bookOf(box);
    if (!book || box.dataset.busy) return;
    const price = Number(digits(e.target.value));
    box.classList.remove("ok", "err");
    if (price === book.price) return void (e.target.value = num(price));
    box.dataset.busy = "1";
    e.target.readOnly = true;
    const error = await send(app, `/books/${book.id}`, { price });
    delete box.dataset.busy;
    e.target.readOnly = false;
    if (error === null || !box.isConnected) return;
    box.classList.add(error ? "err" : "ok");
    $("bk-lerr").textContent = error;
    if (!error) setTimeout(() => box.classList.remove("ok"), 1500);
  });
  list.onclick = async (e) => {
    const btn = e.target.closest("[data-act]"), book = btn && bookOf(btn);
    if (!book) return;
    if (btn.dataset.act === "edit") return editBook(app, book, btn, draw);
    const error = await busy(btn, () => send(app, `/books/${book.id}`, { hidden: !book.hidden }));
    if (error === null || !list.isConnected) return;
    if (!error) draw();
    $("bk-lerr").textContent = error;
  };
  $("bk-price").oninput = (e) => groupDigits(e.target);
  form.onsubmit = async (e) => {
    e.preventDefault();
    const btn = form.querySelector("[type=submit]");
    if (btn.disabled) return;
    const chosen = $("bk-subject").value;
    const error = await busy(btn, () => send(app, "/books", { name: $("bk-name").value, subject: chosen, price: Number(digits($("bk-price").value)) }));
    if (error === null || !form.isConnected) return;
    $("bk-err").textContent = error;
    if (error) return;
    subject = chosen;
    $("bk-name").value = $("bk-price").value = "";
    draw();
    $("bk-name").focus();
  };
  draw();
}

/** Nomini o'zgartirish va o'chirish oynasi. */
function editBook(app, book, opener, onSaved) {
  dialog?.();
  const bg = document.createElement("div");
  bg.className = "ask-bg";
  bg.innerHTML = `<form class="card panel ask" role="dialog" aria-modal="true" aria-label="Kitobni tahrirlash" novalidate><button class="ask-x" type="button" aria-label="Yopish">×</button><h3 class="ttl">Kitobni tahrirlash</h3>
    <div class="field"><label for="ask-name">Yangi nom</label><input class="input" id="ask-name" maxlength="100" autocomplete="off" value="${esc(book.name)}"></div><div class="err" id="ask-err" role="alert"></div>
    <div class="ask-foot"><button class="btn danger" type="button" id="ask-del">O'chirish</button><button class="btn pri" type="submit">Saqlash</button></div></form>`;
  const form = bg.firstElementChild, del = bg.querySelector("#ask-del"), save = bg.querySelector("[type=submit]");
  const close = () => {
    if (dialog !== close) return;
    dialog = null;
    removeEventListener("keydown", key);
    bg.remove();
    if (opener.isConnected) opener.focus();
  };
  const key = (e) => {
    if (e.key === "Escape") return close();
    if (e.key !== "Tab") return;
    const items = [...form.querySelectorAll("button, input")].filter((x) => !x.disabled);
    const edge = e.shiftKey ? items[0] : items.at(-1);
    if (document.activeElement === edge || !form.contains(document.activeElement)) { e.preventDefault(); (e.shiftKey ? items.at(-1) : items[0]).focus(); }
  };
  const submit = async (btn, change) => {
    if (save.disabled || del.disabled) return;
    save.disabled = del.disabled = true;
    const error = await busy(btn, () => send(app, `/books/${book.id}`, change));
    save.disabled = del.disabled = false;
    if (error === null) return;
    if (!error) { const here = dialog === close; close(); if ($("bk-list")) onSaved(); if (here) $("bk-name")?.focus(); return; }
    const box = bg.querySelector("#ask-err");
    box.textContent = error;
  };
  form.onsubmit = (e) => {
    e.preventDefault();
    const name = $("ask-name").value.trim();
    if (name === book.name) return close();
    submit(save, { name });
  };
  del.onclick = () => {
    if (!del.classList.contains("sure")) { del.classList.add("sure"); del.textContent = "Rostdan o'chirilsinmi?"; return; }
    submit(del, { deleted: true });
  };
  del.onblur = () => { if (!del.disabled) { del.classList.remove("sure"); del.textContent = "O'chirish"; } };
  bg.onpointerdown = (e) => { if (e.target === bg) close(); };
  bg.querySelector(".ask-x").onclick = close;
  addEventListener("keydown", key);
  dialog = close;
  document.body.append(bg);
  $("ask-name").focus();
  $("ask-name").select();
}

/* ---------- Xodimlar ---------- */
function staffTab(app, body, error = "") {
  const seg = (s) => `<div class="seg" role="group" aria-label="${esc(s.name)}: roli">${[[false, "Menejer"], [true, "Admin"]].map(([v, t]) => `<button type="button" data-role="${v}"${s.admin === v ? ' class="on"' : ""} aria-pressed="${s.admin === v}"${s.me || s.main ? " disabled" : ""}>${t}</button>`).join("")}</div>`;
  body.innerHTML = `<section class="card panel"><h3 class="ttl">${icon("users")}Admin va menejerlar</h3><div class="err" id="sf-err" role="alert">${esc(error)}</div>
    <div class="tbl-wrap"><table><thead><tr><th scope="col">№</th><th scope="col">Xodim</th><th scope="col">Roli</th></tr></thead><tbody>${data.staff.map((s, i) => `<tr data-id="${esc(s.id)}"><td class="muted">${i + 1}</td><td>${esc(s.name)}${s.me ? " (siz)" : ""}</td><td>${seg(s)}</td></tr>`).join("")}</tbody></table></div>
    <p class="muted"><b>Admin</b> hamma narsani ko'radi. <b>Menejer</b>ga Sozlamalar ko'rinmaydi va u bosh sahifada kitob xaridi qo'sha olmaydi.</p>
    <p class="muted">Xodim shu tizimga birinchi marta kirgandan keyin ro'yxatda paydo bo'ladi.</p></section>
    <div class="set-cols mt"><section class="card panel" id="tm-list"></section>
    <form class="card panel" id="tm-add" novalidate autocomplete="off"><h3 class="ttl">${icon("userPlus")}Vaqtinchalik menejer qo'shish</h3>
      <div class="field"><label for="tm-name">Ism va familiyasi</label><input class="input" id="tm-name" maxlength="60" autocomplete="off"></div>
      <div class="field"><label for="tm-phone">Telefon raqami</label><input class="input" id="tm-phone" inputmode="tel" maxlength="20" placeholder="90 123 45 67" autocomplete="off"></div>
      <div class="field"><label for="tm-pass">Paroli (kamida 6 belgi)</label><input class="input" id="tm-pass" maxlength="100" autocomplete="off" autocapitalize="off" spellcheck="false"></div>
      <div class="err" id="tm-err" role="alert"></div><button class="btn pri wide" type="submit">Qo'shish</button>
      <p class="muted">Edu tizimda hali profili yo'q xodim uchun. Shu raqam va parol bilan kiradi. Parolni o'ziga ayting, keyin bu yerda ko'rinmaydi.</p></form></div>`;
  tempsPart(app);
  body.querySelector("tbody").onclick = async (e) => {
    const b = e.target.closest("[data-role]");
    if (!b || b.disabled || b.classList.contains("on")) return;
    for (const x of body.querySelectorAll("[data-role]")) x.disabled = true;
    const error = await send(app, "/staff", { id: b.closest("[data-id]").dataset.id, admin: b.dataset.role === "true" });
    if (error !== null && body.isConnected && tab === "staff") staffTab(app, body, error);
  };
}

/** Edu profili yo'q xodimlar: ro'yxat va qo'shish. */
function tempsPart(app) {
  const list = $("tm-list"), form = $("tm-add");
  let editing = "";
  const draw = (error = "") => {
    const rows = data.temps;
    list.innerHTML = `<h3 class="ttl">${icon("users")}Vaqtinchalik menejerlar</h3><div class="err" id="tm-lerr" role="alert">${esc(error)}</div>${!rows.length ? `<div class="empty">Hali vaqtinchalik menejer qo'shilmagan.</div>` : `<div class="tbl-wrap"><table><thead><tr><th scope="col">Xodim</th><th scope="col">Holati</th><th scope="col"><span class="sr">Amallar</span></th></tr></thead><tbody>${rows.map((t) => `<tr data-id="${esc(t.id)}"><td>${esc(t.name)}<div class="ph-extra">${esc(telText(t.phone))}</div></td><td>${t.linked ? `<span class="tag">Edu profiliga o'tdi</span>` : t.active ? `<span class="kbadge k-payment">Ishlayapti</span>` : `<span class="tag">Yopilgan</span>`}</td><td class="bk-acts">${t.linked ? "" : t.id === editing ? `<form class="tm-pw" novalidate><input class="input" maxlength="100" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Yangi parol" aria-label="${esc(t.name)}: yangi parol"><button class="btn sm pri" type="submit">Saqlash</button> <button class="btn sm" type="button" data-act="cancel">Bekor</button></form>` : `${t.active ? `<button class="btn sm" type="button" data-act="pass">Parolni almashtirish</button> ` : ""}<button class="btn sm" type="button" data-act="toggle">${t.active ? "Yopish" : "Qayta ochish"}</button>`}</td></tr>`).join("")}</tbody></table></div>`}
      <p class="muted">Izohlari edu tizimga <b>${esc(data.staff.find((s) => s.me)?.name ?? "admin")}</b> nomidan tushadi, boshida o'z ismi turadi. Reyting va hisobotlarda o'z ismi bilan sanaladi.</p>`;
  };
  const change = async (btn, id, body) => {
    const error = await busy(btn, () => send(app, `/temps/${id}`, body));
    if (error === null || !list.isConnected) return;
    if (!error) editing = "";
    if (error && editing) return void ($("tm-lerr").textContent = error);
    draw(error);
  };
  list.onclick = (e) => {
    const b = e.target.closest("[data-act]");
    if (!b || b.disabled) return;
    const id = b.closest("[data-id]").dataset.id;
    if (b.dataset.act === "toggle") return void change(b, id, { active: !data.temps.find((t) => t.id === id).active });
    editing = b.dataset.act === "pass" ? id : "";
    draw();
    list.querySelector(".tm-pw input")?.focus();
  };
  list.onsubmit = (e) => {
    e.preventDefault();
    const b = e.target.querySelector("[type=submit]");
    if (!b.disabled) change(b, editing, { password: e.target.querySelector("input").value });
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    const btn = form.querySelector("[type=submit]");
    if (btn.disabled) return;
    $("tm-err").textContent = "";
    const error = await busy(btn, () => send(app, "/temps", { name: $("tm-name").value, phone: $("tm-phone").value, password: $("tm-pass").value }));
    if (error === null || !form.isConnected) return;
    $("tm-err").textContent = error;
    if (error) return;
    form.reset();
    draw();
  };
  draw();
}

/* ---------- Foizlar ---------- */
function percentTab(app, body) {
  const EXAMPLE = 1_000_000;
  const show = data.percent === null ? "" : String(data.percent).replace(".", ",");
  body.innerHTML = `<form class="card panel set-one" id="pc-form" novalidate><h3 class="ttl">${icon("wallet")}Arxivdagi o'quvchilardan undirilgan pul uchun menejer ulushi</h3>
    <div class="field"><label for="pc-in">Menejer foizi (%)</label><input class="input" id="pc-in" inputmode="decimal" maxlength="6" autocomplete="off" value="${show}"></div>
    <p id="pc-ex"></p><p class="muted">Foiz to'lov yozilgan paytda qo'llanadi. Foiz o'zgarsa, eski to'lovlar o'z foizida qoladi.</p>
    <div class="err" id="pc-err" role="alert"></div><div class="ok-msg" id="pc-ok" role="status"></div><button class="btn pri" type="submit">Saqlash</button></form>`;
  const input = $("pc-in");
  /** 0-100 oralig'idagi son yoki null */
  const read = () => {
    const v = input.value.trim().replace(",", ".");
    return /^\d{1,3}(\.\d{1,2})?$/.test(v) && Number(v) <= 100 ? Number(v) : null;
  };
  const example = () => {
    const p = read();
    $("pc-ex").innerHTML = `Masalan, menejer arxivdagi o'quvchidan <b>${som(EXAMPLE)}</b> undirsa, uning ulushi <b>${p === null ? "…\u00a0so'm" : som((EXAMPLE * p) / 100)}</b> bo'ladi.`;
  };
  input.oninput = () => { $("pc-err").textContent = $("pc-ok").textContent = ""; example(); };
  $("pc-form").onsubmit = async (e) => {
    e.preventDefault();
    const percent = read();
    $("pc-err").textContent = $("pc-ok").textContent = "";
    if (percent === null) return void ($("pc-err").textContent = "Foiz 0 dan 100 gacha bo'lsin.");
    const btn = e.target.querySelector("[type=submit]");
    const error = await busy(btn, () => send(app, "/percent", { percent }));
    if (error === null || !input.isConnected) return;
    $("pc-err").textContent = error;
    if (!error) $("pc-ok").textContent = "Saqlandi ✓";
  };
  example();
}
addEventListener("hashchange", () => dialog?.());
