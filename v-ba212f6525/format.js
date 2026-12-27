/** Matn, pul, sana va telefon ko'rinishlari. */
export const $ = (id) => document.getElementById(id);
export const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const num = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, "\u00a0");
export const som = (n) => `${num(n)}\u00a0so'm`;
export const MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];
/** "2026-12-22" -> "22.12.2026" */
export const dmy = (d) => (d ? d.split("-").reverse().join(".") : "");
const local = (ms) => new Date(ms + 5 * 3_600_000).toISOString(); // Toshkent, yil bo'yi UTC+5
export const dateOf = (ms) => (ms ? local(ms).slice(0, 10) : "");
export const dateTime = (ms) => (ms ? `${dmy(dateOf(ms))} ${local(ms).slice(11, 16)}` : "");
export const telText = (p) => {
  const m = /^\+998(\d\d)(\d{3})(\d\d)(\d\d)$/.exec(p);
  return m ? `+998 ${m.slice(1).join(" ")}` : p;
};
export const tel = (p) => (p ? `<a href="tel:${esc(p)}">${esc(telText(p))}</a>` : "");
export const balanceHtml = (s) => {
  const b = s.credit - s.debt;
  const cls = b < 0 ? "debt" : b > 0 ? "credit" : "zero";
  return `<span class="${cls}">${b < 0 ? "-" : ""}${num(Math.abs(b))}</span> UZS`;
};
/** Berilgan kundan keyingi kun: "2026-12-31" -> "2027-01-01" */
export const nextDay = (day) => new Date(Date.parse(day + "T00:00:00Z") + 86_400_000).toISOString().slice(0, 10);
export const matches = (q, ...fields) => {
  const text = fields.join(" ").toLowerCase();
  const digits = q.replace(/\D/g, "");
  const phone = /^[\d\s+()-]+$/.test(q) && digits;
  return phone ? fields.some((f) => String(f).replace(/\D/g, "").includes(digits)) : text.includes(q.trim().toLowerCase());
};
/** Tanlash uchun menejerlar: faqat filialda hozir ishlaydiganlar. Ketganlarning ismi jadvalda ko'rinaveradi. */
export const team = (db) => Object.entries(db.managers).filter(([id]) => !db.staff || db.staff.includes(id)).sort((a, b) => a[1].localeCompare(b[1]));
