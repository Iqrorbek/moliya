/** Bo'sh bo'lsa, server sahifa bilan bir manzilda (cookie ishlaydi). GitHub nusxasida chiqar.ts server manzilini yozadi, kirish belgisi esa shu brauzerda turadi. */
const SERVER = "https://trsrwiptregwcooqebtm.supabase.co/functions/v1/rf-moliya";
let memory = "";
const token = {
  get() { try { return localStorage.getItem("moliya-kirish") || memory; } catch { return memory; } },
  set(v) { memory = v; try { if (v) localStorage.setItem("moliya-kirish", v); else localStorage.removeItem("moliya-kirish"); } catch { /* sahifa yopilguncha ishlaydi */ } },
};
/** Chiqish bosilganda belgi o'chadi. Kirish oynasida belgi hali tursa, demak kirish muddati tugagan. */
export const expired = () => !!token.get();
async function send(url, options = {}) {
  if (!SERVER) return fetch(url, options);
  const mark = token.get();
  const res = await fetch(SERVER + url, { ...options, headers: { ...options.headers, ...(mark && { Authorization: `Bearer ${mark}` }) } });
  if (res.ok && url === "/api/login") token.set((await res.clone().json()).token);
  if (res.ok && url === "/api/logout") token.set("");
  return res;
}
/** Bepul server ba'zan ishni yarmida uzadi. Faqat o'qish qayta so'raladi. */
const cut = (res, options) => SERVER && [502, 504, 546].includes(res.status) && (options?.method ?? "GET") === "GET" && !res.headers.get("X-App-Version");

let version = null;
/** Sayt yangilangan, bu sahifa esa eski kod bilan ochiq turibdi. */
export let outdated = false;

/** Server "hali yuklanyapti" desa, tayyor bo'lguncha o'zi qayta so'raydi. Bunday javobda server hech narsa yozmagan bo'ladi. */
export async function ask(url, options) {
  for (let i = 0; ; i++) {
    const res = await send(url, options), now = res.headers.get("X-App-Version");
    if (now) outdated = (version ??= now) !== now;
    if (cut(res, options) ? i >= 3 : res.status !== 503 || !res.headers.has("X-Loading") || i === 9) return res;
    await new Promise((go) => setTimeout(go, Math.min(400 * (i + 1), 2000)));
  }
}
