/** Izoh matnidagi summa. Brauzer ham, server ham shu qoidadan foydalanadi. */
const NB = "\u00a0";
const isYear = (d) => d.length === 4 && /^(19|20)/.test(d);
const PHONE = /(?<!\d)(?:\+?998[\s-]?)?\(?\d{2}\)?[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}(?!\d)/g;
const DATE = /(?<!\d)\d{1,2}[./-]\d{1,2}[./-](?:\d{4}|\d{2})(?!\d)/g;
const SHORT = /\d[\d\s.,]*(?:ming|min|mln|mlrd|million|milliard|тыс|минг|млн|миллион|k)(?![\p{L}\p{N}])/iu;
export const MIN_SUM = 1000;
export const MAX_SUM = 99_999_999;

/** {amount} yoki {error}. */
export function readSum(text) {
  const t = text.replace(DATE, " | ").replace(PHONE, " | ");
  if (SHORT.test(t)) return { error: "Summani to'liq raqam bilan yozing, masalan 150 000" };
  const found = (t.match(/(?<![\d.,])(?:\d{1,3}(?:[\s.,]\d{3})+|\d+)(?!\d)/g) ?? [])
    .filter((x) => !isYear(x)).map((x) => Number(x.replace(/\D/g, ""))).filter((n) => n >= MIN_SUM);
  if (!found.length) return { error: "Olingan summani yozing, masalan 150 000" };
  if (found.length > 1) return { error: "Izohda bir nechta summa bor. Faqat olingan summani yozing" };
  return found[0] > MAX_SUM ? { error: "Summa juda katta. Tekshirib, qayta yozing" } : { amount: found[0] };
}

/** Yozilayotgan raqamlarni xonalarga ajratadi; yil va telefon raqamlariga tegmaydi. */
export const groupSums = (text) => text.replace(/(?<![\d+.,:/-])\d[\d\u00a0]*/g, (run) => {
  const d = run.replaceAll(NB, "");
  const tail = run.endsWith(NB) ? NB : "";
  return (d.length < 4 || d.length > 8 || d[0] === "0" || isYear(d) ? d : d.replace(/\B(?=(\d{3})+$)/g, NB)) + tail;
});
