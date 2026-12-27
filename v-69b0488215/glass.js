/** Suzib turgan shishalar (orqaga/oldinga chizig'i, tepaga tugmasi) chetida yorug'lik sinishi. Yuklanmasa, oddiy xira shisha qoladi. */
const plain = matchMedia("(prefers-reduced-transparency: reduce)");

/* 1. Sinish: SVG filtr orqali. backdrop-filter ichida SVG filtrni hozircha faqat Chromium (Chrome, Edge, Opera) chizadi */
const BENT = { '.hist-nav': { rim: 16, power: 22, blur: 5 }, '.to-top': { rim: 14, power: 18, blur: 4 } };
const chromium = !!navigator.userAgentData?.brands?.some((b) => b.brand === 'Chromium');
const NS = 'http://www.w3.org/2000/svg';
let defs = null, count = 0;

// Har nuqta uchun: chetga yaqin joyda rasm ichkariga qarab siljiydi (R: gorizontal, G: vertikal)
function lensMap(w, h, r, rim) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x2 = c.getContext('2d'), img = x2.createImageData(w, h), d = img.data;
  for (let y = 0, i = 0; y < h; y++) {
    for (let x = 0; x < w; x++, i += 4) {
      const px = x + 0.5 - w / 2, py = y + 0.5 - h / 2;
      const qx = Math.abs(px) - (w / 2 - r), qy = Math.abs(py) - (h / 2 - r);
      const ox = Math.max(qx, 0), oy = Math.max(qy, 0), len = Math.hypot(ox, oy);
      const depth = r - len - Math.min(Math.max(qx, qy), 0);          // chetdan ichkariga masofa
      const t = depth <= 0 ? 1 : Math.max(0, 1 - depth / rim), k = t * t;
      let nx = 0, ny = 0;
      if (len > 0) { nx = ox / len; ny = oy / len; } else if (qx > qy) nx = 1; else ny = 1;
      d[i] = 127.5 - Math.sign(px) * nx * k * 127.5;
      d[i + 1] = 127.5 - Math.sign(py) * ny * k * 127.5;
      d[i + 2] = 127; d[i + 3] = 255;
    }
  }
  x2.putImageData(img, 0, 0);
  return c.toDataURL();
}
function make(tag, attrs, parent) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  parent.append(e);
  return e;
}
const lenses = new WeakMap();
function bend(el, o) {
  const w = el.offsetWidth, h = el.offsetHeight;
  let L = lenses.get(el);
  if (!w || !h || (L && L.w === w && L.h === h)) return;
  if (!L) {
    if (!defs) { const s = make('svg', { width: 0, height: 0, 'aria-hidden': 'true', class: 'lens-map' }, document.body); defs = make('defs', {}, s); }
    const id = `lg${++count}`;
    const f = make('filter', { id, filterUnits: 'userSpaceOnUse', primitiveUnits: 'userSpaceOnUse', x: 0, y: 0, 'color-interpolation-filters': 'sRGB' }, defs);
    const map = make('feImage', { x: 0, y: 0, preserveAspectRatio: 'none', result: 'map' }, f);
    make('feDisplacementMap', { in: 'SourceGraphic', in2: 'map', scale: o.power * 2, xChannelSelector: 'R', yChannelSelector: 'G' }, f);
    L = { id, f, map };
    lenses.set(el, L);
  }
  L.w = w; L.h = h;
  for (const e of [L.f, L.map]) { e.setAttribute('width', w); e.setAttribute('height', h); }
  L.map.setAttribute('href', lensMap(w, h, Math.min(w, h) / 2, o.rim));
  // Telefonda .hist-nav shisha emas, shuning uchun faqat CSS ham shisha qilganda qo'yiladi
  el.style.backdropFilter = '';
  if (getComputedStyle(el).backdropFilter !== 'none') el.style.backdropFilter = `url(#${L.id}) blur(${o.blur}px) saturate(1.7)`;
}
let timer = 0;
const ro = new ResizeObserver(() => { clearTimeout(timer); timer = setTimeout(lens, 120); });
const watched = new WeakSet();
function lens() {
  if (!chromium || plain.matches) return;
  for (const sel in BENT) for (const el of document.querySelectorAll(sel)) {
    if (!watched.has(el)) { watched.add(el); ro.observe(el); }
    bend(el, BENT[sel]);
  }
}

lens();
new MutationObserver(lens).observe(document.body, { childList: true });
