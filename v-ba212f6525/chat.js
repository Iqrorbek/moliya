import { ask } from "./net.js";
/** Izoh oynasi: bosilgan belgi yonida ochiladigan kichik suhbat. */
import { bookButton, composerHtml, createComposer, paymentParts, unsaved } from "./compose.js";
import { dateTime, esc } from "./format.js";

const WIDTH = 560, HEIGHT = 600, GAP = 8;

export function createChat({ onUnauthorized, onChange, onPaid, onClose }) {
  let open = null; // { student, el, anchor, form }
  const drafts = new Map(); // oyna yopilsa ham yozilayotgan matn yo'qolmaydi
  const cache = new Map(); // o'quvchi -> edu izohlari, sahifa yangilanguncha
  const unsent = new Map();
  const paid = new Map();

  const part = (name) => open.el.querySelector(`[data-p="${name}"]`);
  const message = (who, at, text, mine, extra = "", title = "") =>
    `<div class="chat-msg${mine ? " mine" : ""}"><div class="chat-who"><b>${esc(who || "Edu tizim")}</b><span>${dateTime(at)}</span></div>${title ? `<div>${title}</div>` : ""}${text ? `<div class="chat-txt">${esc(text)}</div>` : ""}${extra}</div>`;

  function draw(student) {
    if (open?.student !== student) return;
    const edu = cache.get(student.id);
    const own = (unsent.get(student.id) ?? []).map((c) => ({ ...c, unsent: true }));
    const mid = part("mid");
    if (!edu) return void (mid.innerHTML = `<p class="muted chat-none" role="status">Yuklanmoqda…</p>`);
    const all = [...(edu.comments ?? []), ...own, ...(paid.get(student.id) ?? []).map((p) => ({ ...p, pay: paymentParts(p) }))].sort((a, b) => a.at - b.at);
    const top = [
      edu.error ? `<p class="err">${esc(edu.error)}</p>` : "",
      !edu.error && !edu.exact ? `<p class="err">Edu tizimdagi izohlarni olib bo'lmadi. O'rniga davomat va muzlatish yozuvlari ko'rsatilyapti.</p>` : "",
      student.eduComment ? message("O'quvchi kartasidagi izoh", 0, student.eduComment, false) : "",
    ].join("");
    mid.innerHTML = top + all.map((c) => c.pay ? message(c.author, c.at, c.text, c.mine, c.pay.foot, c.pay.title) : message(c.author, c.at, c.text, c.mine,
      c.unsent ? `<div class="chat-unsent">Edu tizimga yuborilmagan${c.mine ? ` <button class="lnk" type="button" data-send="${c.id}">Yuborish</button>` : ""}</div>`
        : c.about ? `<div class="chat-about">${esc(c.about)}</div>` : "")).join("") || `<p class="muted chat-none">Edu tizimda ham hali izoh yozilmagan.</p>`;
    mid.scrollTop = mid.scrollHeight;
  }

  async function loadEdu(student, fresh = false) {
    if (cache.has(student.id) && !fresh) return draw(student);
    let result;
    try {
      const res = await ask(`/api/edu-comments?student=${encodeURIComponent(student.id)}`);
      if (res.status === 401) return onUnauthorized();
      result = await res.json();
    } catch {
      result = { error: "Server bilan aloqa yo'q." };
    }
    cache.set(student.id, result);
    draw(student);
    if (result.error) cache.delete(student.id); // keyingi ochilishda qayta so'raladi
  }

  /** Muvaffaqiyatda true. Xato matni oynada chiqadi. */
  async function request(student, data, path = "/api/comments") {
    const error = (text) => { if (open?.student === student) open.form.error(text); };
    try {
      const res = data
        ? await ask(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...data, studentId: student.id }) })
        : await ask(`/api/comments?student=${encodeURIComponent(student.id)}`);
      if (res.status === 401) { onUnauthorized(); return false; }
      const body = await res.json();
      if (!res.ok) { error(body.error); return false; }
      unsent.set(student.id, body.unsent);
      paid.set(student.id, body.payments);
      if (data) {
        error(body.warning ?? "");
        onChange(student, body.last);
        await loadEdu(student, true);
      } else draw(student);
      return true;
    } catch {
      error(data ? "Server bilan aloqa yo'q. Izoh saqlanmagan bo'lishi mumkin." : "Server bilan aloqa yo'q.");
      return false;
    }
  }

  function place() {
    const { el, anchor } = open;
    const w = Math.min(WIDTH, innerWidth - 2 * GAP), h = Math.min(HEIGHT, innerHeight - 2 * GAP);
    const a = anchor.getBoundingClientRect();
    const clamp = (v, max) => Math.max(GAP, Math.min(v, max - GAP));
    Object.assign(el.style, {
      width: `${w}px`, height: `${h}px`,
      left: `${clamp(a.left - w - GAP, innerWidth - w)}px`,
      top: `${clamp(a.top + a.height / 2 - h / 2, innerHeight - h)}px`,
    });
  }

  function close(focus = true) {
    if (!open) return;
    const { el, anchor, back } = open;
    open = null;
    back.remove();
    anchor.classList.remove("on");
    el.remove();
    if (focus && anchor.isConnected) anchor.focus();
    onClose();
  }

  /** Yozuv saqlangach: ro'yxatni va oynadagi yozuvlarni yangilaydi. */
  async function saved(student, body, kind) {
    if (kind === "payment") {
      onPaid(student);
      await Promise.all([request(student), loadEdu(student, true)]);
    } else {
      unsent.set(student.id, body.unsent);
      paid.set(student.id, body.payments);
      onChange(student, body.last);
      await loadEdu(student, true);
    }
  }
  const userClose = (focus) => { if (!open?.form.busy()) close(focus); };

  function show(student, anchor) {
    const same = open?.anchor === anchor;
    if (open?.form.busy()) return;
    close();
    if (same) return; // shu belgi qayta bosildi
    const el = document.createElement("div");
    el.className = "chat";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-label", `${student.name}: izohlar`);
    el.innerHTML = `<div class="chat-top"><b>${esc(student.name)}</b>${bookButton}<button class="chat-x" type="button" aria-label="Yopish">✕</button></div>
      <div class="chat-mid" data-p="mid" tabindex="0" aria-label="Izohlar"></div>
      ${composerHtml()}`;
    const back = document.createElement("div"); // orqa fon xiralashadi, bosilsa oyna yopiladi
    back.className = "chat-back";
    open = { student, el, anchor, back };
    anchor.classList.add("on");
    document.body.append(back, el);
    place();
    const form = open.form = createComposer(el, { student, drafts, unauthorized: onUnauthorized, saved: (body, kind) => saved(student, body, kind) });
    el.querySelector(".chat-x").onclick = () => userClose();
    part("mid").onclick = async (e) => {
      const b = e.target.closest("[data-send]");
      if (!b) return;
      b.disabled = true;
      await request(student, { id: Number(b.dataset.send) }, "/api/comments/send");
      b.disabled = false;
    };
    draw(student);
    form.focus();
    request(student);
    loadEdu(student);
  }

  addEventListener("keydown", (e) => { if (e.key === "Escape") userClose(); });
  addEventListener("resize", () => open && (open.anchor.isConnected ? place() : close(false)));
  document.addEventListener("pointerdown", (e) => {
    if (open && !open.el.contains(e.target) && !open.anchor.contains(e.target)) userClose(false);
  });

  return {
    show,
    close: () => close(false),
    isOpen: () => !!open,
    forget: () => cache.clear(),
    hasDraft: () => unsaved(drafts),
    reset() { close(false); drafts.clear(); cache.clear(); unsent.clear(); paid.clear(); },
  };
}
