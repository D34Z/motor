// Genera fonts/motor.ttf, la tipografía del cuadro. Uso: node tools/make-font.mjs
// Cada letra son trazos sobre una rejilla con esquinas a 45 grados; aquí se engordan, se inclinan y se guardan como TTF.
import fs from 'node:fs';

const T = 128, H = 572, C = 112, W = 400, SKEW = 0.2, GAP = 88, UPM = 1000;
const Y = { t: H, u: H - C, v: H / 2 + C, m: H / 2, w: H / 2 - C, d: C, b: 0 };
// "xy xy": x = l a c e r (izquierda a derecha), y = t u v m w d b (arriba a abajo). "o" cierra el trazo, "-" lo deja sin remate.
const G = {
  0: ['o at et ru rd eb ab ld lu'], 1: [220, 'lu at ab'], 2: ['lt et ru rv em am lw lb rb'], 3: ['lt et ru rv em', 'cm em rw rd eb lb'],
  4: ['lt lv am rm', 'rt rb'], 5: ['rt lt lm em rw rd eb lb'], 6: ['rt at lu ld ab eb rd rw em lm'], 7: ['lt rt ru ad ab'],
  8: ['o at et ru rv em am lv lu', 'o am em rw rd eb ab ld lw'], 9: ['rm am lv lu at et ru rd eb lb'],
  A: ['lb lu at et ru rb', 'lm rm'], B: ['o lt et ru rv em lm', 'o lm em rw rd eb lb'], C: ['rt at lu ld ab rb'], D: ['o lt et ru rd eb lb'],
  E: [360, 'rt lt lb rb', 'lm em'], F: [360, 'rt lt lb', 'lm em'], G: ['rt at lu ld ab rb rm cm'], H: ['lt lb', 'rt rb', 'lm rm'], I: [0, 'lt lb'],
  J: ['rt rd eb ab ld'], K: ['lt lb', 'lm cm ru rt', '-cm rd', 'rd rb'], L: [340, 'lt lb rb'], M: [560, 'lb lu at et ru rb', 'ct cb'],
  N: [430, 'lb lt', 'rt rb', '-lt rb'], O: ['o at et ru rd eb ab ld lu'], P: ['lb lt et ru rv em lm'], Q: ['o at et ru rd eb ab ld lu', '-cw rb'],
  R: ['lb lt et ru rv em lm', 'cm em rw rb'], S: ['rt at lu lv am em rw rd eb lb'], T: ['lt rt', 'ct cb'], U: ['lt ld ab eb rd rt'],
  V: ['lt lv cb rv rt'], W: [560, 'lt ld ab eb rd rt', 'cm cb'], X: ['lt lu rd rb', 'rt ru ld lb'], Y: ['lt lv am em rv rt', 'cm cb'], Z: ['lt rt ru ld lb rb'],
  '.': [0, 'lb lb'], ':': [0, 'lb lb', 'lv lv'], ',': [30, '-rb lz'], '-': [230, 'lm rm'], '+': [300, 'lm rm', 'cv cw'], '/': [260, '-rt lb'], '×': [300, '-lv rd', '-rv ld'],
};
const ACCENT = { Á: 'A', É: 'E', Í: 'I', Ó: 'O', Ú: 'U', Ñ: 'N', Ü: 'U', Ö: 'O' };

const area = (p) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0);
const cw = (p) => (area(p) > 0 ? p.slice().reverse() : p); // TrueType: contorno exterior en sentido horario
function side(p, closed, s) { // desplaza la línea media T/2 hacia un lado, con ingletes
  const n = p.length, dir = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; }, out = [], h = s * T / 2;
  for (let i = 0; i < n; i++) {
    const q = p[i], A = i || closed ? dir(p[(i - 1 + n) % n], q) : null, B = i < n - 1 || closed ? dir(q, p[(i + 1) % n]) : null, a = A || B, b = B || A;
    const na = [-a[1], a[0]], nb = [-b[1], b[0]], k = 1 + na[0] * nb[0] + na[1] * nb[1], f = h / Math.max(k, 0.35);
    out.push([q[0] + (na[0] + nb[0]) * f, q[1] + (na[1] + nb[1]) * f]);
  }
  return out;
}
function stroke(spec, w) {
  const X = { l: 0, a: Math.min(C, w), c: w / 2, e: Math.max(0, w - C), r: w };
  const closed = spec.startsWith('o '), raw = spec.startsWith('-'), z = { ...Y, z: -150 };
  let p = spec.replace(/^(o |-)/, '').split(' ').map((q) => [X[q[0]], z[q[1]]]);
  if (closed) { const a = side(p, true, 1), b = side(p, true, -1), [o, i] = Math.abs(area(a)) > Math.abs(area(b)) ? [a, b] : [b, a]; return [cw(o), cw(i).reverse()]; }
  if (p.length === 2 && p[0].join() === p[1].join()) { const [x, y] = p[0], r = T / 2; return [cw([[x - r, y - r], [x + r, y - r], [x + r, y + r], [x - r, y + r]])]; }
  if (!raw) { // remate cuadrado
    const ext = (a, b) => { const L = Math.hypot(a[0] - b[0], a[1] - b[1]); return [a[0] + (a[0] - b[0]) / L * T / 2, a[1] + (a[1] - b[1]) / L * T / 2]; };
    p = p.slice(); const n = p.length, s = ext(p[0], p[1]), e = ext(p[n - 1], p[n - 2]); p[0] = s; p[n - 1] = e;
  }
  return [cw(side(p, false, 1).concat(side(p, false, -1).reverse()))];
}
function glyph(ch) {
  const base = ACCENT[ch] || ch, def = G[base], w = typeof def[0] === 'number' ? def[0] : W;
  let cs = def.filter((d) => typeof d === 'string').flatMap((d) => stroke(d, w));
  const top = H + T / 2 + 50, box = (x0, x1, y0, y1, k = 0) => cw([[x0, y0], [x1, y0], [x1 + k, y1], [x0 + k, y1]]);
  if ('ÁÉÍÓÚ'.includes(ch)) cs.push(box(w / 2 - 60, w / 2 + 50, top, top + 110, 70));
  if (ch === 'Ñ') cs.push(box(w / 2 - 150, w / 2 + 150, top, top + 85));
  if ('ÜÖ'.includes(ch)) cs.push(box(w / 2 - 140, w / 2 - 40, top, top + 95), box(w / 2 + 40, w / 2 + 140, top, top + 95));
  const off = GAP / 2 + T / 2;
  cs = cs.map((c) => c.map(([x, y]) => [Math.round(x + off + (y + T / 2) * SKEW - 40), Math.round(y + T / 2)]));
  return { cs, adv: Math.round(w + T + GAP) };
}

/* ---------- escritura del TTF ---------- */
const chars = [...Object.keys(G), ...Object.keys(ACCENT)];
const glyphs = [{ cs: [], adv: 500 }, { cs: [], adv: 260 }], map = new Map([[32, 1], [160, 1]]);
for (const ch of chars) { const id = glyphs.push(glyph(ch)) - 1; map.set(ch.codePointAt(0), id); const lo = ch.toLowerCase(); if (lo !== ch) map.set(lo.codePointAt(0), id); }
map.set(0x2212, map.get(45));
const B = () => { const a = []; const o = { a, u8: (v) => (a.push(v & 255), o), u16: (v) => (a.push(v >> 8 & 255, v & 255), o), u32: (v) => o.u16(v >>> 16).u16(v & 65535), str: (s) => { for (const c of s) a.push(c.charCodeAt(0)); return o; } }; return o; };
const glyf = B(), loca = B(), hmtx = B(); let mp = 0, mc = 0, bb = [9e3, 9e3, -9e3, -9e3], lsbMin = 9e3, ext = 0, advMax = 0;
for (const g of glyphs) {
  loca.u32(glyf.a.length); const pts = g.cs.flat(); advMax = Math.max(advMax, g.adv);
  if (!pts.length) { hmtx.u16(g.adv).u16(0); continue; }
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), b = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  bb = [Math.min(bb[0], b[0]), Math.min(bb[1], b[1]), Math.max(bb[2], b[2]), Math.max(bb[3], b[3])]; lsbMin = Math.min(lsbMin, b[0]); ext = Math.max(ext, b[2]);
  mp = Math.max(mp, pts.length); mc = Math.max(mc, g.cs.length); hmtx.u16(g.adv).u16(b[0]);
  glyf.u16(g.cs.length); b.forEach((v) => glyf.u16(v)); let e = -1; for (const c of g.cs) glyf.u16(e += c.length); glyf.u16(0);
  pts.forEach(() => glyf.u8(1)); let q = 0; for (const x of xs) { glyf.u16(x - q); q = x; } q = 0; for (const y of ys) { glyf.u16(y - q); q = y; }
  while (glyf.a.length % 4) glyf.u8(0);
}
loca.u32(glyf.a.length);
const codes = [...map].sort((a, b) => a[0] - b[0]), segs = codes.length + 1, p2 = 2 ** Math.floor(Math.log2(segs));
const sub = B().u16(4).u16(16 + segs * 8).u16(0).u16(segs * 2).u16(p2 * 2).u16(Math.log2(p2)).u16(segs * 2 - p2 * 2);
codes.forEach(([c]) => sub.u16(c)); sub.u16(65535).u16(0); codes.forEach(([c]) => sub.u16(c)); sub.u16(65535); codes.forEach(([c, g]) => sub.u16(g - c)); sub.u16(1); for (let i = 0; i < segs; i++) sub.u16(0);
const cmap = B().u16(0).u16(1).u16(3).u16(1).u32(12); cmap.a.push(...sub.a);
const n = glyphs.length, asc = 960, desc = -200;
const head = B().u32(0x10000).u32(0x10000).u32(0).u32(0x5f0f3cf5).u16(3).u16(UPM).u32(0).u32(0xe0000000).u32(0).u32(0xe0000000); bb.forEach((v) => head.u16(v)); head.u16(0).u16(8).u16(2).u16(1).u16(0);
const hhea = B().u32(0x10000).u16(asc).u16(desc).u16(0).u16(advMax).u16(lsbMin).u16(0).u16(ext).u16(1).u16(0).u16(0); for (let i = 0; i < 5; i++) hhea.u16(0); hhea.u16(n);
const maxp = B().u32(0x10000).u16(n).u16(mp).u16(mc).u16(0).u16(0).u16(2); for (let i = 0; i < 8; i++) maxp.u16(0);
const os2 = B().u16(4).u16(560).u16(700).u16(5).u16(0); [650, 600, 0, 75, 650, 600, 0, 350, 50, 300, 0].forEach((v) => os2.u16(v)); for (let i = 0; i < 10; i++) os2.u8(0);
os2.u32(1).u32(0).u32(0).u32(0).str('MOTR').u16(0x40).u16(32).u16(0x2212).u16(asc).u16(desc).u16(0).u16(asc).u16(-desc).u32(1).u32(0).u16(H + T).u16(H + T).u16(0).u16(32).u16(1);
const names = [[1, 'Motor'], [2, 'Regular'], [3, 'Motor 1'], [4, 'Motor'], [5, 'Version 1.0'], [6, 'Motor-Regular']], name = B().u16(0).u16(names.length).u16(6 + names.length * 12), text = B();
for (const [id, s] of names) { name.u16(3).u16(1).u16(0x409).u16(id).u16(s.length * 2).u16(text.a.length); for (const c of s) text.u16(c.charCodeAt(0)); } name.a.push(...text.a);
const post = B().u32(0x30000).u32(0).u16(-100).u16(50).u32(0).u32(0).u32(0).u32(0).u32(0);
const tables = Object.entries({ 'OS/2': os2, cmap, glyf, head, hhea, hmtx, loca, maxp, name, post }), sum = (a) => { let s = 0; for (let i = 0; i < a.length; i += 4) s = (s + ((a[i] << 24 | (a[i + 1] || 0) << 16 | (a[i + 2] || 0) << 8 | (a[i + 3] || 0)) >>> 0)) >>> 0; return s; };
const file = B().u32(0x10000).u16(tables.length).u16(128).u16(3).u16(tables.length * 16 - 128); let at = 12 + tables.length * 16, headAt = 0;
for (const [k, t] of tables) { if (k === 'head') headAt = at; file.str(k).u32(sum(t.a)).u32(at).u32(t.a.length); at += (t.a.length + 3) & ~3; }
for (const [, t] of tables) { file.a.push(...t.a); while (file.a.length % 4) file.u8(0); }
const buf = Buffer.from(file.a); buf.writeUInt32BE((0xb1b0afba - sum(file.a)) >>> 0, headAt + 8);
fs.mkdirSync('fonts', { recursive: true }); fs.writeFileSync('fonts/motor.ttf', buf); console.log(n, 'glifos,', buf.length, 'bytes');
