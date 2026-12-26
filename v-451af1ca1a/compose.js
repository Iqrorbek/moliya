import { ask } from "./net.js";
/** Yozish formasi: oddiy izoh, to'lov yoki kitob. Izoh oynasi va o'quvchi sahifasi birga ishlatadi. */
import { dateTime, esc, som } from "./format.js";
import { groupSums, readSum } from "./money.js";

const METHODS = { cash: "Naqd", terminal: "Terminal" };
export const composerHtml = (rows = 1) => `<div class="chat-book bpick" data-c="books" hidden></div>
  <div class="chat-pay" data-c="pay"><button class="chat-bk" type="button" data-method="cash" aria-pressed="false">Naqd</button><button class="chat-bk" type="button" data-method="terminal" aria-pressed="false">Terminal</button><span data-c="hint" role="status"></span></div>
  <div class="err chat-err" data-c="err" role="alert"></div>
  <form class="chat-foot" data-c="form"><textarea class="input" data-c="text" rows="${rows}" maxlength="2000" placeholder="Izoh yozing" aria-label="Izoh"></textarea><button class="btn pri" data-c="save" type="submit">Saqlash</button></form>`;
export const bookButton = `<button class="chat-bk" type="button" data-c="bk" aria-pressed="false">Kitob berdim</button>`;

/** Kitob avval berilgan bo'lsa so'raydi. "Ha" bosilsa true. */
function askAgain(student, book, given) {
  return new Promise((resolve) => {
    const before = document.activeElement, bg = document.createElement("div");
    bg.className = "ask-bg";
    bg.innerHTML = `<div class="card panel ask" role="alertdialog" aria-modal="true" aria-labelledby="again-t" aria-describedby="again-d"><h3 class="ttl" id="again-t">Ishonchingiz komilmi?</h3>
      <p id="again-d">${esc(student.name)} <b>${esc(book)}</b> kitobini avval olgan: ${dateTime(given.at)}, ${esc(given.author)} bergan. Yana berilsinmi?</p>
      <div class="ask-foot"><button class="btn" type="button">Yo'q</button><button class="btn pri" type="button">Ha, yana berildi</button></div></div>`;
    const [no, yes] = bg.querySelectorAll("button");
    const finish = (answer) => {
      removeEventListener("keydown", key, true);
      removeEventListener("hashchange", cancel);
      bg.remove();
      if (before?.isConnected) before.focus();
      resolve(answer);
    };
    const cancel = () => finish(false);
    const key = (e) => {
      if (e.key === "Escape") { e.stopImmediatePropagation(); cancel(); }
      if (e.key === "Tab") { e.preventDefault(); (document.activeElement === no ? yes : no).focus(); }
    };
    addEventListener("keydown", key, true);
    addEventListener("hashchange", cancel);
    no.onclick = cancel;
    yes.onclick = () => finish(true);
    document.body.append(bg);
    no.focus();
  });
}

const newKey = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");

/** To'lov yozuvi izohlar orasida qanday ko'rinishi: sarlavha va izoh osti. */
export function paymentParts(p) {
  return {
    title: `<span class="kbadge k-${p.state === "void" ? "zero" : "payment"}">To'lov</span><b>${som(p.amount)}</b> · ${METHODS[p.method]}`,
    foot: p.state === "void" ? `<div class="chat-about">Hisobotdan chiqarilgan: ${esc(p.voidedBy)}</div>` : "",
  };
}

/** Yuborilmagan matn bormi. */
export const unsaved = (drafts) => [...drafts.values()].some((x) => String(x ?? "").trim());

export async function call(url, data) {
  try {
    const res = await ask(url, data && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
    return { status: res.status, ok: res.ok, body: await res.json() };
  } catch {
    return { status: 0, ok: false, body: { error: "Server bilan aloqa yo'q." } };
  }
}

/**
 * root ichida composerHtml(), kitob tugmasi (bookButton) istalgan joyda bo'lishi mumkin.
 * saved(body, kind): yozuv saqlangach chaqiriladi. drafts: o'quvchi -> yozilayotgan matn.
 */
export function createComposer(root, { student, drafts, saved, unauthorized }) {
  const el = (name) => root.querySelector(`[data-c="${name}"]`);
  const box = el("text"), save = el("save"), books = el("books"), bk = el("bk");
  let method = "", book = null, subject = "", list = null, busy = false;
  let key = { of: "", value: "" }; // javob yo'qolib, qayta bosilsa ham bitta to'lov bo'lib qoladi

  const error = (text) => { el("err").textContent = text; };
  const alive = () => root.isConnected;
  const press = (b, on) => { b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); };
  const lock = (on, label) => {
    busy = on;
    box.readOnly = on;
    for (const b of root.querySelectorAll("[data-c=pay] button, [data-c=bk], [data-c=books] button, [data-c=save]")) b.disabled = on;
    save.textContent = on ? "Saqlanmoqda…" : label;
  };
  const hint = () => {
    const r = method ? readSum(box.value) : null;
    el("hint").innerHTML = !r ? "" : r.error ? `<span class="${box.value.trim() ? "bad" : ""}">${esc(r.error)}</span>` : `Olindi: <b>${som(r.amount)}</b>. Balansga qo'shilmaydi`;
  };
  const setMethod = (m) => {
    method = m;
    for (const b of el("pay").querySelectorAll("[data-method]")) press(b, b.dataset.method === m);
    if (m) setBooks(false);
    hint();
  };

  /* ---------- kitob ---------- */
  function setBooks(on) {
    if (!on) book = null;
    books.hidden = !on;
    press(bk, on);
    if (on) { setMethod(""); drawBooks(); }
  }
  function drawBooks() {
    if (!list) return void (books.innerHTML = `<p class="muted" role="status">Yuklanmoqda…</p>`);
    const rows = list.books.filter((b) => b.subject === subject);
    books.innerHTML = `<div class="bp-subs" role="group" aria-label="Fan">${list.subjects.map((s) => `<button type="button" data-subject="${esc(s)}"${s === subject ? ' class="on"' : ""} aria-pressed="${s === subject}">${esc(s)}</button>`).join("")}</div>
      ${!subject ? `<div class="muted bp-hint">Fanni tanlang.</div>` : !rows.length ? `<div class="muted bp-hint">Bu fanda kitob yo'q. Uni admin Sozlamalarda qo'shadi.</div>` : `<div class="bp-books" role="group" aria-label="Kitob">${rows.map((b) => `<button type="button" data-book="${b.id}"${b.id === book ? ' class="on"' : ""} aria-pressed="${b.id === book}">${esc(b.name)}</button>`).join("")}</div>`}`;
  }
  bk.onclick = async () => {
    const on = books.hidden;
    error("");
    setBooks(on);
    if (!on || list) return;
    const r = await call("/api/books");
    if (r.status === 401) return unauthorized();
    if (!alive()) return;
    if (!r.ok) { setBooks(false); return error(r.body.error); }
    list = r.body;
    if (!books.hidden) drawBooks();
  };
  books.onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.subject) { subject = b.dataset.subject; book = null; } else book = book === Number(b.dataset.book) ? null : Number(b.dataset.book);
    drawBooks();
    books.querySelector(b.dataset.subject ? ".bp-subs .on" : ".bp-books .on")?.focus();
  };

  /* ---------- olingan summa ---------- */
  /** Faqat izoh bo'lib yoziladi, o'quvchining balansi o'zgarmaydi. */
  async function savePayment(text) {
    const { amount, error: wrong } = readSum(text);
    if (!amount) return error(`${wrong}.`);
    const of = [text, amount, method].join("|");
    if (key.of !== of) key = { of, value: newKey(), again: false };
    lock(true);
    const r = await call("/api/payments", { studentId: student.id, text, amount, method, key: key.value, again: key.again });
    lock(false, "Saqlash");
    if (r.status === 401) return unauthorized();
    if (r.body.repeat) key.again = true;
    if (!r.ok) return error(r.status ? r.body.error : "Server bilan aloqa yo'q. Qayta bosing: bitta yozuv ikki marta saqlanmaydi.");
    key.of = "";
    await done(r.body, "payment");
  }

  /* ---------- saqlash ---------- */
  async function done(body, kind) {
    drafts.delete(student.id);
    if (alive()) {
      box.value = "";
      setMethod("");
      setBooks(false);
    }
    await saved(body, kind);
    if (!alive()) return;
    error(body.warning ?? "");
    box.focus();
  }
  async function submit() {
    if (busy) return;
    error("");
    const text = box.value.trim();
    if (method) return savePayment(text);
    if (!books.hidden && !book) return error("Kitobni tanlang yoki \"Kitob berdim\" tugmasini qayta bosing.");
    if (!text && !book) return error("Izoh matnini yozing.");
    lock(true);
    const data = { studentId: student.id, text, ...(book && { bookId: book }) };
    let r = await call("/api/comments", data);
    if (r.status === 409 && r.body.given) { // so'ralayotganda forma qulflangan, oyna yopilib ketmaydi
      const sure = await askAgain(student, list.books.find((b) => b.id === book)?.name ?? "bu", r.body.given);
      if (!sure) return lock(false, "Saqlash");
      r = await call("/api/comments", { ...data, again: true });
    }
    lock(false, "Saqlash");
    if (r.status === 401) return unauthorized();
    if (!r.ok) return error(r.status ? r.body.error : "Server bilan aloqa yo'q. Izoh saqlanmagan bo'lishi mumkin.");
    await done(r.body, book ? "book" : "contact");
  }

  el("pay").onclick = (e) => {
    const b = e.target.closest("[data-method]");
    if (!b) return;
    error("");
    setMethod(method === b.dataset.method ? "" : b.dataset.method);
    box.focus();
  };
  box.value = drafts.get(student.id) ?? "";
  box.oninput = () => {
    const at = box.selectionStart, digits = box.value.slice(0, at).replaceAll("\u00a0", "").length;
    const text = groupSums(box.value);
    if (text !== box.value) {
      box.value = text;
      let i = 0;
      for (let n = 0; i < text.length && n < digits; i++) if (text[i] !== "\u00a0") n++;
      box.setSelectionRange(i, i);
    }
    drafts.set(student.id, box.value);
    hint();
  };
  box.onkeydown = (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); submit(); } };
  el("form").onsubmit = (e) => { e.preventDefault(); submit(); };

  return {
    error,
    focus: () => box.focus({ preventScroll: true }),
    /** To'lov yuborilayotganda oyna yopilmasligi kerak. */
    busy: () => busy,
  };
}
