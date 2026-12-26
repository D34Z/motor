// Cuadro completo de cada coche: salpicadero, velocímetro, cuentavueltas, relojes, testigos y pantallas, colocados como en el de verdad.
// En horizontal se dibuja en un lienzo de 1200 x 452. En vertical las mismas piezas se apilan solas.

import { FACES, TAU, RAD, clamp, W, CHROME, SILVER, BLACK, DARK, DIN, dial, disc, ray, label, number, needle, sheen, box, vgrad, speed } from './faces.js';

const LW = 1200, LH = 452;

/* ---------- materiales del salpicadero ---------- */
let seed = 1; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const MAT = {
  grain(g, a, b, c, d) { for (let i = 0; i < 5000; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.028)' : 'rgba(0,0,0,.16)'; g.fillRect(a + rnd() * (c - a), b + rnd() * (d - b), 2.4, 1.6); } },
  leather(g, a, b, c, d) { g.lineWidth = 1; for (let i = 0; i < 1500; i++) { const x = a + rnd() * (c - a), y = b + rnd() * (d - b), t = rnd() * 6; g.strokeStyle = i % 2 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.25)'; g.beginPath(); g.arc(x, y, 4 + rnd() * 5, t, t + 2); g.stroke(); } },
  wood(g, a, b, c, d) { for (let y = b, i = 0; y < d; y += 2.2, i++) { g.strokeStyle = `rgba(${i % 3 ? '20,8,2' : '190,120,70'},${(0.1 + rnd() * 0.22).toFixed(2)})`; g.lineWidth = 0.8 + rnd() * 1.6; g.beginPath(); for (let x = a; x <= c + 30; x += 30) g.lineTo(x, y + Math.sin(x / 170 + y / 60) * 7 + Math.sin(x / 47 + y / 23) * 1.6); g.stroke(); } },
  brushed(g, a, b, c, d) { for (let y = b; y < d; y += 1.3) { g.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.09)'; g.fillRect(a, y, c - a, 1); } },
  carbon(g, a, b, c, d) { const q = 9; for (let y = b, j = 0; y < d; y += q, j++) for (let x = a, i = 0; x < c; x += q, i++) if ((i + j) % 2) { g.fillStyle = 'rgba(255,255,255,.04)'; g.fillRect(x, y, q, q); } },
  paint(g, a, b, c, d) { g.fillStyle = vgrad(g, b, d, 'rgba(255,255,255,.28)', 'rgba(0,0,0,.28)'); g.fillRect(a, b, c - a, d - b); g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(a, b + (d - b) * 0.05, c - a, 5); },
};
/** Formas del hueco del cuadro en horizontal. */
const SHAPE = {
  arch(g) { g.moveTo(16, 470); g.bezierCurveTo(16, 170, 190, 6, 600, 6); g.bezierCurveTo(1010, 6, 1184, 170, 1184, 470); },
  wide(g) { g.moveTo(8, 470); g.bezierCurveTo(8, 60, 130, 8, 600, 8); g.bezierCurveTo(1070, 8, 1192, 60, 1192, 470); },
  box(g) { g.roundRect(12, 10, 1176, 434, 26); },
  humps(g) { g.moveTo(10, 470); g.bezierCurveTo(0, 90, 180, 60, 330, 60); g.bezierCurveTo(440, 60, 430, 5, 600, 5); g.bezierCurveTo(770, 5, 760, 60, 870, 60); g.bezierCurveTo(1020, 60, 1200, 90, 1190, 470); },
};
function backdrop(g, c, V, port, H) {
  const { mat = 'grain', c1 = '#26282a', c2 = '#101112', shape, in1 = '#131415', in2 = '#070808', trim, tw = 3, inMat } = c.bg || {}, [a, b, x, y] = V; seed = 7;
  g.fillStyle = vgrad(g, b, y, c1, c2); g.fillRect(a, b, x - a, y - b); MAT[mat]?.(g, a, b, x, y); if (!shape) return;
  g.beginPath(); if (port) g.roundRect(5, 5, 590, H - 10, 56); else SHAPE[shape](g); g.closePath();
  g.save(); g.shadowColor = 'rgba(0,0,0,.8)'; g.shadowBlur = 24; g.fillStyle = vgrad(g, 0, port ? H : LH, in1, in2); g.fill(); g.restore();
  if (inMat) { g.save(); g.clip(); MAT[inMat](g, 0, 0, port ? 600 : LW, port ? H : 470); g.restore(); }
  g.strokeStyle = trim || 'rgba(255,255,255,.1)'; g.lineWidth = tw; g.stroke();
}

/* ---------- símbolos ---------- */
/** Dibuja un símbolo centrado en una caja de lado 1. */
function icon(g, k, x, y, z, c) {
  g.save(); g.translate(x, y); g.scale(z, z); g.strokeStyle = g.fillStyle = c; g.lineWidth = 0.09; g.lineJoin = g.lineCap = 'round'; const L = (...p) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
  switch (k) {
    case 'fuel': g.strokeRect(-0.32, -0.4, 0.4, 0.8); g.fillRect(-0.24, -0.3, 0.24, 0.22); L(-0.42, 0.42, 0.18, 0.42); L(0.08, -0.05, 0.24, -0.02, 0.24, 0.24, 0.38, 0.24, 0.38, -0.2, 0.22, -0.36); break;
    case 'temp': L(0, -0.42, 0, 0.1); disc(g, 0, 0.16, 0.14, c); L(0, -0.3, 0.18, -0.3); L(0, -0.12, 0.18, -0.12); L(-0.42, 0.36, -0.2, 0.42, 0, 0.36, 0.2, 0.42, 0.42, 0.36); break;
    case 'oil': L(-0.46, -0.06, -0.3, 0.2, 0.12, 0.2, 0.42, -0.1, 0.1, 0.02, -0.26, 0.02, -0.46, -0.06); L(-0.1, 0.02, -0.1, -0.12); L(-0.2, -0.13, 0, -0.13); disc(g, 0.46, 0.12, 0.06, c); break;
    case 'bat': g.strokeRect(-0.4, -0.2, 0.8, 0.46); L(-0.26, -0.3, -0.12, -0.3); L(0.12, -0.3, 0.26, -0.3); L(-0.26, 0.03, -0.1, 0.03); L(0.1, 0.03, 0.26, 0.03); L(0.18, -0.05, 0.18, 0.11); break;
    case 'eng': L(-0.26, -0.12, -0.12, -0.12, -0.12, -0.24, 0.16, -0.24, 0.16, -0.12, 0.26, 0, 0.26, 0.26, -0.12, 0.26, -0.26, 0.12, -0.26, -0.12); L(-0.42, -0.1, -0.42, 0.16); L(-0.42, 0.02, -0.26, 0.02); L(0.4, -0.04, 0.4, 0.24); L(-0.08, -0.38, 0.12, -0.38); break;
    case 'park': g.beginPath(); g.arc(0, 0, 0.3, 0, TAU); g.stroke(); g.beginPath(); g.arc(0, 0, 0.45, 2.4, 3.9); g.stroke(); g.beginPath(); g.arc(0, 0, 0.45, -0.75, 0.75); g.stroke(); L(0, -0.14, 0, 0.05); disc(g, 0, 0.16, 0.05, c); break;
    case 'left': case 'right': { const s = k === 'left' ? -1 : 1; g.beginPath(); [[0.44, 0], [0.04, -0.36], [0.04, -0.14], [-0.4, -0.14], [-0.4, 0.14], [0.04, 0.14], [0.04, 0.36]].forEach(([a, b]) => g.lineTo(a * s, b)); g.closePath(); g.fill(); break; }
    case 'beam': g.beginPath(); g.arc(0, 0, 0.3, -1.57, 1.57); g.closePath(); g.stroke(); for (const q of [-0.22, 0, 0.22]) L(-0.42, q, -0.14, q); break;
    case 'abs': g.beginPath(); g.arc(0, 0, 0.38, 0, TAU); g.stroke(); label(g, 'ABS', 0, 0.02, 0.3, c, 700); break;
  }
  g.restore();
}
const LAMPS = [['left', '#3fe05a'], ['bat', '#ff3b2a'], ['oil', '#ff3b2a'], ['eng', '#ffb02e'], ['abs', '#ffb02e'], ['park', '#ff3b2a'], ['beam', '#4a8dff'], ['right', '#3fe05a']], OLD = [['left', '#3fe05a'], ['bat', '#ff3b2a'], ['oil', '#ff3b2a'], ['beam', '#4a8dff'], ['right', '#3fe05a']];
/** Testigos: se encienden todos al dar el contacto y se apagan al arrancar. */
function lamps(g, L, x, y, dx, z, s, bulb) {
  L.forEach(([k, c], i) => { const on = s.boot && k !== 'left' && k !== 'right' && k !== 'beam', px = x + (i - (L.length - 1) / 2) * dx;
    if (bulb) { if (on) { g.globalAlpha = 0.3; disc(g, px, y, z * 0.75, c); g.globalAlpha = 1; } else g.globalAlpha = 0.38; disc(g, px, y, z * 0.42, c); g.globalAlpha = 1; disc(g, px - z * 0.12, y - z * 0.14, z * 0.1, 'rgba(255,255,255,.5)'); return; }
    if (on) { g.globalAlpha = 0.18; disc(g, px, y, z * 0.85, c); g.globalAlpha = 1; } icon(g, k, px, y, z, on ? c : 'rgba(255,255,255,.11)'); });
}

/* ---------- relojes pequeños ---------- */
const oilTemp = (s) => 20 + 75 * s.warm, water = (s) => 20 + 68 * s.warm;
// valor de 0 a 1, números, símbolo y zona roja de cada reloj
const KIND = {
  fuel: { v: () => 0.72, t: ['E', '', 'F'], i: 'fuel', red: [0, 0.12] },
  temp: { v: (s) => 0.06 + 0.44 * s.warm, t: ['C', '', 'H'], i: 'temp', red: [0.86, 1] },
  water: { v: (s) => (water(s) - 40) / 90, t: ['40', '85', '130'], i: 'temp', n: 'WATER', red: [0.86, 1] },
  oilT: { v: (s) => (oilTemp(s) - 50) / 100, t: ['50', '100', '150'], i: 'oil', n: 'OIL °C', red: [0.86, 1] },
  oilP: { v: (s) => s.on ? 0.24 + 0.5 * Math.min(1, s.rpm / s.red * 1.5) - 0.06 * s.warm : 0, t: ['0', '5', '10'], i: 'oil', n: 'OIL bar', red: [0, 0.08] },
  volt: { v: () => 0.7, t: ['8', '12', '16'], i: 'bat', n: 'VOLTS' },
  amp: { v: (s) => 0.5 + (s.on ? 0.07 : 0), t: ['-60', '0', '+60'], i: 'bat', n: 'AMPS', rest: 0.5 },
  boost: { v: (s) => 0.08 + 0.32 * Math.min(1, s.load * 1.6) + 0.5 * s.boost, t: ['-1', '0', '1'], n: 'BOOST bar', red: [0.88, 1], rest: 0.4 },
};
const reading = (k, s) => { const q = KIND[k], r = q.rest || 0; return clamp(r + (q.v(s) - r) * s.power, -0.03, 1.03); };
const styleOf = (o) => ({ ink: o.nums?.c || W, hand: o.needle?.c || '#fff', st: o.nums?.st || DIN, face: o.face, rim: o.rim, rimW: o.rimW, hub: o.hub?.c || BLACK });
/** Un arco con su aguja. (px, py) es el eje y ra el radio de la escala, en proporción al reloj. */
function arcGauge(k, S, { px = 0, py = 0.4, ra = 0.8, a = 218, b = 322, names, texts = true, z = 0.17, iconAt }) {
  const q = KIND[k], at = (v) => (a + (b - a) * v) * RAD, n = 8;
  return {
    base(g, R) {
      g.save(); g.translate(px * R, py * R);
      if (q.red) { const [u, v] = q.red; g.strokeStyle = '#e0301f'; g.lineWidth = R * 0.05; g.beginPath(); g.arc(0, 0, R * (ra - 0.03), Math.min(at(u), at(v)), Math.max(at(u), at(v))); g.stroke(); }
      for (let i = 0; i <= n; i++) ray(g, at(i / n), R * ra, R * (ra - (i % 4 ? 0.07 : 0.13)), R * (i % 4 ? 0.016 : 0.028), S.ink);
      if (texts) q.t.forEach((t, i) => { if (!t) return; const c = at(i / 2), r = R * (ra - 0.25); /[A-Z+-]/.test(t) ? label(g, t.replace('-', '−'), Math.cos(c) * r, Math.sin(c) * r, R * z * 1.15, S.ink, 700) : number(g, t, Math.cos(c) * r, Math.sin(c) * r, { ...S.st, h: R * z }, S.ink); });
      g.restore();
      if (names && q.n) label(g, q.n, 0, R * 0.7, R * 0.17, S.ink, 600); else if (q.i) { const [ix, iy, iz] = iconAt || [0, 0.7, 0.3]; icon(g, q.i, ix * R, iy * R, iz * R, S.ink); } else label(g, q.n, 0, R * 0.68, R * 0.16, S.ink, 600);
    },
    live(g, R, s) { g.save(); g.translate(px * R, py * R); needle(g, at(reading(k, s)), R * (ra - 0.06), R * 0.08, R * 0.034, R * 0.014, S.hand, R); disc(g, 0, 0, R * 0.12, sheen(g, R * 0.12, S.hub)); g.restore(); },
  };
}
function plate(g, R, S) { const k = 1 - (S.rimW ?? 0.05); disc(g, 0, 0, R, S.rim ? sheen(g, R, S.rim) : '#0b0c0d'); disc(g, 0, 0, R * k, '#060707'); const f = g.createRadialGradient(0, -R * 0.2, 0, 0, 0, R * k); f.addColorStop(0, S.face[0]); f.addColorStop(1, S.face[1]); disc(g, 0, 0, R * (k - 0.012), f); }
const merge = (S, L) => ({ base(g, R) { if (S.face) plate(g, R, S); L.forEach((q) => q.base(g, R)); }, live(g, R, s) { L.forEach((q) => q.live(g, R, s)); } });
/** Reloj pequeño. full = escala casi completa, como los de competición y los ingleses. */
const mini = (S, k, full) => k === 'clock' ? clock(S) : merge(S, [arcGauge(k, S, full ? { py: 0, ra: 0.86, a: 140, b: 400, names: true, z: 0.18 } : {})]);
/** Dos relojes en una esfera, uno a cada lado. */
const duo = (S, k, m) => merge(S, [arcGauge(k, S, { px: -0.2, py: 0.12, ra: 0.62, a: 128, b: 262, z: 0.13, iconAt: [-0.36, 0.7, 0.2] }), arcGauge(m, S, { px: 0.2, py: 0.12, ra: 0.62, a: 52, b: -82, z: 0.13, iconAt: [0.36, 0.7, 0.2] })]);
function clock(S) { return { base(g, R) { plate(g, R, S); for (let i = 0; i < 12; i++) ray(g, i * TAU / 12, R * 0.88, R * (i % 3 ? 0.78 : 0.7), R * 0.035, S.ink); [['12', 0, -0.5], ['3', 0.52, 0], ['6', 0, 0.5], ['9', -0.52, 0]].forEach(([t, x, y]) => number(g, t, x * R, y * R, { ...S.st, h: R * 0.19 }, S.ink)); },
  live(g, R) { const d = new Date(), m = d.getMinutes() / 60, h = (d.getHours() % 12 + m) / 12; needle(g, h * TAU - TAU / 4, R * 0.46, R * 0.08, R * 0.04, R * 0.025, S.ink, R); needle(g, m * TAU - TAU / 4, R * 0.72, R * 0.08, R * 0.03, R * 0.015, S.ink, R); disc(g, 0, 0, R * 0.08, S.hand); } }; }

/* ---------- cuentakilómetros y marcha ---------- */
const drums = (g, x, y, h, km) => { const n = 6, w = h * 0.72, v = Math.floor(km * 10), t = String(v % 10 ** n).padStart(n, '0'), f = km * 10 - v; box(g, x - n * w / 2 - 2, y - h / 2 - 2, n * w + 4, h + 4, 2, '#000', '#55585a', 1);
  g.save(); g.beginPath(); g.rect(x - n * w / 2, y - h / 2, n * w, h); g.clip(); for (let i = 0; i < n; i++) { const last = i === n - 1, X = x + (i - n / 2) * w; g.fillStyle = last ? '#e9e6da' : '#151515'; g.fillRect(X + 0.6, y - h / 2, w - 1.2, h); const c = last ? '#c3261b' : '#f1efe6', d = last ? f : 0; label(g, t[i], X + w / 2, y + h * 0.05 - d * h, h * 0.86, c, 600); if (last) label(g, String((+t[i] + 1) % 10), X + w / 2, y + h * 1.05 - d * h, h * 0.86, c, 600); }
  g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(x - n * w / 2, y - h / 2, n * w, h * 0.16); g.restore(); };
const lcdKm = (g, x, y, h, km, c, bg = '#0a0b0c') => { box(g, x - h * 2.55, y - h * 0.66, h * 5.1, h * 1.32, h * 0.15, bg, 'rgba(255,255,255,.13)', 1); label(g, `${km.toFixed(1).replace('.', ',')} km`, x, y + h * 0.04, h * 0.92, c, 500); };
function gearBox(g, x, y, h, c, s) { box(g, x - h * 0.55, y - h * 0.6, h * 1.1, h * 1.2, h * 0.12, '#060707', 'rgba(255,255,255,.22)', 1.5); label(g, s.gear, x, y + h * 0.05, h * (s.gear.length > 1 ? 0.78 : 1), c, 700); }

/** Velocímetro a juego con el cuentavueltas del mismo coche. */
function speedo(o, { max, step = 20, a0 = 140, sweep = 260, keep, odo = 'lcd', fuel, h, digital, extra, ...rest }) {
  const S = styleOf(o), n = o.nums, H = h || (max > 200 && step === 20 ? 0.085 : 0.105), big = step >= 40;
  const sub = fuel && arcGauge('fuel', S, { py: 0.68, ra: 0.42, a: 212, b: 328, z: 0.085, iconAt: [0.33, 0.76, 0.14] });
  return dial({ rim: o.rim, rimW: o.rimW, face: o.face, hello: o.hello, val: 'kmh', max, a0, sweep, under: keep ? o.under : undefined,
    ticks: { ...(o.ticks || { r: 0.92, c: n.c, w: [0.02, 0.013, 0.008] }), len: o.ticks?.len?.[2] ? o.ticks.len : [0.12, 0.085, 0.05], every: big ? [step, step / 2, step / 4] : [step, step / 2, step / 10 >= 5 ? step / 10 : step / 4], red: undefined, min: undefined }, nums: { r: Math.min(n.r, 0.68) - (max >= 200 ? 0.03 : 0), st: { ...n.st, h: H }, c: n.c, step },
    labels: [['km/h', 0, -0.3, 0.095, n.c, 500]], needle: o.needle, hub: o.hub, extra(g, R, A) { sub?.base(g, R); extra?.(g, R, A); },
    over(g, R, s) { if (digital) { label(g, speed(s), 0, R * 0.02, R * 0.4, n.c, 500); } if (odo === 'drum') drums(g, 0, R * (fuel ? -0.42 : 0.36), R * 0.14, s.km); else if (odo === 'lcd') lcdKm(g, 0, R * (fuel ? -0.5 : 0.42), R * 0.13, s.km, S.hand); sub?.live(g, R, s); }, ...rest });
}

/* ---------- pantallas ---------- */
const hour = () => { const d = new Date(); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
const DATA = { water: ['Agua', (s) => `${Math.round(water(s))} °C`], oil: ['Aceite', (s) => `${Math.round(oilTemp(s))} °C`], km: ['Total', (s) => `${s.km.toFixed(1).replace('.', ',')} km`], trip: ['Viaje', (s) => `${s.trip.toFixed(1).replace('.', ',')} km`], hour: ['Hora', hour], volt: ['Batería', (s) => s.on ? '14,1 V' : '12,6 V'], boost: ['Turbo', (s) => `${(s.boost * 1.2).toFixed(1).replace('.', ',')} bar`], load: ['Gas', (s) => `${Math.round(s.load * 100)} %`], rpm: ['Vueltas', (s) => String(Math.round(s.rpm / 50) * 50)], top: ['Máxima', (s) => `${Math.round(s.top)} km/h`] };
const BARS = { fuel: ['fuel', () => 0.72], water: ['temp', (s) => 0.06 + 0.5 * s.warm], oil: ['oil', (s) => 0.06 + 0.55 * s.warm] };
/** o: { big 'gear' | 'speed', rows [claves], bars [claves], g fuerza, c color, ink, bg, line, title } en una caja de w x h. */
function screen(w, h, o) {
  const c = o.c || '#4aa8ff', ink = o.ink || '#f1f4f6', dim = o.dim || '#93a0ab', L = o.side ? w * 0.34 : 0, mx = o.side ? L / 2 : w / 2, top = o.side ? 8 : o.title ? 40 : 10, bigV = o.side ? h - 24 : 0, bigH = o.big && !o.side ? h * (o.bigK || 0.36) : 0, gH = o.g ? h * 0.5 : 0, barH = o.bars ? 30 * o.bars.length + 6 : 0, rowH = o.rows ? (h - top - bigH - gH - barH - 8) / o.rows.length : 0, rs = Math.min(25, rowH * 0.66), g0 = top + bigH, r0 = g0 + gH, b0 = h - barH;
  const bh = bigV || bigH;
  return { w, h, o,
    base(g) { box(g, 0, 0, w, h, o.r ?? 12, o.bg || '#05070a', o.line === undefined ? '#2c3238' : o.line, 2); if (o.title && !o.side) { label(g, o.title, w / 2, 22, 21, c, 600); g.fillStyle = c; g.globalAlpha = 0.5; g.fillRect(14, 38, w - 28, 1.5); g.globalAlpha = 1; }
      o.rows?.forEach((k, i) => label(g, DATA[k][0], L + 14, r0 + rowH * (i + 0.5), rs * 0.86, dim, 500, 'left'));
      if (gH) { const R = gH * 0.44, y = g0 + gH / 2; for (const q of [1, 0.5]) { g.strokeStyle = dim; g.globalAlpha = 0.6; g.lineWidth = 1.5; g.beginPath(); g.arc(w / 2, y, R * q, 0, TAU); g.moveTo(w / 2 - R * q, y); g.lineTo(w / 2 + R * q, y); g.moveTo(w / 2, y - R * q); g.lineTo(w / 2, y + R * q); g.stroke(); g.globalAlpha = 1; } }
      o.bars?.forEach((k, i) => icon(g, BARS[k][0], L + 24, b0 + 15 + i * 30, 22, ink)); },
    live(g, s) { if (o.big === 'gear') label(g, s.gear, mx, top + bh * 0.54, bh, c, 600); if (o.big === 'speed') { label(g, speed(s), w / 2, top + bigH * 0.46, bigH * 0.84, ink, 500); label(g, 'km/h', w / 2, top + bigH * 0.92, 19, dim, 500); }
      o.rows?.forEach((k, i) => label(g, DATA[k][1](s), w - 14, r0 + rowH * (i + 0.5), rs, ink, 500, 'right'));
      if (gH) { const R = gH * 0.44; disc(g, w / 2, g0 + gH / 2 - clamp(s.acc / 9.8, -1, 1) * R, 8, c); label(g, `${Math.abs(s.acc / 9.8).toFixed(1).replace('.', ',')} G`, w - 12, g0 + gH - 12, 20, ink, 500, 'right'); }
      o.bars?.forEach((k, i) => { const v = BARS[k][1](s) * s.power, n = 12, x = L + 44, q = (w - L - 60) / n; for (let j = 0; j < n; j++) { g.fillStyle = j / n < v ? c : '#20262b'; g.fillRect(x + j * q, b0 + 8 + i * 30, q - 3, 13); } }); } };
}
/** Pantalla redonda. */
const round = (o) => { const p = screen(260, 260, { ...o, bg: 'rgba(0,0,0,0)', line: null }); return { base(g, R) { disc(g, 0, 0, R, sheen(g, R, o.rim || DARK)); disc(g, 0, 0, R * 0.95, o.bg || '#05070a'); this.in(g, R, () => p.base(g)); }, live(g, R, s) { this.in(g, R, () => p.live(g, s)); }, in(g, R, f) { const k = R * 1.36 / 260; g.save(); g.translate(-R * 0.68, -R * 0.68); g.scale(k, k); f(); g.restore(); } }; };

/* ---------- los 54 cuadros ---------- */
// t: cuentavueltas, s: velocímetro, m: relojes [pieza, x, y, r], p: pantallas [pieza, x, y] (esquina), wide: [x, y, ancho],
// gear: [x, y, alto, color] si el cuentavueltas no enseña la marcha, lamps: [x, y, paso, tamaño]
const F = FACES, o = (k) => F[k].o, st = (k) => styleOf(o(k));
const BLACKBOX = { shape: 'arch', c1: '#2a2c2e', c2: '#121314' };
const pair = (k, sp, more = {}) => ({ t: [F[k], 860, 226, 194], s: [speedo(o(k), sp), 340, 226, 194], ...more });
const E46 = { rim: ['#fafcff', '#aeb6bd', '#4c5257', '#8f979d', '#e6ebef'], rimW: 0.035, face: ['#4c5559', '#2f363a'], hello: true, nums: { r: 0.7, c: '#ffd0b4', st: { h: 0.12, w: 0.44, r: 0.21, t: 0.16, gap: 0.2 } }, needle: { r: 0.88, back: 0, w0: 0.034, w1: 0.009, c: '#ff6a2c' }, hub: { r: 0.16, c: ['#505458', '#25282a', '#111213'] } }, SE46 = styleOf(E46);
const M69 = { rim: ['#f4f4f0', '#8d8f90', '#2a2c2e', '#6e7172', '#e9e9e4', '#4b4d4f'], rimW: 0.045, face: ['#17181a', '#050506'], nums: { r: 0.66, c: '#e9e8e0', st: { h: 0.12, w: 0.4, r: 0.15, t: 0.13, gap: 0.22 } }, ticks: { r: 0.885, len: [0.11, 0.08, 0.05], w: [0.018, 0.012, 0.008], c: '#e9e8e0' }, needle: { r: 0.84, back: 0, w0: 0.019, w1: 0.012, c: '#f0281c' }, hub: { r: 0.09, c: ['#ffffff', '#a9a69a', '#5e5b52'] } }, SM69 = styleOf(M69);
const RACE = { face: ['#17191b', '#0a0b0c'], rim: BLACK, rimW: 0.09, ink: '#f2f2ec', hand: '#ff7a1c', st: DIN, hub: BLACK }, SMI = { ...st('cobra') }, GT4 = { ...st('gt40') };

const CLUSTERS = {
  /* Japón */
  supra: { t: [F.supra, 600, 222, 206], s: [speedo(o('supra'), { max: 280, odo: 'drum' }), 225, 262, 168], m: [[duo(st('supra'), 'fuel', 'temp'), 975, 262, 168]], bg: { ...BLACKBOX, shape: 'humps' }, gear: [420, 410, 50, '#ffb02e'], },
  r34: { t: [F.r34, 425, 212, 176], s: [speedo(o('r34'), { max: 320, step: 40 }), 775, 212, 176], m: [[mini(st('r34'), 'temp'), 150, 300, 96], [mini(st('r34'), 'fuel'), 1050, 300, 96]], bg: { shape: 'wide', in1: '#5a5f63', in2: '#33373a', trim: '#7d8388' }, gear: [600, 345, 50, '#ffb04a'], lamps: [600, 425, 40, 26] },
  lfa: { t: [F.lfa, 600, 226, 216], p: [[screen(290, 300, { title: 'MOTOR', rows: ['water', 'oil', 'volt', 'hour'], bars: ['water'], c: '#3f9dff' }), 60, 92], [screen(290, 300, { title: 'VIAJE', rows: ['trip', 'km', 'top', 'load'], bars: ['fuel'], c: '#3f9dff' }), 850, 92]], bg: { mat: 'carbon', shape: 'wide', in1: '#0b0d11', in2: '#040506', trim: '#7e858c' } },
  sti: { t: [F.sti, 590, 222, 206], s: [speedo(o('sti'), { max: 260 }), 962, 258, 172], m: [[duo(st('sti'), 'fuel', 'temp'), 215, 270, 150]], bg: { shape: 'humps', in1: '#34373a', in2: '#141617', trim: '#8a9095' }, gear: [402, 405, 50, '#ff7a3c'] },
  rx7: { t: [F.rx7, 590, 224, 202], s: [speedo(o('rx7'), { max: 260, odo: 'drum' }), 970, 236, 178], m: [[mini(st('rx7'), 'oilP'), 312, 116, 86], [mini(st('rx7'), 'temp'), 312, 330, 86], [mini(st('rx7'), 'fuel'), 132, 236, 86]], bg: { ...BLACKBOX, shape: 'humps' }, gear: [790, 408, 48, '#ffb02e'] },
  rx7bp: { t: [F.rx7bp, 600, 226, 210], s: [speedo(o('rx7bp'), { max: 260, odo: 'drum' }), 990, 236, 164], m: [[mini(st('rx7bp'), 'water', 1), 270, 122, 86], [mini(st('rx7bp'), 'oilP', 1), 270, 332, 86], [mini(st('rx7bp'), 'oilT', 1), 92, 226, 80]], bg: { mat: 'brushed', c1: '#9a9fa2', c2: '#5f6467' }, gear: [806, 398, 50, '#ffd21c'] },
  ek9: { t: [F.ek9, 215, 254, 160], s: [speedo(o('ek9'), { max: 180, odo: 'drum' }), 595, 224, 200], m: [[duo(st('ek9'), 'fuel', 'temp'), 975, 254, 160]], bg: { ...BLACKBOX, in1: '#2a2d2f', in2: '#131516' }, gear: [396, 400, 50, '#ffd21c'] },
  ae86: { t: [F.ae86, 800, 226, 192], s: [speedo(o('ae86'), { max: 180, a0: 160, sweep: 220, odo: 'drum' }), 400, 226, 192], m: [[mini({ ...st('ae86'), rimW: 0.02 }, 'fuel'), 108, 310, 90], [mini({ ...st('ae86'), rimW: 0.02 }, 'temp'), 1092, 310, 90]], bg: { shape: 'box', in1: '#141617', in2: '#0b0c0d', trim: '#4a4e51', c1: '#2b2a29', c2: '#151414' }, gear: [600, 400, 48, '#ff9a3a'], lamps: [108, 120, 38, 26, OLD.slice(0, 4)] },
  mx5: { t: [F.mx5, 385, 232, 176], s: [speedo(o('mx5'), { max: 220, odo: 'drum' }), 815, 232, 176], m: [[mini(st('mx5'), 'oilP'), 128, 292, 80], [mini(st('mx5'), 'temp'), 600, 96, 72], [mini(st('mx5'), 'fuel'), 1072, 292, 80]], bg: BLACKBOX, gear: [600, 290, 52, '#f5f3ea'], lamps: [600, 400, 32, 24, OLD] },
  r35: { t: [F.r35, 590, 224, 210], s: [speedo(o('r35'), { max: 340, step: 40, keep: true }), 212, 240, 178], m: [[round({ big: 'gear', bigK: 0.62, rows: ['boost'], c: '#fff', bg: '#123f9c', rim: SILVER }), 902, 126, 92], [mini(st('r35'), 'fuel'), 890, 336, 86], [mini(st('r35'), 'temp'), 1078, 244, 92]], bg: { mat: 'leather', shape: 'humps', in1: '#33373a', in2: '#15171a', inMat: 'carbon', trim: '#6d7378' } },
  /* Europa */
  gt3: { t: [F.gt3, 600, 222, 204], s: [speedo(o('gt3'), { max: 340, step: 40 }), 284, 256, 140], m: [[duo(st('gt3'), 'oilT', 'oilP'), 88, 304, 88], [duo(st('gt3'), 'fuel', 'temp'), 1112, 304, 88], [round({ g: true, rows: ['trip', 'hour'], c: '#ffc414', rim: SILVER }), 916, 256, 140]], bg: { mat: 'leather', c1: '#292a2b', c2: '#111' } },
  gt3992: { t: [F.gt3992, 600, 226, 216], p: [[screen(300, 310, { title: 'TEMPERATURAS', rows: ['water', 'oil', 'volt'], bars: ['fuel', 'water', 'oil'], c: '#ffd21c', line: null }), 46, 84], [screen(300, 310, { title: 'FUERZA G', g: true, rows: ['trip', 'hour'], c: '#ffd21c', line: null }), 854, 84]], bg: { mat: 'leather', shape: 'wide', in1: '#0a0b0c', in2: '#020303', trim: '#4a4e52' } },
  f458: { t: [F.f458, 600, 226, 216], p: [[screen(300, 260, { title: 'RACE', rows: ['water', 'oil', 'volt'], bars: ['fuel', 'water'], c: '#ffd21a' }), 50, 110], [screen(300, 260, { title: 'VELOCIDAD', big: 'speed', rows: ['trip', 'hour'], c: '#ffd21a' }), 850, 110]], bg: { mat: 'leather', c1: '#33302e', c2: '#141211', shape: 'wide', in1: '#1a1a1b', in2: '#0a0a0b' } },
  aventador: { t: [F.aventador, 600, 226, 216], p: [[screen(270, 270, { title: 'CORSA', rows: ['hour', 'trip', 'km'], bars: ['water', 'oil'], c: '#4fc9f0' }), 62, 120], [screen(270, 270, { title: 'V12', rows: ['load', 'volt', 'top'], bars: ['fuel', 'water'], c: '#4fc9f0' }), 868, 120]], bg: { mat: 'leather', shape: 'humps', in1: '#070d14', in2: '#020406', trim: '#2f5c70' } },
  e46: { t: [F.e46, 798, 214, 188], s: [speedo(E46, { max: 300, odo: null, a0: 149, sweep: 242 }), 402, 214, 188], m: [[mini(SE46, 'fuel'), 118, 288, 100], [mini(SE46, 'temp'), 1082, 288, 100]], bg: { shape: 'wide', in1: '#2c3033', in2: '#15181a', trim: '#565c60' }, gear: [600, 352, 46, '#ff9a5a'], lcd: [600, 426, 26, '#ff9a5a'], lamps: [600, 34, 34, 22, [LAMPS[0], LAMPS[3], LAMPS[4], LAMPS[7]]] },
  e60: pair('e60', { max: 330, step: 30, odo: null, fuel: true }, { gear: [600, 200, 90, '#ffb21a'], lcd: [600, 330, 26, '#ff9a4a'], lamps: [600, 420, 32, 24, LAMPS.slice(1, 6)], bg: { ...BLACKBOX, trim: '#5b6064' } }),
  n54: pair('n54', { max: 280, odo: null, fuel: true }, { gear: [600, 200, 90, '#ff9a5a'], lcd: [600, 330, 26, '#ff9a5a'], lamps: [600, 420, 32, 24, LAMPS.slice(1, 6)], bg: { ...BLACKBOX, c1: '#3a3634', in1: '#1a1614', trim: '#5b5450' } }),
  c63: { t: [F.c63, 985, 262, 168], s: [speedo(o('c63'), { max: 320, step: 20, odo: null, digital: true, needle: { from: 0.52, r: 0.9, w0: 0.022, w1: 0.012, c: '#ff3522' }, hub: null, ticks: { r: 0.93, len: [0.13, 0.1, 0.06], every: [20, 10, 5], w: [0.02, 0.012, 0.007], c: '#d9dde0' }, extra(g, R) { disc(g, 0, 0, R * 0.52, '#040506'); label(g, 'km/h', 0, R * 0.26, R * 0.09, '#c9ced1', 500); } }), 600, 222, 210], m: [[duo(st('c63'), 'fuel', 'temp'), 215, 262, 150]], bg: { shape: 'humps', in1: '#6b7074', in2: '#34383b', trim: '#9aa0a4' }, gear: [795, 408, 48, '#fff'], lcd: [385, 415, 22, '#fff'] },
  quattro: pair('quattro', { max: 280, odo: 'drum', h: 0.075 }, { t: [F.quattro, 890, 226, 194], s: [speedo(o('quattro'), { max: 280, odo: 'drum', h: 0.075 }), 310, 226, 194], m: [[mini(st('quattro'), 'boost'), 600, 104, 88], [duo(st('quattro'), 'fuel', 'temp'), 600, 292, 88]], bg: { shape: 'box', c1: '#2d2b29', c2: '#151413', trim: '#3c3f41' }, gear: [600, 418, 42, '#ff5a24'] }),
  gti: { t: [F.gti, 280, 230, 192], s: [speedo(o('gti'), { max: 300, keep: true, odo: null, h: 0.08 }), 920, 230, 192], m: [[mini(st('gti'), 'temp'), 536, 366, 62], [mini(st('gti'), 'fuel'), 664, 366, 62]], p: [[screen(200, 250, { big: 'gear', rows: ['km', 'trip', 'hour'], c: '#ff4a3a', ink: '#ff5a48', dim: '#b0382c', bg: '#120405' }), 500, 40]], bg: { ...BLACKBOX, trim: '#54595d' } },
  r32: { t: [F.r32, 280, 230, 192], s: [speedo(o('r32'), { max: 300, keep: true, odo: null, h: 0.08 }), 920, 230, 192], m: [[mini(st('r32'), 'temp'), 536, 366, 62], [mini(st('r32'), 'fuel'), 664, 366, 62]], p: [[screen(200, 250, { big: 'gear', rows: ['km', 'trip', 'hour'], c: '#ff4a3a', ink: '#ff5a48', dim: '#b0382c', bg: '#120405' }), 500, 40]], bg: { ...BLACKBOX, trim: '#54595d' } },
  beetle: { t: [F.beetle, 890, 246, 150], s: [speedo({ ...o('beetle'), rim: CHROME, rimW: 0.07, nums: { r: 0.63, st: { ...DIN, h: 0.1 }, c: W } }, { max: 140, odo: 'drum', fuel: true, h: 0.095, needle: { r: 0.8, back: 0.1, w0: 0.02, w1: 0.012, c: '#e9d9a0' } }), 490, 226, 212], bg: { mat: 'paint', c1: '#a8d8b9', c2: '#7fb094' }, gear: [130, 240, 74, '#f2efe2'], lamps: [890, 60, 44, 30, OLD, 1] },
  rs3: { t: [F.rs3, 270, 228, 198], s: [speedo(o('rs3'), { max: 320, step: 20, h: 0.08, odo: null }), 930, 228, 198], p: [[screen(230, 300, { big: 'gear', rows: ['boost', 'oil', 'trip'], bars: ['water', 'fuel'], c: '#ff3b2a' }), 485, 60]], bg: { ...BLACKBOX, trim: '#6d7276' }, lamps: [600, 405, 30, 22, LAMPS.slice(1, 6)] },
  rs5: { t: [F.rs5, 600, 226, 216], p: [[screen(320, 330, { title: 'MOTOR', rows: ['load', 'boost', 'oil'], bars: ['oil', 'water'], c: '#ff4a34', line: null }), 34, 70], [screen(320, 330, { title: 'FUERZA G', g: true, rows: ['trip', 'hour'], bars: ['fuel'], c: '#ff4a34', line: null }), 846, 70]], bg: { shape: 'box', in1: '#0c0d0f', in2: '#030304', trim: '#3a3e42', mat: 'leather' } },
  b58: { wide: [30, 20, 1140], bg: { shape: 'wide', in1: '#0b0e12', in2: '#030405', trim: '#3a4046', mat: 'leather' }, foot: ['hour', 'trip', 'oil', 'km'] },
  r53: { t: [F.r53, 385, 226, 196], s: [speedo(o('r53'), { max: 240, h: 0.085, hub: { r: 0.11, c: SILVER } }), 815, 226, 196], m: [[mini({ ...st('r53'), rimW: 0.09 }, 'temp'), 96, 300, 86], [mini({ ...st('r53'), rimW: 0.09 }, 'fuel'), 1104, 300, 86]], bg: { mat: 'leather', c1: '#2f3234', c2: '#121314' }, gear: [600, 398, 50, '#ff9a4a'], pod: true },
  busso: pair('busso', { max: 300, h: 0.08 }, { pod: true, t: [F.busso, 948, 228, 192], s: [speedo(o('busso'), { max: 300, h: 0.08 }), 252, 228, 192], m: [[mini(st('busso'), 'fuel'), 600, 92, 70], [mini(st('busso'), 'clock'), 526, 238, 66], [mini(st('busso'), 'temp'), 674, 238, 66]], bg: { mat: 'leather', c1: '#2b2a2a', c2: '#111' }, gear: [600, 362, 60, '#ff5138'] }),
  ftype: pair('ftype', { max: 300, h: 0.085 }, { t: [F.ftype, 962, 226, 194], s: [speedo(o('ftype'), { max: 300, h: 0.085 }), 238, 226, 194], p: [[screen(250, 310, { big: 'gear', rows: ['oil', 'trip'], bars: ['fuel', 'water'], c: '#e8ecef', line: null }), 475, 60]], bg: { ...BLACKBOX, mat: 'leather', trim: '#6d7276' }, pod: true }),
  p993: { t: [F.p993, 600, 222, 202], s: [speedo(o('p993'), { max: 300, odo: 'drum', h: 0.085 }), 928, 238, 138], m: [[duo(st('p993'), 'oilT', 'oilP'), 272, 238, 138], [duo(st('p993'), 'fuel', 'temp'), 84, 292, 82], [mini(st('p993'), 'clock'), 1116, 292, 82]], bg: { mat: 'leather', c1: '#2a2b2c', c2: '#101111', shape: 'arch', in1: '#17181a' }, gear: [390, 412, 44, '#ff6a1c'] },
  missions: { t: [F.missions, 600, 226, 212], m: [[round({ rows: ['water', 'oil', 'volt', 'boost'], c: '#35e0c8' }), 250, 240, 150], [round({ g: true, rows: ['trip', 'hour'], c: '#35e0c8' }), 950, 240, 150]], bg: { mat: null, c1: '#d8d8d4', c2: '#8d8f8f', shape: 'wide', in1: '#0c0f13', in2: '#030405', trim: '#35e0c8', tw: 1.5 } },
  f40: { t: [F.f40, 806, 218, 180], s: [speedo(o('f40'), { max: 360, step: 40, odo: 'drum' }), 394, 218, 180], m: [[mini(st('f40'), 'water'), 118, 320, 92], [mini(st('f40'), 'oilP'), 1082, 320, 92], [mini(st('f40'), 'boost'), 600, 376, 66]], bg: { mat: 'grain', c1: '#4a4b4c', c2: '#232425', shape: 'arch', in1: '#1b1c1d', in2: '#0d0e0e' }, gear: [600, 60, 48, '#ff6a24'] },
  mclf1: { t: [F.mclf1, 600, 226, 212], s: [speedo(o('mclf1'), { max: 400, step: 40, odo: 'drum', a0: 130, sweep: 280 }), 980, 240, 162], m: [[mini(st('mclf1'), 'oilT'), 285, 118, 88], [mini(st('mclf1'), 'fuel'), 285, 332, 88], [mini(st('mclf1'), 'water'), 108, 226, 84]], bg: { mat: 'carbon', c1: '#25282b', c2: '#0e1011' }, gear: [812, 404, 46, '#f2f4f4'] },
  chiron: { t: [dial({ ...o('chiron'), rim: null, rimW: 0.02, face: ['#0a1a30', '#030811'], over: undefined, nums: { ...o('chiron').nums, c: '#a9d4ff' }, ticks: { ...o('chiron').ticks, c: '#6fb6ff' }, a0: 135, sweep: 262, hub: { r: 0.09, c: DARK } }), 205, 246, 162], s: [speedo(o('chiron'), { max: 500, step: 50, a0: 135, sweep: 270, h: 0.1 }), 600, 224, 214], p: [[screen(290, 290, { title: 'W16', big: 'gear', rows: ['boost', 'oil', 'trip'], bars: ['fuel'], c: '#6fb6ff', line: null, bg: '#040a14' }), 850, 104]], bg: { mat: 'leather', c1: '#8a5a34', c2: '#4e2f18', shape: 'wide', in1: '#0a0d12', in2: '#030406', trim: '#c9ced3' } },
  /* América */
  mustang: { wide: [30, 20, 1140], bg: { shape: 'wide', in1: '#0c0e12', in2: '#040506', trim: '#3a4048' }, foot: ['oil', 'water', 'trip', 'km'] },
  c7: { wide: [292, 66, 640], s: [speedo({ rim: DARK, rimW: 0.05, face: ['#16181a', '#08090a'], hello: true, nums: { r: 0.68, c: '#f1f3f4', st: DIN }, needle: { r: 0.87, back: 0.1, w0: 0.03, w1: 0.01, c: '#ff3522' }, hub: { r: 0.14, c: DARK } }, { max: 320, step: 40 }), 146, 226, 134], m: [[mini({ rim: DARK, face: ['#16181a', '#08090a'], ink: '#f1f3f4', hand: '#ff3522', st: DIN, hub: DARK }, 'temp'), 1062, 130, 92], [mini({ rim: DARK, face: ['#16181a', '#08090a'], ink: '#f1f3f4', hand: '#ff3522', st: DIN, hub: DARK }, 'fuel'), 1062, 328, 92]], bg: { mat: 'leather', shape: 'arch', trim: '#5a5f63' }, foot: ['oil', 'trip', 'hour'], footBox: [300, 300, 624] },
  hellcat: { t: [F.hellcat, 235, 228, 194], s: [speedo(o('hellcat'), { max: 340, step: 40, keep: true, odo: null, h: 0.12, needle: o('hellcat').needle }), 965, 228, 194], p: [[screen(290, 330, { title: 'SRT', big: 'gear', rows: ['boost', 'oil', 'trip'], bars: ['fuel', 'water'], c: '#ff4a34' }), 455, 50]], bg: { mat: 'leather', shape: 'arch', in1: '#1a1b1c', trim: '#7a7f83' } },
  must69: { t: [F.must69, 770, 214, 172], s: [speedo(M69, { max: 220, odo: 'drum' }), 430, 214, 172], m: [[duo(SM69, 'fuel', 'amp'), 135, 262, 116], [duo(SM69, 'temp', 'oilP'), 1065, 262, 116]], bg: { mat: 'wood', c1: '#6b3f22', c2: '#4a2814', trim: null }, gold: true, gear: [600, 405, 46, '#e9e8e0'], lamps: [600, 34, 40, 24, OLD, 1] },
  cobra: { t: [F.cobra, 430, 226, 186], s: [speedo(o('cobra'), { max: 260, a0: 400, sweep: -260, keep: true, odo: 'drum' }), 850, 308, 138], m: [[mini(SMI, 'oilT', 1), 82, 270, 72], [mini(SMI, 'water', 1), 192, 120, 72], [mini(SMI, 'amp', 1), 700, 88, 70], [mini(SMI, 'fuel', 1), 862, 88, 70], [mini(SMI, 'oilP', 1), 1024, 88, 70]], bg: { mat: 'leather', c1: '#222324', c2: '#0d0e0e' }, gear: [1090, 300, 60, '#e9e8e0'], lamps: [1090, 405, 40, 26, OLD, 1] },
  gt40: { t: [F.gt40, 600, 226, 206], s: [speedo(o('gt40'), { max: 340, step: 40, keep: true, odo: 'drum' }), 1050, 228, 140], m: [[mini(GT4, 'water', 1), 300, 122, 80], [mini(GT4, 'oilP', 1), 300, 326, 80], [mini(GT4, 'fuel', 1), 120, 122, 80], [mini(GT4, 'oilT', 1), 120, 326, 80]], bg: { mat: 'grain', c1: '#2a2b2c', c2: '#101111' }, gear: [858, 110, 54, '#e9e8e0'], lamps: [858, 384, 34, 26, OLD.slice(0, 4), 1] },
  nascar: { t: [F.nascar, 440, 226, 212], m: [[mini(RACE, 'water', 1), 120, 118, 88], [mini(RACE, 'volt', 1), 120, 330, 88], [mini(RACE, 'oilP', 1), 760, 122, 92], [mini(RACE, 'oilT', 1), 930, 122, 74], [mini(RACE, 'fuel', 1), 1096, 122, 74]], p: [[screen(420, 170, { big: 'speed', rows: ['trip', 'top'], c: '#ffd21c' }), 740, 250]], bg: { mat: 'brushed', c1: '#a9adaf', c2: '#6d7173' } },
  /* Competición */
  f1v10: { wide: [110, 58, 980], bg: { wheel: '#1b1c1d', c1: '#141517', c2: '#08090a' } },
  f1v12: { wide: [110, 14, 980], bg: { shape: 'arch', in1: '#1b1c1e', in2: '#08090a', c1: '#b3201a', c2: '#5a0e09', mat: null, trim: '#3a3d40' }, foot: ['water', 'oil', 'trip'], footBox: [260, 396, 680] },
  f1v8: { wide: [110, 58, 980], bg: { wheel: '#1d1d1f', c1: '#141517', c2: '#08090a' } },
  f1v6: { wide: [110, 58, 980], bg: { wheel: '#16201f', c1: '#121416', c2: '#07080a' } },
  '787b': { wide: [330, 20, 840], m: [[mini(RACE, 'water', 1), 100, 112, 84], [mini(RACE, 'oilP', 1), 100, 330, 84], [mini(RACE, 'fuel', 1), 248, 222, 72]], bg: { mat: 'carbon', c1: '#3a2c1c', c2: '#15110c' }, foot: ['oil', 'trip', 'hour'], footBox: [350, 372, 800] },
  gt3cup: { wide: [130, 14, 940], bg: { mat: 'carbon', c1: '#24272a', c2: '#0c0e0f' }, foot: ['trip', 'volt', 'top', 'hour'], footBox: [150, 370, 900] },
  s1: { t: [F.s1, 600, 226, 210], s: [speedo(o('s1'), { max: 240, odo: 'drum' }), 985, 230, 156], m: [[mini(st('s1'), 'boost', 1), 290, 116, 84], [mini(st('s1'), 'oilP', 1), 290, 334, 84], [mini(st('s1'), 'oilT', 1), 106, 116, 84], [mini(st('s1'), 'water', 1), 106, 334, 84]], bg: { mat: 'grain', c1: '#303234', c2: '#141516' }, gear: [806, 398, 50, '#ffd21c'], lamps: [1000, 34, 44, 28, OLD, 1] },
  delta: { t: [F.delta, 965, 226, 196], s: [speedo(o('delta'), { max: 240, odo: 'drum' }), 235, 226, 196], m: [[mini(st('delta'), 'boost'), 600, 106, 90], [mini(st('delta'), 'oilP'), 494, 280, 66], [mini(st('delta'), 'water'), 706, 280, 66], [mini(st('delta'), 'fuel'), 600, 372, 66]], bg: { shape: 'box', in1: '#1b1c1c', in2: '#0e0f0f', trim: '#3c3f40' }, gear: [600, 252, 44, '#ffe04a'] },
  wrc: { wide: [310, 20, 860], m: [[mini(RACE, 'boost', 1), 160, 122, 96], [mini(RACE, 'oilP', 1), 160, 330, 96]], bg: { mat: 'carbon', c1: '#15284f', c2: '#0a1226' }, foot: ['oil', 'water', 'trip'], footBox: [330, 366, 820] },
  escort: { t: [F.escort, 872, 226, 188], s: [speedo(o('escort'), { max: 220, odo: 'drum' }), 328, 226, 188], m: [[mini(st('escort'), 'oilP', 1), 600, 92, 78], [mini(st('escort'), 'oilT', 1), 600, 262, 78], [mini(st('escort'), 'fuel', 1), 72, 120, 66], [mini(st('escort'), 'water', 1), 72, 330, 66]], bg: { mat: 'grain', c1: '#2b2c2c', c2: '#0f1010' }, gear: [1130, 130, 62, '#f2f1ea'], lamps: [600, 415, 40, 28, OLD, 1] },
  /* Motos */
  r1: { wide: [180, 30, 840], bg: { shape: 'arch', c1: '#1d3c7c', c2: '#0c1a38', mat: null, in1: '#17191b', in2: '#0a0b0c', trim: '#4a4f54' }, lamps: [600, 430, 44, 26] },
  ducati: { wide: [120, 22, 960], bg: { shape: 'arch', c1: '#c3221a', c2: '#5e0d09', mat: null, in1: '#202224', in2: '#0c0d0e', trim: '#54595d' }, lamps: [600, 380, 74, 34] },
  harley: { s: [speedo(o('harley'), { max: 220, a0: 165, sweep: 210, keep: true, h: 0.085, labels: [['km/h', 0, -0.27, 0.09, '#17181a', 700]] }), 600, 226, 214], t: [F.harley, 972, 246, 152], m: [[mini({ ...st('harley'), ink: '#17181a' }, 'fuel'), 228, 246, 130]], bg: { mat: 'paint', c1: '#7c1016', c2: '#3a0508' }, gear: [1130, 80, 58, '#f6f6f0'], tank: true },
  s2000: { wide: [20, 24, 1160], bg: { shape: 'arch', in1: '#0d0e0f', in2: '#040505', trim: '#34383b' }, foot: ['hour', 'trip', 'km'] },
};
CLUSTERS.gtidecat = CLUSTERS.gti;

function wheel(g, c) { // aro y empuñaduras de un volante de carreras
  for (const m of [0, 1]) { g.save(); if (m) { g.translate(LW, 0); g.scale(-1, 1); } g.lineCap = 'round'; for (const [w, k] of [[118, '#050505'], [108, c]]) { g.strokeStyle = k; g.lineWidth = w; g.beginPath(); g.moveTo(150, 60); g.bezierCurveTo(50, 120, 45, 300, 130, 420); g.stroke(); } g.strokeStyle = 'rgba(255,255,255,.1)'; g.lineWidth = 6; g.beginPath(); g.moveTo(112, 70); g.bezierCurveTo(24, 140, 24, 290, 92, 400); g.stroke(); g.restore(); }
}

/** Prepara el cuadro de un coche para una pantalla de w x h puntos. Devuelve null si no hay. */
export function cluster(id, w, h) {
  const c = CLUSTERS[id]; if (!c) return null;
  const port = w <= h * 1.15; if (port && c.wide) return null; // en vertical, las pantallas anchas van con el motor debajo
  const D = []; let H = LH, gear = c.gear, lamp = c.lamps?.[2] ? c.lamps : null, lcd = c.lcd, P = [];
  if (!port) { for (const q of [...(c.m || []), c.s, c.t]) if (q) D.push(q); P = c.p || []; } else {
    // en vertical: cuentavueltas, velocímetro, relojes en los huecos y el resto en filas
    const m = [...(c.m || [])], y0 = 12; let y = y0 + 416; D.push([c.t[0], 300, y0 + 208, 208]);
    if (c.s) { D.push([c.s[0], 300, y + 178, 188]); m.splice(0, 2).forEach(([f], i) => D.push([f, i ? 526 : 74, y - 6, 68])); y += 372; }
    if (m.length) { const n = m.length, r = Math.min(!c.s && n < 3 ? 140 : n > 3 ? 68 : 84, 292 / n); if (!c.s) y += 6; m.forEach(([f], i) => D.push([f, 600 * (i + 0.5) / n, y + r, r])); y += r * 2 + 10; }
    if (c.p?.length === 1 && c.s) { P.push([screen(560, 168, { ...c.p[0][0].o, side: true }), 20, y + 2]); y += 180; } else if (c.p) { const n = c.p.length, k = Math.min(...c.p.map(([f]) => Math.min((588 / n - 12) / f.w, (c.s ? 200 : 380) / f.h))); y += 4; c.p.forEach(([f], i) => P.push([f, 600 * (i + 0.5) / n - f.w * k / 2, y, k])); y += Math.max(...c.p.map(([f]) => f.h * k)) + 10; }
    if (lcd) { lcd = [150, y + 24, 28, lcd[3]]; if (lamp) lamp = [430, y + 24, 38, 28, ...lamp.slice(4)]; y += 50; } else if (lamp) { lamp = [300, y + 22, 54, 32, ...lamp.slice(4)]; y += 46; }
    if (gear) gear = [546, 56, 66, gear[3]]; H = y + 8;
  }
  // en vertical se deja libre la franja del nombre
  const SW = port ? 600 : LW, top = port ? Math.max(54, h * 0.085) : 0, k = Math.min(w / SW, (h - top) / H), ox = (w - SW * k) / 2, oy = top + (h - top - H * k) / 2, V = [-ox / k, -oy / k, (w - ox) / k, (h - oy) / k];
  const wd = c.wide && F[id].wide, wk = wd && c.wide[2] / wd[2];
  const at = (g, x, y, z, f) => { g.save(); g.translate(x, y); if (z !== 1) g.scale(z, z); f(); g.restore(); }, inWide = (g, f) => at(g, c.wide[0], c.wide[1], wk, () => { g.translate(-wd[0], -wd[1]); f(); });
  const fb = c.foot && (c.footBox || [c.wide[0] + 90, c.wide[1] + wd[3] * wk + 6, c.wide[2] - 180]);
  return { max: F[id].max, sweep: F[id].sweep || !!c.s?.[0].sweep, port,
    place(g) { g.translate(ox, oy); g.scale(k, k); },
    base(g) {
      backdrop(g, c, V, port, H); if (c.bg?.wheel && !port) wheel(g, c.bg.wheel);
      if (c.gold) { g.strokeStyle = '#c9a45a'; g.lineWidth = 3; g.beginPath(); g.roundRect(port ? 6 : 10, port ? 6 : 10, port ? 588 : 1180, H - (port ? 12 : 20), 60); g.stroke(); for (const [, x, y, r] of D) { disc(g, x, y, r * 1.06, '#c9a45a'); disc(g, x, y, r * 1.045, '#1c0e06'); } }
      if (c.tank && !port) { g.fillStyle = sheen(g, 500, CHROME); g.beginPath(); g.ellipse(600, 236, 262, 262, 0, 0, TAU); g.fill(); g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.arc(600, 230, 230, 0, TAU); g.fill(); }
      for (const [f, x, y, r] of D) at(g, x, y, 1, () => {
        const l = g.createRadialGradient(0, r * 0.06, r * 0.9, 0, r * 0.06, r * 1.14); l.addColorStop(0, 'rgba(0,0,0,.65)'); l.addColorStop(1, 'rgba(0,0,0,0)'); disc(g, 0, r * 0.06, r * 1.14, l);
        if (c.pod && r > 120) { disc(g, 0, 0, r * 1.11, sheen(g, r * 1.11, ['#5a5e61', '#1d1f20', '#0a0a0b', '#26282a'])); disc(g, 0, 0, r * 1.04, '#050606'); }
        f.base(g, r); });
      for (const [f, x, y, z = 1] of P) at(g, x, y, z, () => f.base(g));
      if (wd) inWide(g, () => F[id].base(g, 100));
      if (fb) c.foot.forEach((q, i) => { const cw = fb[2] / c.foot.length; label(g, DATA[q][0], fb[0] + cw * i + 12, fb[1] + 22, 22, '#93a0ab', 500, 'left'); if (i) { g.fillStyle = '#343a40'; g.fillRect(fb[0] + cw * i, fb[1] + 8, 1.5, 28); } });
    },
    live(g, s) {
      for (const [f, x, y, r] of D) at(g, x, y, 1, () => { f.live(g, r, s); const l = g.createLinearGradient(0, -r, 0, 0); l.addColorStop(0, 'rgba(255,255,255,.055)'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.beginPath(); g.ellipse(0, -r * 0.45, r * 0.7, r * 0.44, 0, 0, TAU); g.fill(); });
      for (const [f, x, y, z = 1] of P) at(g, x, y, z, () => f.live(g, s));
      if (wd) inWide(g, () => F[id].live(g, 100, s));
      if (fb) c.foot.forEach((q, i) => { const cw = fb[2] / c.foot.length; label(g, DATA[q][1](s), fb[0] + cw * (i + 1) - 12, fb[1] + 22, 24, '#eef1f4', 500, 'right'); });
      if (gear) gearBox(g, gear[0], gear[1], gear[2], gear[3], s);
      if (lcd) lcdKm(g, lcd[0], lcd[1], lcd[2], s.km, lcd[3]);
      if (lamp) lamps(g, lamp[4] || LAMPS, lamp[0], lamp[1], lamp[2], lamp[3], s, lamp[5]);
    } };
}
export const CLUSTER_IDS = Object.keys(CLUSTERS);
