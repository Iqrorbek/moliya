import { $, esc, matches } from "./format.js";
/** Umumiy ko'rinish: ikonkalar va kutib olish oynasi. */
const P = {
  home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  alert: 'M12 8v5m0 3.5v.01M10.3 3.9 2.4 17.5A2 2 0 0 0 4.1 20.5h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
  archive: 'M3 4h18v4H3zM5 8v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8M10 12h4',
  trophy: 'M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  calendar: 'M4 5h16v16H4zM4 10h16M8 3v4M16 3v4',
  users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
  people: 'M12 10.800a3.600 3.600 0 1 0 0-7.200 3.600 3.600 0 0 0 0 7.200zM5.800 20.500v-1.500a4.500 4.500 0 0 1 4.500-4.500h3.400a4.500 4.500 0 0 1 4.500 4.500v1.500zM4 11.800a2.300 2.300 0 1 0 0-4.600 2.300 2.300 0 0 0 0 4.600zM20 11.800a2.300 2.300 0 1 0 0-4.600 2.300 2.300 0 0 0 0 4.600zM1 18.500v-1a2.800 2.800 0 0 1 2.800-2.800h.7M23 18.500v-1a2.800 2.800 0 0 0-2.800-2.800h-.7',
  cap: 'M12 4.500 22.500 9 12 13.500 1.500 9zM6 11v5c1.800 1.600 3.800 2.300 6 2.300s4.200-.7 6-2.300v-5M2.500 9.500v6.500',
  layers: 'M12 3 2 8l10 5 10-5zM2 12.5l10 5 10-5M2 17l10 5 10-5',
  book: 'M2 4h7a3 3 0 0 1 3 3v14a2 2 0 0 0-2-2H2zM22 4h-7a3 3 0 0 0-3 3v14a2 2 0 0 1 2-2h8z',
  wallet: 'M3 7h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h12v4M17 14h.01',
  phone: 'M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z',
  clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2',
  history: 'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2',
  msg: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z',
  userPlus: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM19 8v6M22 11h-6',
  refresh: 'M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5',
  trend: 'M3 17l6-6 4 4 8-8M14 7h7v7',
  trendDown: 'M3 7l6 6 4-4 8 8M14 17h7v-7',
  info: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 16v-4M12 8h.01',
  logout:'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
};
export const icon = (name, size = 20) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[name]}"/></svg>`;
const full = (phone) => { const n = String(phone ?? "").replace(/\D/g, ""); return n.length === 9 ? `998${n}` : n; };
/** Shu raqamning Telegram'dagi suhbatini darrov ochadi. Raqamda Telegram bor-yo'qligini faqat Telegram'ning o'zi biladi. */
export function telegram(phone, name) {
  const n = full(phone);
  if (n.length < 11 || n.length > 15) return "";
  return `<a class="tg" href="tg://resolve?phone=${n}" title="+${n}: Telegramda ochish" aria-label="${esc(name)}: Telegramda ochish"><i><svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21.9 3.3 2.6 10.8c-1 .4-1 1.7 0 2l4.7 1.5 1.8 5.6c.3.9 1.4 1.1 2 .4l2.6-2.6 4.7 3.5c.8.6 1.9.1 2.1-.8L23.3 4.6c.2-1-.6-1.7-1.4-1.3zM9.6 14.9l-.4 3-1.3-4.2 9.9-6.4z"/></svg></i><b>Telegram</b><svg class="go" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></a>`;
}
/** Qo'ng'iroq belgisi. Telefonda darrov teradi, kompyuterda ulangan telefonga uzatadi (Windows'ning Phone Link dasturi). */
export function call(phone, name) {
  const n = full(phone);
  if (n.length < 9 || n.length > 15) return "";
  return `<a class="call" href="tel:+${n}" title="+${n}: qo'ng'iroq qilish" aria-label="${esc(name)}: qo'ng'iroq qilish">${icon("phone", 14)}</a>`;
}
/** SMS belgisi: raqam yozilgan bo'sh xabarni ochadi, matnni odam o'zi yozib yuboradi. */
export function sms(phone, name) {
  const n = full(phone);
  if (n.length < 9 || n.length > 15) return "";
  return `<a class="call sms" href="sms:+${n}" title="+${n}: SMS yozish" aria-label="${esc(name)}: SMS yozish">${icon("msg", 14)}</a>`;
}
// Telegram, qo'ng'iroq yoki SMS dasturi ochilsa, sahifa fokusni yo'qotadi. Yo'qotmasa, dastur o'rnatilmagan yoki brauzer uni ocholmagan.
let appNote = null, appWait = 0;
document.addEventListener("click", (e) => {
  const a = e.target.closest?.('a.tg, a[href^="tel:"], a[href^="sms:"]');
  if (!a) return;
  const dial = !a.matches(".tg");
  if (dial && matchMedia("(pointer: coarse)").matches) return; // telefonda qo'ng'iroq oynasi o'zi chiqadi
  appNote?.remove();
  clearTimeout(appWait);
  const left = () => clearTimeout(appWait);
  addEventListener("blur", left, { once: true });
  appWait = setTimeout(() => {
    removeEventListener("blur", left);
    if (document.hidden || !document.hasFocus()) return;
    const note = appNote = document.createElement("div"), close = () => note.remove();
    note.className = "app-note";
    note.setAttribute("role", "status");
    note.innerHTML = (a.matches(".sms") ? "<span>SMS oynasi ochilmadimi? Saytni Chrome'da oching va telefoningiz kompyuterga Phone Link dasturi orqali ulanganini tekshiring.</span>"
      : dial ? "<span>Qo'ng'iroq ketmadimi? Saytni Chrome'da oching va telefoningiz kompyuterga Phone Link dasturi orqali ulanganini tekshiring.</span>"
      : `<span>Telegram ochilmadimi? Saytni Chrome'da oching va kompyuterda Telegram o'rnatilganini tekshiring.</span><a href="https://t.me/+${new URL(a.href).searchParams.get("phone")}" target="_blank" rel="noopener noreferrer">Telegram sahifasi</a>`) + `<button type="button" aria-label="Yopish">✕</button>`;
    for (const x of note.querySelectorAll("a, button")) x.onclick = close;
    document.body.append(note);
    setTimeout(close, 12000);
  }, 2500);
});

// Brauzer xotirasi yopiq bo'lsa ham dastur ishlayveradi.
export const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* saqlanmasa ham mayli */ } },
};

const WELCOME = {
  tong: ['Xayrli tong', [
    "Har bir iliq so'zingiz kimningdir kunini yaxshilaydi. Kuningiz barakali o'tsin!",
    "Yangi kun, yangi imkoniyat. Bugun ham hammasi qo'lingizdan keladi!",
    "Tabassum bilan boshlangan kun omadli bo'ladi. Ishlaringizga rivoj!",
    "Bugungi kichik qadamlar ertangi katta natijalarga olib boradi. Omad sizga yor bo'lsin!",
    "Siz jamoamiz uchun juda qadrlisiz. Kuningiz yengil va unumli o'tsin!",
    "Buguningiz ajoyib natijalar, yaxshi yangiliklar va katta muvaffaqiyatlarga boy bo'lsin!",
    "Kayfiyatingiz a'lo, suhbatlaringiz samimiy, natijalaringiz zo'r bo'lsin!"]],
  kun: ['Xayrli kun', [
    "Kunning yarmi ortda, eng yaxshi natijalar hali oldinda!",
    "Harakatingiz albatta o'z mevasini beradi. Shunday davom eting!",
    "Bir piyola choy iching, kuch yig'ing va yana olg'a!",
    "Har bir qo'ng'iroq yangi imkoniyat. Omadingizni bersin!",
    "Sabr va samimiyat har qanday eshikni ochadi. Siz buni uddalaysiz!",
    "Bugun qilgan har bir ishingiz muhim. Mehnatingiz uchun rahmat!",
    "Ishlaringiz yengil, kayfiyatingiz ko'tarinki bo'lsin!"]],
  kech: ['Xayrli kech', [
    "Bugungi mehnatingiz uchun rahmat. Oqshomingiz osoyishta o'tsin!",
    "Bugun yaxshi ish qildingiz. Endi yaxshi dam olishga ham haqlisiz!",
    "Kun qanday o'tgan bo'lmasin, siz harakat qildingiz. Shuning o'zi katta gap!",
    "Yaqinlaringiz davrasida iliq oqshom tilaymiz!",
    "Bugungi natijalar ertangi g'alabalarning poydevori. Yaxshi dam oling!",
    "Ertaga yanada yaxshi kun bo'ladi. Oqshomingiz xayrli o'tsin!",
    "Mehnatingiz bejiz ketmaydi. Kuch yig'ib oling, ertaga yangi imkoniyatlar kutyapti!"]],
};

const DAY = 86_400_000;
const tashkent = () => Date.now() + 5 * 3_600_000; // yil bo'yi UTC+5
export const dayNumber = () => Math.floor(tashkent() / DAY);
export function greeting(now = tashkent()) {
  const h = new Date(now).getUTCHours();
  const [hi, list] = WELCOME[h >= 5 && h < 12 ? "tong" : h >= 12 && h < 18 ? "kun" : "kech"];
  return { hi, text: list[Math.floor(now / DAY) % 7] };
}

let closeWelcome = null;
export function hideWelcome() { closeWelcome?.(true); }
/** Butun ekranli oyna. Faqat tugma bilan yopiladi; back berilsa, "Qaytish" tugmasi va Escape ham ishlaydi. */
function fullScreen({ hi, name, text, label, onGo, back }) {
  hideWelcome();
  const el = document.createElement("div");
  el.className = "wel";
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-modal", "true");
  el.setAttribute("aria-label", hi);
  el.innerHTML = `<div class="wel-in"><img class="wel-hand" src="v-e04298ca9c/wave.svg" alt=""><h1></h1><p></p><div class="wel-acts"><button class="btn grad wel-go" type="button">${label}</button>${back ? `<button class="btn wel-back" type="button">Qaytish</button>` : ""}</div><div class="err" role="alert"></div></div>`;
  const b = document.createElement("span");
  b.textContent = `${name}!`;
  el.querySelector("h1").append(`${hi},`, document.createElement("br"), b);
  el.querySelector("p").textContent = text;
  const before = document.activeElement, buttons = [...el.querySelectorAll("button")];
  const close = (now) => {
    if (closeWelcome !== close) return;
    closeWelcome = null;
    removeEventListener("keydown", key);
    el.classList.add("bye");
    setTimeout(() => el.remove(), now === true ? 0 : 450);
    before?.focus?.();
  };
  const key = (e) => {
    if (e.key === "Escape" && back) close();
    if (e.key === "Tab") { e.preventDefault(); buttons[(buttons.indexOf(document.activeElement) + 1) % buttons.length].focus(); }
  };
  closeWelcome = close;
  addEventListener("keydown", key);
  buttons[0].onclick = async () => {
    buttons[0].disabled = true;
    const error = await onGo?.();
    buttons[0].disabled = false;
    if (error) el.querySelector(".err").textContent = error;
    else close();
  };
  if (back) buttons[1].onclick = () => close();
  document.body.append(el);
  buttons[0].focus();
}
/** Kirishda: "Ishni boshlash" bosilmaguncha turadi. */
export const welcome = (name) => fullScreen({ ...greeting(), name, label: "Ishni boshlash" });
/** Chiqishda: "Ishni yakunlash" bosilsa `leave` bajariladi. U xato matnini qaytarsa, oyna ochiq qoladi. */
export const farewell = (name, leave) => fullScreen({ hi: "Xayr", name, text: "Bugungi mehnatingiz uchun rahmat. Yaxshi dam oling!", label: "Ishni yakunlash", onGo: leave, back: true });

/** Yozib qidiriladigan tanlov. items: [qiymat, yozuv]; `all` bo'sh maydondagi yozuv, `none` ro'yxatdagi "tanlanmagan" qatori. */
export function picker(box, { label, all, none = "Hammasi", items, value, onPick }) {
  const id = box.id;
  box.innerHTML = `<input class="input" id="${id}-in" role="combobox" aria-expanded="false" aria-controls="${id}-list" aria-autocomplete="list" autocomplete="off" placeholder="${all}" aria-label="${label}"><button type="button" class="ssel-x" aria-label="${label}: tozalash">✕</button><span class="ssel-arrow" aria-hidden="true">▾</span><div class="ssel-list" id="${id}-list" role="listbox" aria-label="${label}" hidden></div>`;
  const input = $(`${id}-in`), list = $(`${id}-list`);
  let found = [], at = -1;
  const show = () => {
    input.value = value ? items.find(([v]) => v === value)?.[1] ?? "" : "";
    box.querySelector(".ssel-x").hidden = !value;
    box.querySelector(".ssel-arrow").hidden = !!value;
  };
  const mark = () => {
    for (const [i, el] of [...list.querySelectorAll(".ssel-opt")].entries()) { el.classList.toggle("on", i === at); if (i === at) el.scrollIntoView({ block: "nearest" }); }
    if (at >= 0) input.setAttribute("aria-activedescendant", `${id}-${at}`);
    else input.removeAttribute("aria-activedescendant");
  };
  const open = (q) => {
    found = q ? items.filter(([, t]) => matches(q, t)) : [["", none], ...items];
    at = q ? (found.length ? 0 : -1) : Math.max(0, found.findIndex(([v]) => v === value));
    list.innerHTML = found.map(([v, t], i) => `<div class="ssel-opt${!v ? " muted" : v === value ? " sel" : ""}" role="option" id="${id}-${i}" aria-selected="${v === value}" data-i="${i}">${esc(t)}</div>`).join("") || `<div class="ssel-opt muted">Topilmadi</div>`;
    list.hidden = false;
    input.setAttribute("aria-expanded", "true");
    mark();
  };
  const close = () => { list.hidden = true; input.setAttribute("aria-expanded", "false"); at = -1; mark(); show(); };
  const pick = (v) => { value = v; close(); onPick(v); };
  input.oninput = (e) => { e.stopPropagation(); open(input.value); };
  input.onclick = () => { if (list.hidden) { input.select(); open(""); } };
  input.onblur = close; // yozib, tanlamay ketilsa, oldingi tanlov qaytadi
  input.onkeydown = (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (list.hidden) return open("");
      if (found.length) at = (at + (e.key === "ArrowDown" ? 1 : at < 0 ? 0 : -1) + found.length) % found.length;
      mark();
    } else if (e.key === "Enter") { e.preventDefault(); if (!list.hidden && at >= 0) pick(found[at][0]); }
    else if (e.key === "Escape") close();
  };
  list.onpointerdown = (e) => {
    e.preventDefault(); // fokus maydonda qoladi
    const el = e.target.closest("[data-i]");
    if (el && e.button === 0) pick(found[Number(el.dataset.i)][0]);
  };
  box.querySelector(".ssel-x").onclick = () => { pick(""); input.focus(); };
  show();
}
