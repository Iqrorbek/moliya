/** Reyting hisobi. Brauzer ishlatadi, testlar ham shu fayldan. */

/** Yozuvlarni xodimlar bo'yicha yig'adi: tushum, to'lovlar soni, bog'langan o'quvchilar (takrorsiz), kitoblar. */
export function tally(events) {
  const out = new Map();
  for (const e of events) {
    if (!out.has(e.who)) out.set(e.who, { sum: 0, pays: 0, books: 0, met: new Set() });
    const r = out.get(e.who);
    if (e.kind === "payment") { if (e.ok) { r.sum += e.amount; r.pays++; } } // edu tranzaksiyasida yo'q to'lov sanalmaydi
    else if (e.kind === "book") r.books++;
    else r.met.add(e.student_id);
  }
  return out;
}

/** 100 ball: tushum 50, bog'langan o'quvchilar 30, kitoblar 20. Har birida eng yaxshi natija to'liq ball oladi. */
export function rank(people, events) {
  const t = tally(events);
  const rows = people.map((p) => {
    const r = t.get(p.key);
    return { ...p, sum: r?.sum ?? 0, pays: r?.pays ?? 0, books: r?.books ?? 0, met: r?.met.size ?? 0 };
  });
  const best = (k) => Math.max(0, ...rows.map((r) => r[k]));
  const top = { sum: best("sum"), met: best("met"), books: best("books") };
  const part = (r, k, points) => (top[k] ? (points * r[k]) / top[k] : 0);
  for (const r of rows) r.score = Math.round((part(r, "sum", 50) + part(r, "met", 30) + part(r, "books", 20)) * 10) / 10;
  rows.sort((a, b) => b.score - a.score || b.sum - a.sum || a.name.localeCompare(b.name));
  rows.forEach((r, i) => { r.place = i + 1; });
  return rows;
}
