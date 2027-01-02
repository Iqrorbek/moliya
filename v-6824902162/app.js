import { ask, outdated, expired } from "./net.js";
import { createChat } from "./chat.js";
import { groupPage, groupsPage, resetGroups } from "./groups.js";
import { $, esc, num, telText } from "./format.js";
import { homeBusy, homePage, resetHome } from "./home.js";
import { arrive, enter, jump, slidePill } from "./motion.js";
import "./place.js";
import "./glass.js";
import { ratingPage, resetRating } from "./rating.js";
import { reportsPage, resetReports } from "./reports.js";
import { activePage, allPage, archivePage, filterDue, keepShown, phoneColor, resetLists, shownStudent } from "./students.js";
import { resetSettings, settingsPage } from "./settings.js";
import { resetStudent, studentDraft, studentPage } from "./student.js";
import { dayNumber, farewell, hideWelcome, icon, store, welcome } from "./ui.js";

let db = null;
let user = null;

function noteCell(s) {
  const c = db.comments[s.id];
  const text = c?.last ?? s.eduComment;
  return `${text ? `<p>${esc(text)}</p>` : ""}<button class="note-btn" type="button" data-comments="${esc(s.id)}" title="Izohlar" aria-label="${esc(s.name)}: izohlar">${icon("msg", 19)}</button>`;
}

/* ---------- sahifalar ---------- */
const head = (title, sub = "") => {
  return `<div class="head"><div><h1>${title}</h1>${sub ? `<div class="sub">${sub}</div>` : ""}</div></div>`;
};
function archiveText() {
  const { failed, done, total } = db.archive.separate ? list : db.archive;
  if (failed) return "Arxivni yuklab bo'lmadi. Bir daqiqadan keyin sahifani yangilang (F5).";
  return total ? `Yuklanmoqda: ${num(done)} / ${num(total)}` : "Yuklanmoqda";
}

const PAGES = [
  ["", "home", "Bosh sahifa"],
  ["oquvchilar", "cap", "O'quvchilar"],
  ["guruhlar", "people", "Guruhlar"],
  ["faol", "alert", "Aktiv qarzdorlar"],
  ["arxiv", "archive", "Arxiv qarzdorlar"],
  ["reyting", "trophy", "Reyting"],
  ["hisobotlar", "chart", "Hisobotlar"],
  ["sozlamalar", "gear", "Sozlamalar"],
];
const route = () => location.hash.split("/").slice(1);
function drawNav() {
  const page = route()[0] ?? "";
  const cur = page === "guruh" ? "guruhlar" : page === "oquvchi" ? "oquvchilar" : page;
  const pages = PAGES.filter(([k]) => k !== "sozlamalar" || user?.admin);
  // Menyu har safar qayta chizilmaydi, faqat belgisi ko'chadi: shunda u sirg'alib o'tadi.
  const nav = $("nav"), key = pages.map(([k]) => k).join();
  if (nav.dataset.key !== key) {
    nav.dataset.key = key;
    nav.innerHTML = '<span class="nav-pill" aria-hidden="true"></span>' + pages.map(([k, ic, t]) => `<a href="#/${k}" data-k="${k}" title="${esc(t)}"><span class="ic">${icon(ic, ic === "people" ? 24 : 21)}</span><span class="lbl">${esc(t)}</span></a>`).join("");
  }
  for (const a of nav.querySelectorAll("a")) {
    const on = a.dataset.k === cur;
    a.classList.toggle("on", on);
    if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  }
  slidePill();
  $("tb-title").textContent = pages.find(([k]) => k === cur)?.[2] ?? "RF Moliya";
  const n = window.navigation;
  $("go-back").disabled = n ? !n.canGoBack : false;
  $("go-next").disabled = n ? !n.canGoForward : false;
}

let arxivShown = false;
function render(navOnly = false) {
  if (!user) return;
  drawNav();
  if (!db) return;
  const [page = "", id = "", tab = ""] = route();
  if (navOnly && chat.isOpen()) return void (stale = true); // yozilayotgan to'lov yoki izoh yopilib qolmasin
  if (navOnly && !page && homeBusy()) return;
  if (navOnly && page && (page !== "arxiv" || arxivShown)) return; // qidiruv yozilayotgan sahifaga tegilmaydi
  chat.close();
  if (page === "arxiv") needArchive();
  arxivShown = page === "arxiv" && db.archive.ready;
  if (page === "faol") activePage(app, head);
  else if (page === "arxiv") archivePage(app, head, archiveText());
  else if (page === "oquvchilar") allPage(app, head);
  else if (page === "oquvchi") studentPage(app, decodeURIComponent(id), tab);
  else if (page === "guruhlar") groupsPage(app, head);
  else if (page === "guruh") groupPage(app, head, decodeURIComponent(id));
  else if (page === "reyting") ratingPage(app, head);
  else if (page === "hisobotlar") reportsPage(app, head);
  else if (page === "sozlamalar" && user.admin) settingsPage(app, head);
  else homePage(app, user);
}

/* ---------- izohlar ---------- */
const app = {
  get db() { return db; },
  showLogin: () => showLogin(),
  noteCell,
  /** Bosh sahifadagi karta "Aktiv qarzdorlar" ni kerakli filtr bilan ochadi. */
  showDue: filterDue,
  redraw() { const y = scrollY; render(); jump(y); },
  /** O'quvchi sahifasida yangilangan ma'lumot ro'yxatlarda ham ko'rinadi. */
  update(student) {
    const { name, phone, phones, payDate, payDay, managerId, financier, debt, credit } = student;
    for (const x of [db.students.find((s) => s.id === student.id), db.newcomers.find((s) => s.id === student.id), shownStudent(student.id)]) if (x) Object.assign(x, { name, phone, phones, payDate, payDay, managerId, financier, debt, credit });
  },
  commented(student, last) { commented(student, last); chat.forget(); },
  paid,
};
function commented(student, last) {
  if (!db) return;
  if (last) db.comments[student.id] = { last };
  db.contactedSet.add(student.id);
  if (last) for (const el of document.querySelectorAll("[data-note]")) if (el.dataset.note === student.id) { el.querySelector("p")?.remove(); el.prepend(...noteText(last)); }
  for (const el of document.querySelectorAll("[data-ph]")) if (el.dataset.ph === student.id) el.className = `ph ${phoneColor(db, student)}`;
}
/** Olingan summa yozilgach: bosh sahifa va hisobot raqamlari qayta olinadi. */
let stale = false;
function paid(student) {
  if (!db) return;
  commented(student);
  stale = true;
  settle();
}
/** Ro'yxatni yangi balans bilan qayta chizadi; oyna ochiq bo'lsa, yopilishini kutadi. */
async function settle() {
  if (!user || !stale || chat.isOpen()) return;
  stale = false;
  const at = location.hash, y = scrollY;
  await load(false, true);
  if (chat.isOpen()) return void (stale = true);
  if (!db || location.hash !== at || route()[0] === "oquvchi") return;
  render();
  jump(y);
}
const chat = createChat({ onUnauthorized: () => showLogin(), onChange: commented, onPaid: paid, onClose: () => settle() });
/** Jadvaldagi oxirgi izoh matnini almashtiradi; tugma joyida qoladi, chunki oyna unga bog'langan. */
function noteText(text) {
  if (!text) return [];
  const p = document.createElement("p");
  p.textContent = text;
  return [p];
}
const openComments = (id, button) => {
  const student = db.students.find((s) => s.id === id) ?? shownStudent(id);
  if (student) chat.show(student, button);
};

/* ---------- ma'lumot va kirish ---------- */
/** Internetdagi serverda arxiv ro'yxati katta bo'lgani uchun faqat "Arxiv qarzdorlar" ochilganda olinadi. */
const list = { data: null, at: 0, loading: false, failed: false };
const ARCHIVE_MS = 30 * 60_000;
function joinArchive() {
  if (!db?.archive.separate || !list.data) return;
  const active = new Set(db.students.filter((s) => !s.archived).map((s) => s.id));
  db.students = [...db.students.filter((s) => !s.archived), ...list.data.students.filter((s) => !active.has(s.id))];
  db.managers = { ...list.data.managers, ...db.managers };
  db.comments = { ...list.data.comments, ...db.comments };
  for (const id of list.data.contacted) db.contactedSet.add(id);
  if (list.data.denied.length) db.denied = [...new Set([...db.denied, ...list.data.denied])];
  db.archive.ready = true;
}
async function needArchive(fresh = false) {
  if (!db?.archive.separate || list.loading || (!fresh && list.data && Date.now() - list.at < ARCHIVE_MS) || (list.failed && Date.now() - list.failed < 60_000)) return;
  Object.assign(list, { loading: true, failed: false });
  const who = user;
  let again = false;
  try {
    const res = await ask("/api/archive-list" + (fresh ? "?fresh" : ""));
    if (res.status === 401) return void showLogin();
    if (!res.ok) throw new Error();
    const data = await res.json(), notes = await ask("/api/archive-notes");
    if (!notes.ok) throw new Error();
    if (user !== who || !db) return; // shu orada boshqa xodim kirgan
    list.data = { ...data, ...await notes.json() };
    again = res.headers.has("X-Stale");
    list.at = Date.now();
  } catch { if (user === who) list.failed = Date.now(); }
  finally { list.loading = false; }
  if (!db || user !== who) return;
  joinArchive();
  if (route()[0] === "arxiv") {
    const typing = document.activeElement?.closest?.("input, select, textarea");
    if (!db.archive.ready) for (const el of document.querySelectorAll("[data-archive]")) el.textContent = archiveText();
    else if (!arxivShown || (!chat.isOpen() && !typing)) { const y = scrollY; render(); jump(y); }
  }
  if (again) needArchive(true);
}
let archiveTimer;
/** Arxiv orqa fonda tayyor bo'lguncha holatini so'rab turadi. */
function watchArchive() {
  clearTimeout(archiveTimer);
  if (!db?.archive.loading || db.archive.separate) return;
  archiveTimer = setTimeout(async () => {
    try {
      const res = await ask("/api/archive");
      if (res.status === 401) return showLogin();
      const state = await res.json();
      if (!db) return;
      if (!state.loading) return load(false, true);
      Object.assign(db.archive, state, { ready: db.archive.ready });
      for (const el of document.querySelectorAll("[data-archive]")) el.textContent = archiveText();
    } catch { /* keyingi urinishda */ }
    watchArchive();
  }, 2000);
}

function showLogin() {
  db = user = null;
  Object.assign(list, { data: null, at: 0, failed: false });
  chat.reset();
  resetLists();
  resetStudent();
  resetGroups();
  resetSettings();
  resetHome();
  resetRating();
  resetReports();
  clearTimeout(archiveTimer);
  hideWelcome();
  entered = false;
  $("view").innerHTML = "";
  $("app").hidden = true;
  $("login").hidden = false;
  $("login-error").textContent = expired() ? "Kirish muddati tugagan. Raqam va parolingiz bilan qayta kiring." : "";
  $("phone").focus();
}

function showLoading() {
  $("load-error").hidden = true;
  $("view").innerHTML = `<div class="card panel"><p class="empty" role="status">Edu tizimdan ma'lumot yuklanmoqda. Bir oz kuting.</p></div>`;
}

const opened = {
  get() { try { return sessionStorage.getItem("welcome"); } catch { return null; } },
  set(v) { try { sessionStorage.setItem("welcome", v); } catch { /* saqlanmasa ham mayli */ } },
};
/** Xodimni aniqlab, menyuni darrov chizadi; ro'yxatlar keyin yuklanadi. */
async function start(justLoggedIn = false) {
  try {
    const res = await ask("/api/me");
    if (!res.ok) throw new Error();
    user = await res.json();
    if (!user) return showLogin();
  } catch {
    $("login").hidden = true;
    $("app").hidden = false;
    fail("Server bilan aloqa yo'q. Dastur ishlayotganini tekshiring.");
    return void retry(() => start(justLoggedIn));
  }
  $("login").hidden = true;
  $("app").hidden = false;
  $("who").textContent = user.name;
  $("role").textContent = [user.admin ? "Admin" : "Menejer", telText(user.phone)].filter(Boolean).join(" · ");
  drawNav();
  // Kirganda, sayt yangi oynada ochilganda va yangi kunda chiqadi; F5 da qayta chiqmaydi.
  const mark = `${user.id}:${dayNumber()}`;
  if (justLoggedIn || opened.get() !== mark) welcome(user.firstName);
  opened.set(mark);
  await load();
}
let retryTimer;
/** Internet uzilgan bo'lsa, ma'lumot kelguncha har 10 soniyada o'zi qayta urinadi. */
function retry(run) {
  clearTimeout(retryTimer);
  retryTimer = setTimeout(() => { if (!db && $("login").hidden) run(); }, 10_000);
}
function fail(error) {
  $("load-error").hidden = !error;
  $("load-error").textContent = error;
  if (!db && error) $("view").innerHTML = `<div class="card panel"><p class="empty">Ma'lumot yuklanmadi. Internetni tekshiring. Dastur o'zi qayta urinyapti…</p></div>`;
}

let entered = false;
async function load(refresh = false, background = false, fresh = false) {
  let error = "";
  const slow = setTimeout(() => { if (!db) showLoading(); }, 300);
  try {
    const res = await ask("/api/data" + (refresh ? "?refresh" : fresh ? "?fresh" : ""));
    if (res.status === 401) return showLogin();
    const body = await res.json();
    if (!res.ok) error = body.error;
    else {
      db = body;
      keepShown(db.newcomers);
      if (user) {
        Object.assign(user, db.employee); // ism filial ro'yxatidagiga yangilangan bo'lishi mumkin
        $("who").textContent = user.name;
      }
      db.contactedSet = new Set(db.contacted);
      joinArchive();
      db.groupById = new Map(db.summary.groups.map((g) => [g.id, g]));
      $("denied").hidden = !db.denied.length;
      $("denied").textContent = `Edu tizimda sizga ruxsat berilmagan: ${db.denied.join(", ")}. Bu bo'limlar bu yerda ham ko'rinmaydi.`;
    }
  } catch {
    error = "Server bilan aloqa yo'q. Dastur ishlayotganini tekshiring.";
  } finally {
    clearTimeout(slow);
  }
  fail(error);
  if (error && !db) retry(() => load());
  watchArchive();
  if (db) render(background);
  if (db && !entered) { entered = true; enter(); } // birinchi ochilishda
  if (!error && db?.stale) freshen();
  return !error;
}
/** Eski ma'lumot ko'rsatilgan bo'lsa, edu tizimdan yangisi kelishi bilan almashtiradi. Yozilayotgan yoki belgilangan narsaga tegilmaydi. */
async function freshen() {
  if (!(await load(false, true, true)) || !db || chat.isOpen()) return;
  const page = route()[0] ?? "", typing = document.activeElement?.closest?.("input, select, textarea");
  if (!["faol", "arxiv", "oquvchilar", "guruhlar", "guruh"].includes(page) || typing || document.querySelector("#view .cb input:checked")) return;
  const y = scrollY;
  render();
  jump(y);
}

$("login-form").onsubmit = async (e) => {
  e.preventDefault();
  const btn = e.target.querySelector("button");
  btn.disabled = true;
  $("login-error").textContent = "";
  try {
    const res = await ask("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone: $("phone").value, code: $("code").value }),
    });
    if (res.ok) {
      e.target.reset();
      showPassword(false);
      start(true);
    } else $("login-error").textContent = (await res.json()).error;
  } catch {
    $("login-error").textContent = "Server bilan aloqa yo'q.";
  } finally {
    btn.disabled = false;
  }
};
$("logout").onclick = () => {
  openMenu(false);
  if (!user) return void leave();
  farewell(user.firstName, leave);
};
/** Tizimdan chiqaradi. Bo'lmasa xato matnini qaytaradi. */
async function leave() {
  try {
    const res = await ask("/api/logout", { method: "POST" });
    if (!res.ok) throw new Error();
    showLogin();
    return "";
  } catch {
    return "Chiqib bo'lmadi: server bilan aloqa yo'q.";
  }
}
$("view").addEventListener("click", (e) => {
  const c = e.target.closest("[data-comments]");
  if (c) openComments(c.dataset.comments, c);
});

/* ---------- qobiq ---------- */
const showPassword = (on) => {
  $("code").type = on ? "text" : "password";
  $("pw-eye").setAttribute("aria-pressed", on);
  $("pw-eye").setAttribute("aria-label", on ? "Parolni yashirish" : "Parolni ko'rsatish");
};
const openMenu = (on) => {
  $("app").classList.toggle("menu-open", on);
  $("burger").setAttribute("aria-expanded", on);
};
const setMini = (on) => {
  $("app").classList.toggle("mini", on);
  $("side-toggle").setAttribute("aria-label", on ? "Menyuni ochish" : "Menyuni yig'ish");
};
const line = (d) => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
$("pw-eye").innerHTML = line("M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z");
$("burger").innerHTML = line("M4 6h16M4 12h16M4 18h16");
$("side-toggle").innerHTML = line("M15 6l-6 6 6 6");
$("go-back").innerHTML = line("M20 12H4M11 5l-7 7 7 7");
$("go-next").innerHTML = line("M4 12h16M13 5l7 7-7 7");
$("logout").innerHTML = `${icon("logout", 16)}<span class="lbl">Chiqish</span>`;

$("pw-eye").onclick = () => showPassword($("code").type === "password");
$("burger").onclick = () => openMenu(true);
$("side-overlay").onclick = () => openMenu(false);
$("nav").onclick = (e) => { if (e.target.closest("a")) openMenu(false); };
addEventListener("keydown", (e) => { if (e.key === "Escape") openMenu(false); });
$("side-toggle").onclick = () => {
  const on = !$("app").classList.contains("mini");
  setMini(on);
  store.set("mini", on ? "1" : "");
};
$("go-back").onclick = () => history.back();
$("go-next").onclick = () => history.forward();

setMini(store.get("mini") === "1");
let lastPlace = route().slice(0, 2).join("/");
addEventListener("hashchange", () => {
  // Sayt yangilangan bo'lsa, boshqa sahifaga o'tganda yangi kod olinadi. Yozib qo'yilgan izoh bo'lsa, yo'qolmasligi uchun kutiladi.
  if (outdated && user && !chat.hasDraft() && !studentDraft()) return location.reload();
  render();
  arrive();
  // O'quvchi sahifasida faqat bo'lim almashsa, sahifa qayta chiqmaydi.
  const place = route().slice(0, 2).join("/");
  if (place !== lastPlace) enter();
  lastPlace = place;
});
start();
